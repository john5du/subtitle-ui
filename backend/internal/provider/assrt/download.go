package assrt

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"path"
	"strconv"
	"strings"

	"subtitle-ui/backend/internal/provider"
)

// Download implements provider.Source. ASSRT download URLs are temporary and
// must be resolved via sub/detail for every download.
func (c *Client) Download(ctx context.Context, sid string) (*provider.DownloadedFile, error) {
	if err := c.requireEnabled(); err != nil {
		return nil, err
	}
	sid = strings.TrimSpace(sid)
	if sid == "" {
		return nil, provider.ErrEmptyID
	}
	id, err := strconv.ParseInt(sid, 10, 64)
	if err != nil || id <= 0 {
		return nil, fmt.Errorf("%w: invalid assrt subtitle id", provider.ErrEmptyID)
	}
	sub, err := c.fetchDetail(ctx, sid)
	if err != nil {
		return nil, err
	}
	fileURL, fileName := pickDownloadTarget(*sub)
	if fileURL == "" {
		return nil, fmt.Errorf("%w: assrt detail has no download url", provider.ErrProvider)
	}
	data, finalName, err := c.fetchSubtitleFile(ctx, fileURL, fileName)
	if err != nil {
		// Temporary URLs may expire quickly; re-resolve once and retry.
		sub2, detailErr := c.fetchDetail(ctx, sid)
		if detailErr != nil {
			return nil, detailErr
		}
		fileURL2, fileName2 := pickDownloadTarget(*sub2)
		if fileURL2 == "" || fileURL2 == fileURL {
			return nil, err
		}
		data, finalName, err = c.fetchSubtitleFile(ctx, fileURL2, fileName2)
		if err != nil {
			return nil, err
		}
		fileURL = fileURL2
	}
	if finalName == "" {
		finalName = fileName
	}
	if finalName == "" {
		if u, parseErr := url.Parse(fileURL); parseErr == nil {
			finalName = path.Base(u.Path)
		}
	}
	if finalName == "" || finalName == "." || finalName == "/" {
		finalName = "subtitle.bin"
	}
	c.limiter.MarkSuccess()
	return &provider.DownloadedFile{
		SID:      sid,
		URL:      fileURL,
		FileName: finalName,
		Data:     data,
	}, nil
}

func (c *Client) fetchDetail(ctx context.Context, sid string) (*apiSub, error) {
	params := url.Values{}
	params.Set("id", sid)
	var resp detailResponse
	if err := c.apiGet(ctx, "/v1/sub/detail", params, &resp); err != nil {
		return nil, err
	}
	if resp.Sub == nil || len(resp.Sub.Subs) == 0 {
		return nil, &provider.MessageError{Category: provider.ErrNotFound, Message: "ASSRT 字幕不存在或已被删除"}
	}
	sub := resp.Sub.Subs[0]
	return &sub, nil
}

func pickDownloadTarget(sub apiSub) (string, string) {
	mainURL := strings.TrimSpace(sub.URL)
	fileName := strings.TrimSpace(sub.Filename)
	if fileName == "" && len(sub.FileList) == 1 {
		fileName = strings.TrimSpace(sub.FileList[0].F)
	}
	if mainURL != "" {
		return mainURL, fileName
	}
	for _, f := range sub.FileList {
		if u := strings.TrimSpace(f.URL); u != "" {
			if fileName == "" {
				fileName = strings.TrimSpace(f.F)
			}
			return u, fileName
		}
	}
	return "", fileName
}

func (c *Client) fetchSubtitleFile(ctx context.Context, fileURL, fileName string) ([]byte, string, error) {
	c.limiter.Wait()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, fileURL, nil)
	if err != nil {
		return nil, "", fmt.Errorf("%w: assrt download request: %v", provider.ErrProvider, err)
	}
	req.Header.Set("User-Agent", c.userAgent)
	req.Header.Set("Accept", "*/*")
	res, err := c.client.Do(req)
	if err != nil {
		return nil, "", fmt.Errorf("%w: assrt download: %v", provider.ErrProvider, err)
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		if res.StatusCode == http.StatusTooManyRequests {
			c.limiter.MarkRateLimited()
			return nil, "", &provider.MessageError{Category: provider.ErrRateLimited, Message: "ASSRT 文件服务器限流，请稍后重试"}
		}
		return nil, "", fmt.Errorf("%w: assrt download http %d", provider.ErrProvider, res.StatusCode)
	}
	data, err := io.ReadAll(io.LimitReader(res.Body, maxSubtitleBytes+1))
	if err != nil {
		return nil, "", fmt.Errorf("%w: assrt download read: %v", provider.ErrProvider, err)
	}
	if len(data) > maxSubtitleBytes {
		return nil, "", fmt.Errorf("%w: assrt subtitle exceeds %d bytes", provider.ErrProvider, maxSubtitleBytes)
	}
	if cd := strings.TrimSpace(res.Header.Get("Content-Disposition")); cd != "" {
		if name := filenameFromDisposition(cd); name != "" {
			fileName = name
		}
	}
	return data, fileName, nil
}

func filenameFromDisposition(cd string) string {
	lower := strings.ToLower(cd)
	if i := strings.Index(lower, "filename*="); i >= 0 {
		rest := cd[i+len("filename*="):]
		if semi := strings.Index(rest, ";"); semi >= 0 {
			rest = rest[:semi]
		}
		if parts := strings.SplitN(strings.TrimSpace(rest), "''", 2); len(parts) == 2 {
			if decoded, err := url.QueryUnescape(parts[1]); err == nil {
				return strings.TrimSpace(decoded)
			}
		}
	}
	if i := strings.Index(lower, "filename="); i >= 0 {
		rest := cd[i+len("filename="):]
		if semi := strings.Index(rest, ";"); semi >= 0 {
			rest = rest[:semi]
		}
		rest = strings.Trim(strings.TrimSpace(rest), `"`)
		if decoded, err := url.QueryUnescape(rest); err == nil {
			return decoded
		}
		return rest
	}
	return ""
}
