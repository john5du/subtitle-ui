package mcp

import (
	"context"

	"github.com/modelcontextprotocol/go-sdk/mcp"

	"subtitle-ui/backend/internal/app"
	"subtitle-ui/backend/internal/domain"
	"subtitle-ui/backend/internal/provider"
)

type assrtSearchIn struct {
	VideoID string `json:"videoId" jsonschema:"video id to build default query"`
	Query   string `json:"q,omitempty"`
	Page    int    `json:"page,omitempty"`
}

type assrtDownloadIn struct {
	VideoID      string `json:"videoId"`
	SID          string `json:"sid"`
	Label        string `json:"label,omitempty"`
	ReplaceID    string `json:"replaceId,omitempty"`
	ArchiveEntry string `json:"archiveEntry,omitempty"`
	ConfirmToken string `json:"confirmToken,omitempty" jsonschema:"from assrt_download_preview"`
}

type assrtSeasonPrepareIn struct {
	SID                string   `json:"sid"`
	VideoIDs           []string `json:"videoIds"`
	Season             int      `json:"season,omitempty"`
	LanguagePreference string   `json:"languagePreference,omitempty"`
	FormatPreference   string   `json:"formatPreference,omitempty"`
	SkipExisting       bool     `json:"skipExisting,omitempty"`
	Label              string   `json:"label,omitempty"`
}

type assrtSeasonInstallIn struct {
	CacheToken   string                    `json:"cacheToken"`
	Mappings     []app.ArchiveBatchMapping `json:"mappings"`
	ConfirmToken string                    `json:"confirmToken,omitempty" jsonschema:"from assrt_season_install_preview"`
}

func registerAssrtTools(s *mcp.Server, svc *app.Service) {
	mcp.AddTool(s, &mcp.Tool{
		Name:        "assrt_search",
		Description: "Search ASSRT (assrt.net) for subtitles. Requires ASSRT enabled with an API token.",
	}, func(ctx context.Context, _ *mcp.CallToolRequest, in assrtSearchIn) (*mcp.CallToolResult, *provider.SearchPage, error) {
		page, err := svc.SearchSubtitleProvider(ctx, provider.IDAssrt, in.VideoID, app.SubtitleSearchOptions{Query: in.Query, Page: in.Page})
		return nil, page, err
	})

	mcp.AddTool(s, &mcp.Tool{
		Name:        "assrt_download_preview",
		Description: "Issue confirmToken for assrt_download.",
	}, func(_ context.Context, _ *mcp.CallToolRequest, in assrtDownloadIn) (*mcp.CallToolResult, map[string]any, error) {
		params := assrtDownloadParams(in)
		tok, err := svc.IssueMCPConfirmToken("assrt_download", params)
		if err != nil {
			return nil, nil, err
		}
		return nil, map[string]any{"confirmToken": tok.ConfirmToken, "expiresAt": tok.ExpiresAt, "ttlSeconds": tok.TTLSeconds}, nil
	})

	mcp.AddTool(s, &mcp.Tool{
		Name:        "assrt_download",
		Description: "Download an ASSRT subtitle by sid. Requires confirmToken from assrt_download_preview.",
	}, func(ctx context.Context, _ *mcp.CallToolRequest, in assrtDownloadIn) (*mcp.CallToolResult, domain.Subtitle, error) {
		params := assrtDownloadParams(in)
		if err := svc.ValidateMCPConfirmToken("assrt_download", params, in.ConfirmToken); err != nil {
			return nil, domain.Subtitle{}, err
		}
		ctx = app.WithOpAudit(ctx, domain.OpSourceMCP, "assrt_download")
		sub, err := svc.InstallFromSubtitleProvider(ctx, provider.IDAssrt, in.VideoID, in.SID, app.SubtitleInstallOptions{
			Label: in.Label, ReplaceID: in.ReplaceID, ArchiveEntry: in.ArchiveEntry,
		})
		return nil, sub, err
	})

	mcp.AddTool(s, &mcp.Tool{
		Name:        "assrt_season_prepare",
		Description: "Download an ASSRT season pack candidate once, cache it, and suggest episode mappings. Then assrt_season_install_preview → assrt_season_install.",
	}, func(ctx context.Context, _ *mcp.CallToolRequest, in assrtSeasonPrepareIn) (*mcp.CallToolResult, app.SubtitlePackPrepareResult, error) {
		ctx = app.WithOpAudit(ctx, domain.OpSourceMCP, "assrt_season_prepare")
		result, err := svc.PrepareSubtitlePack(ctx, app.SubtitlePackPrepareOptions{
			ProviderID: provider.IDAssrt,
			SID:        in.SID, VideoIDs: in.VideoIDs, Season: in.Season,
			LanguagePreference: in.LanguagePreference, FormatPreference: in.FormatPreference,
			SkipExisting: in.SkipExisting, Label: in.Label,
		})
		return nil, result, err
	})

	mcp.AddTool(s, &mcp.Tool{
		Name:        "assrt_season_install_preview",
		Description: "Issue confirmToken for assrt_season_install.",
	}, func(_ context.Context, _ *mcp.CallToolRequest, in assrtSeasonInstallIn) (*mcp.CallToolResult, map[string]any, error) {
		params := map[string]any{"cacheToken": in.CacheToken, "mappings": in.Mappings}
		tok, err := svc.IssueMCPConfirmToken("assrt_season_install", params)
		if err != nil {
			return nil, nil, err
		}
		return nil, map[string]any{"confirmToken": tok.ConfirmToken, "expiresAt": tok.ExpiresAt, "ttlSeconds": tok.TTLSeconds, "mappingCount": len(in.Mappings)}, nil
	})

	mcp.AddTool(s, &mcp.Tool{
		Name:        "assrt_season_install",
		Description: "Install ASSRT season pack mappings. Requires confirmToken from assrt_season_install_preview.",
	}, func(ctx context.Context, _ *mcp.CallToolRequest, in assrtSeasonInstallIn) (*mcp.CallToolResult, app.SubtitlePackInstallResult, error) {
		params := map[string]any{"cacheToken": in.CacheToken, "mappings": in.Mappings}
		if err := svc.ValidateMCPConfirmToken("assrt_season_install", params, in.ConfirmToken); err != nil {
			return nil, app.SubtitlePackInstallResult{}, err
		}
		ctx = app.WithOpAudit(ctx, domain.OpSourceMCP, "assrt_season_install")
		result, err := svc.InstallSubtitlePack(ctx, app.SubtitlePackInstallOptions{
			ProviderID: provider.IDAssrt, CacheToken: in.CacheToken, Mappings: in.Mappings,
		})
		return nil, result, err
	})
}

func assrtDownloadParams(in assrtDownloadIn) map[string]any {
	return map[string]any{
		"videoId": in.VideoID, "sid": in.SID, "label": in.Label,
		"replaceId": in.ReplaceID, "archiveEntry": in.ArchiveEntry,
	}
}
