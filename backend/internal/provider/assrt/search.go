package assrt

import (
	"context"
	"fmt"
	"net/url"
	"strconv"
	"strings"

	"subtitle-ui/backend/internal/provider"
)

type apiLang struct {
	Desc     string          `json:"desc"`
	LangList map[string]bool `json:"langlist"`
}

type apiFile struct {
	F   string `json:"f"`
	S   string `json:"s"`
	URL string `json:"url"`
}

type apiSub struct {
	ID          int64     `json:"id"`
	NativeName  string    `json:"native_name"`
	VideoName   string    `json:"videoname"`
	Revision    int       `json:"revision"`
	Subtype     string    `json:"subtype"`
	UploadTime  string    `json:"upload_time"`
	VoteScore   int       `json:"vote_score"`
	ReleaseSite string    `json:"release_site"`
	Lang        *apiLang  `json:"lang"`
	Filename    string    `json:"filename"`
	Title       string    `json:"title"`
	URL         string    `json:"url"`
	Size        int64     `json:"size"`
	DownCount   int       `json:"down_count"`
	FileList    []apiFile `json:"filelist"`
}

type searchResponse struct {
	apiEnvelope
	Sub *struct {
		Subs    []apiSub `json:"subs"`
		Action  string   `json:"action"`
		Keyword string   `json:"keyword"`
		Result  string   `json:"result"`
	} `json:"sub"`
}

type detailResponse struct {
	apiEnvelope
	Sub *struct {
		Subs   []apiSub `json:"subs"`
		Action string   `json:"action"`
		Result string   `json:"result"`
	} `json:"sub"`
}

type quotaResponse struct {
	apiEnvelope
	User *struct {
		Quota int `json:"quota"`
	} `json:"user"`
}

// Search implements provider.Source.
func (c *Client) Search(ctx context.Context, query string, page int) (*provider.SearchPage, error) {
	return c.search(ctx, query, page, false)
}

// SearchSeasonPacks implements provider.SeasonPackSource. ASSRT has no curated
// title/collection page, so season packs are search candidates; filelist=1 is
// requested to expose archive file counts where available.
func (c *Client) SearchSeasonPacks(ctx context.Context, query string, season int, page int) (*provider.SearchPage, error) {
	if season > 0 {
		query = strings.TrimSpace(query)
		marker := fmt.Sprintf("s%02d", season)
		// Only append the season marker when the caller's query does not already carry it.
		if query != "" && !strings.Contains(strings.ToLower(query), marker) && !strings.Contains(strings.ToLower(query), fmt.Sprintf("s%d", season)) {
			query = fmt.Sprintf("%s %s", query, fmt.Sprintf("S%02d", season))
		}
	}
	return c.search(ctx, query, page, true)
}

func (c *Client) search(ctx context.Context, query string, page int, includeFileList bool) (*provider.SearchPage, error) {
	if err := c.requireEnabled(); err != nil {
		return nil, err
	}
	query = strings.TrimSpace(query)
	if query == "" {
		return nil, provider.ErrEmptyQuery
	}
	if page < 1 {
		page = 1
	}
	params := url.Values{}
	params.Set("q", query)
	params.Set("pos", strconv.Itoa((page-1)*searchPageSize))
	params.Set("cnt", strconv.Itoa(searchPageSize))
	if includeFileList {
		params.Set("filelist", "1")
	}
	var resp searchResponse
	if err := c.apiGet(ctx, "/v1/sub/search", params, &resp); err != nil {
		return nil, err
	}
	items := make([]provider.SearchResult, 0, searchPageSize)
	if resp.Sub != nil {
		for _, sub := range resp.Sub.Subs {
			item, ok := mapSearchItem(sub, includeFileList)
			if !ok {
				continue
			}
			item.PageURL = c.PageURL(item.SID)
			items = append(items, item)
		}
	}
	return &provider.SearchPage{
		Provider: provider.IDAssrt,
		Query:    query,
		Page:     page,
		Items:    items,
	}, nil
}

func mapSearchItem(sub apiSub, includeFileList bool) (provider.SearchResult, bool) {
	if sub.ID <= 0 {
		return provider.SearchResult{}, false
	}
	sid := strconv.FormatInt(sub.ID, 10)
	title := firstNonEmpty(sub.NativeName, sub.Title, sub.Filename, sub.VideoName, sid)
	version := firstNonEmpty(sub.VideoName)
	if version == title {
		version = ""
	}
	item := provider.SearchResult{
		SID:         sid,
		Title:       title,
		Version:     version,
		Langs:       langLabels(sub.Lang),
		Format:      normalizeFormat(sub.Subtype, firstNonEmpty(sub.Filename, sub.VideoName)),
		SourceTag:   strings.TrimSpace(sub.ReleaseSite),
		Installable: true,
	}
	if includeFileList && len(sub.FileList) > 0 {
		item.FileCount = len(sub.FileList)
		item.PackCandidate = len(sub.FileList) > 1
	}
	return item, true
}

func langLabels(lang *apiLang) []string {
	if lang == nil {
		return nil
	}
	out := make([]string, 0, 6)
	seen := map[string]struct{}{}
	add := func(label string) {
		label = strings.TrimSpace(label)
		if label == "" {
			return
		}
		if _, ok := seen[label]; ok {
			return
		}
		seen[label] = struct{}{}
		out = append(out, label)
	}
	if desc := strings.TrimSpace(lang.Desc); desc != "" {
		fields := strings.FieldsFunc(desc, func(r rune) bool {
			switch r {
			case ' ', '\t', '\n', '\r', ',', '，', '/', '、', '|', '·':
				return true
			}
			return false
		})
		for _, f := range fields {
			add(f)
		}
	}
	if len(out) == 0 {
		order := []string{"langchs", "langcht", "langeng", "langdou", "langkor", "langjpn", "langothers"}
		labels := map[string]string{
			"langchs": "简体", "langcht": "繁体", "langeng": "英语",
			"langdou": "双语", "langkor": "韩语", "langjpn": "日语", "langothers": "其他",
		}
		for _, key := range order {
			if lang.LangList[key] {
				add(labels[key])
			}
		}
	}
	return out
}

func normalizeFormat(subtype, fileName string) string {
	raw := strings.TrimSpace(subtype)
	lower := strings.ToLower(raw)
	switch {
	case strings.Contains(lower, "subrip"), strings.Contains(lower, "srt"):
		return "SRT"
	case strings.Contains(lower, "advanced substation"), strings.Contains(lower, "(ass)"):
		return "ASS"
	case strings.Contains(lower, "substation"), strings.Contains(lower, "ssa"):
		return "SSA"
	case strings.Contains(lower, "vtt"):
		return "VTT"
	case strings.Contains(lower, "vobsub"):
		return "SUB"
	case strings.Contains(lower, "sup"):
		return "SUP"
	}
	if raw != "" {
		if i := strings.Index(raw, "("); i > 0 {
			raw = raw[:i]
		}
		return strings.ToUpper(strings.TrimSpace(raw))
	}
	ext := strings.ToLower(fileExt(fileName))
	if ext != "" {
		return strings.ToUpper(strings.TrimPrefix(ext, "."))
	}
	return ""
}

func fileExt(name string) string {
	name = strings.TrimSpace(name)
	if i := strings.LastIndex(name, "."); i >= 0 {
		return name[i:]
	}
	return ""
}

func firstNonEmpty(values ...string) string {
	for _, v := range values {
		if trimmed := strings.TrimSpace(v); trimmed != "" {
			return trimmed
		}
	}
	return ""
}

// Quota fetches the remaining API quota for the configured token.
func (c *Client) Quota(ctx context.Context) (int, error) {
	var resp quotaResponse
	if err := c.apiGet(ctx, "/v1/user/quota", nil, &resp); err != nil {
		return 0, err
	}
	if resp.User == nil {
		return 0, fmt.Errorf("%w: assrt quota missing", provider.ErrProvider)
	}
	return resp.User.Quota, nil
}
