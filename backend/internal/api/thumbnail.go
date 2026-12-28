package api

import (
	"bytes"
	"errors"
	"image"
	"image/jpeg"
	_ "image/png"
	"io"
	"os"

	lru "github.com/hashicorp/golang-lru/v2"
	_ "golang.org/x/image/bmp"
	"golang.org/x/image/draw"
	"golang.org/x/sync/singleflight"
)

// Public requests share a bounded cache and at most two concurrent decoders.
type thumbnailCache struct {
	images *lru.Cache[string, []byte]
	loads  singleflight.Group
	slots  chan struct{}
}

func newThumbnailCache() *thumbnailCache {
	images, _ := lru.New[string, []byte](256)
	return &thumbnailCache{images: images, slots: make(chan struct{}, 2)}
}

func (c *thumbnailCache) get(key, path string, width int) ([]byte, error) {
	if data, ok := c.images.Get(key); ok {
		return data, nil
	}
	result, err, _ := c.loads.Do(key, func() (any, error) {
		if data, ok := c.images.Get(key); ok {
			return data, nil
		}
		c.slots <- struct{}{}
		defer func() { <-c.slots }()
		data, err := resizePoster(path, width)
		if err == nil && len(data) <= 256<<10 {
			c.images.Add(key, data)
		}
		return data, err
	})
	if err != nil {
		return nil, err
	}
	return result.([]byte), nil
}

func resizePoster(path string, width int) ([]byte, error) {
	file, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer file.Close()
	cfg, _, err := image.DecodeConfig(file)
	if err != nil {
		return nil, err
	}
	if cfg.Width < 1 || cfg.Height < 1 || cfg.Width > 24_000_000/cfg.Height {
		return nil, errors.New("invalid or oversized poster")
	}
	width = min(width, cfg.Width)
	height := max(1, (cfg.Height*width+cfg.Width/2)/cfg.Width)
	if height > 4096 {
		return nil, errors.New("invalid poster proportions")
	}
	if _, err = file.Seek(0, io.SeekStart); err != nil {
		return nil, err
	}
	src, _, err := image.Decode(file)
	if err != nil {
		return nil, err
	}
	dst := image.NewRGBA(image.Rect(0, 0, width, height))
	draw.ApproxBiLinear.Scale(dst, dst.Bounds(), src, src.Bounds(), draw.Src, nil)
	var buf bytes.Buffer
	if err := jpeg.Encode(&buf, dst, &jpeg.Options{Quality: 85}); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}
