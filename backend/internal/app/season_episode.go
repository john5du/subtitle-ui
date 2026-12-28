package app

import (
	"subtitle-ui/backend/internal/domain"
	"subtitle-ui/backend/internal/episode"
)

func videoSeasonEpisode(v domain.Video) *episode.Match {
	if v.Season != nil && v.Episode != nil {
		return &episode.Match{Season: *v.Season, Episode: *v.Episode}
	}
	// Older rows can still be read during the first incremental scan.
	title := v.Title
	if title == v.SeriesTitle {
		title = ""
	}
	return episode.Resolve(v.FileName, v.Directory, title, "", "")
}
