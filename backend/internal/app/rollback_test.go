package app

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"subtitle-ui/backend/internal/config"
	"subtitle-ui/backend/internal/domain"
	"subtitle-ui/backend/internal/store"
)

func TestRollbackDeleteViaBackup(t *testing.T) {
	base := t.TempDir()
	svc, video := newMovieServiceFixture(t, base, "1\n00:00:01,000 --> 00:00:02,000\nhello\n")
	defer func() { _ = svc.Close() }()
	sub := video.Subtitles[0]
	path := sub.Path

	if err := svc.DeleteSubtitle(video.ID, sub.ID); err != nil {
		t.Fatalf("delete: %v", err)
	}
	if _, err := os.Stat(path); !os.IsNotExist(err) {
		t.Fatalf("expected file removed")
	}

	logs := svc.ListLogs(20)
	var opID string
	for _, log := range logs {
		if log.Action == "delete" && log.Status == "ok" && log.BackupPath != "" {
			opID = log.ID
			break
		}
	}
	if opID == "" {
		t.Fatal("missing delete log")
	}

	result, err := svc.RollbackOperation(opID)
	if err != nil {
		t.Fatalf("rollback: %v", err)
	}
	if !result.OK {
		t.Fatalf("not ok: %+v", result)
	}
	if _, err := os.Stat(path); err != nil {
		t.Fatalf("restored file missing: %v", err)
	}
	v := mustGetVideo(t, svc, video.ID)
	if len(v.Subtitles) < 1 {
		t.Fatalf("db not refreshed: %+v", v)
	}
}

func TestRollbackRejectsRecreatedDeleteTarget(t *testing.T) {
	svc, video := newMovieServiceFixture(t, t.TempDir(), "1\n00:00:01,000 --> 00:00:02,000\nold\n")
	t.Cleanup(func() { _ = svc.Close() })
	sub := video.Subtitles[0]

	if err := svc.DeleteSubtitle(video.ID, sub.ID); err != nil {
		t.Fatal(err)
	}
	log, ok := latestLogByAction(svc.ListLogs(20), "delete")
	if !ok {
		t.Fatal("missing delete log")
	}
	const newer = "1\n00:00:01,000 --> 00:00:02,000\nnew\n"
	if err := os.WriteFile(sub.Path, []byte(newer), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.RollbackOperation(log.ID); !errors.Is(err, ErrRollbackConflict) {
		t.Fatalf("expected a rollback conflict, got %v", err)
	}
	if data, err := os.ReadFile(sub.Path); err != nil || string(data) != newer {
		t.Fatalf("newer subtitle was not preserved: %q, %v", data, err)
	}
}

func TestRollbackUploadChecksCurrentVersion(t *testing.T) {
	svc, video := newMovieServiceFixture(t, t.TempDir(), "")
	t.Cleanup(func() { _ = svc.Close() })
	const original = "1\n00:00:01,000 --> 00:00:02,000\nhello\n"
	sub, err := svc.installSubtitleBytes(context.Background(), video.ID, []byte(original), "track.en.srt", "en", "", SubtitleUploadOptions{})
	if err != nil {
		t.Fatal(err)
	}
	log, ok := latestLogByAction(svc.ListLogs(20), "upload")
	if !ok {
		t.Fatal("missing upload log")
	}

	if err := os.WriteFile(sub.Path, []byte(original+"edited"), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.RollbackOperation(log.ID); !errors.Is(err, ErrRollbackConflict) {
		t.Fatalf("expected a rollback conflict, got %v", err)
	}
	if data, err := os.ReadFile(sub.Path); err != nil || string(data) != original+"edited" {
		t.Fatalf("edited subtitle was not preserved: %q, %v", data, err)
	}

	if err := os.WriteFile(sub.Path, []byte(original), 0o600); err != nil {
		t.Fatal(err)
	}
	if result, err := svc.RollbackOperation(log.ID); err != nil || !result.OK {
		t.Fatalf("unchanged subtitle should be eligible for rollback: %+v, %v", result, err)
	}
	if _, err := os.Stat(sub.Path); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("upload should be removed after rollback: %v", err)
	}
}

func TestRollbackReplacementRestoresOriginalSource(t *testing.T) {
	const original = "1\n00:00:01,000 --> 00:00:02,000\nold\n"
	svc, video := newMovieServiceFixture(t, t.TempDir(), original)
	t.Cleanup(func() { _ = svc.Close() })
	sub := video.Subtitles[0]
	_, err := svc.installSubtitleBytes(t.Context(), video.ID, []byte(original+"edited"), "track.zh.srt", "zh", sub.ID, SubtitleUploadOptions{})
	if err != nil {
		t.Fatal(err)
	}
	log, ok := latestLogByAction(svc.ListLogs(20), "replace")
	if !ok {
		t.Fatal("missing replace log")
	}
	if _, err := svc.RollbackOperation(log.ID); err != nil {
		t.Fatal(err)
	}
	restored := mustGetVideo(t, svc, video.ID).Subtitles
	if len(restored) != 1 || restored[0].Source != domain.SubtitleSourceDirectory || restored[0].SourceDetail != "" {
		t.Fatalf("expected original directory source: %+v", restored)
	}
	if data, err := os.ReadFile(sub.Path); err != nil || string(data) != original {
		t.Fatalf("expected original subtitle bytes: %q, %v", data, err)
	}
}

func TestConfirmTokenRoundTrip(t *testing.T) {
	base := t.TempDir()
	movieRoot := filepath.Join(base, "movies")
	tvRoot := filepath.Join(base, "tv")
	_ = os.MkdirAll(movieRoot, 0o755)
	_ = os.MkdirAll(tvRoot, 0o755)
	svc, err := NewService(configFromRoots(t, movieRoot, tvRoot))
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = svc.Close() }()

	params := map[string]any{"videoId": "v1", "subtitleId": "s1"}
	// nil vs empty slice should hash the same for optional list fields.
	paramsNil := map[string]any{"movieDirs": nil, "tvDirs": nil}
	paramsEmpty := map[string]any{"movieDirs": []string{}, "tvDirs": []string{}}
	tokA, err := svc.IssueMCPConfirmToken("scan_files", paramsNil)
	if err != nil {
		t.Fatalf("issue nil: %v", err)
	}
	if err := svc.ValidateMCPConfirmToken("scan_files", paramsEmpty, tokA.ConfirmToken); err != nil {
		t.Fatalf("nil/empty slice mismatch: %v", err)
	}

	tok, err := svc.IssueMCPConfirmToken("delete_subtitle", params)
	if err != nil {
		t.Fatalf("issue: %v", err)
	}
	if err := svc.ValidateMCPConfirmToken("delete_subtitle", params, tok.ConfirmToken); err != nil {
		t.Fatalf("validate: %v", err)
	}
	// Single-use: second validate fails.
	if err := svc.ValidateMCPConfirmToken("delete_subtitle", params, tok.ConfirmToken); err == nil {
		t.Fatal("expected replay rejected")
	}
	if err := svc.ValidateMCPConfirmToken("delete_subtitle", params, ""); err == nil {
		t.Fatal("expected empty token error")
	}
	tok2, _ := svc.IssueMCPConfirmToken("delete_subtitle", params)
	if err := svc.ValidateMCPConfirmToken("other_tool", params, tok2.ConfirmToken); err == nil {
		t.Fatal("expected tool mismatch")
	}
}

func TestConfirmTokenRejectsLegacyV1(t *testing.T) {
	base := t.TempDir()
	movieRoot := filepath.Join(base, "movies")
	tvRoot := filepath.Join(base, "tv")
	_ = os.MkdirAll(movieRoot, 0o755)
	_ = os.MkdirAll(tvRoot, 0o755)
	svc, err := NewService(configFromRoots(t, movieRoot, tvRoot))
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = svc.Close() }()

	raw, err := json.Marshal(confirmEnvelope{V: 1, Tool: "delete_subtitle"})
	if err != nil {
		t.Fatalf("marshal v1 token: %v", err)
	}
	legacyToken := base64.RawURLEncoding.EncodeToString(raw)
	err = svc.ValidateMCPConfirmToken("delete_subtitle", map[string]any{}, legacyToken)
	if err == nil || !strings.Contains(err.Error(), "unsupported confirmToken version") {
		t.Fatalf("expected unsupported v1 token, got %v", err)
	}
}

func TestConfirmTokenReplayRejectedAcrossRestart(t *testing.T) {
	base := t.TempDir()
	movieRoot := filepath.Join(base, "movies")
	tvRoot := filepath.Join(base, "tv")
	_ = os.MkdirAll(movieRoot, 0o755)
	_ = os.MkdirAll(tvRoot, 0o755)
	dsn := store.TestDSN(t)
	cfg := config.Config{
		MovieMediaRoot: movieRoot,
		TVMediaRoot:    tvRoot,
		DatabaseURL:    dsn,
		AdminToken:     "secret",
	}
	svc1, err := NewService(cfg)
	if err != nil {
		t.Fatal(err)
	}
	params := map[string]any{"videoId": "v1", "subtitleId": "s1"}
	tok, err := svc1.IssueMCPConfirmToken("delete_subtitle", params)
	if err != nil {
		t.Fatalf("issue: %v", err)
	}
	if err := svc1.ValidateMCPConfirmToken("delete_subtitle", params, tok.ConfirmToken); err != nil {
		t.Fatalf("first validate: %v", err)
	}
	_ = svc1.Close()

	svc2, err := NewService(cfg)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = svc2.Close() }()
	if err := svc2.ValidateMCPConfirmToken("delete_subtitle", params, tok.ConfirmToken); err == nil {
		t.Fatal("expected replay rejected after restart")
	}
}

func configFromRoots(t *testing.T, movie, tv string) config.Config {
	t.Helper()
	return config.Config{
		MovieMediaRoot: movie,
		TVMediaRoot:    tv,
		DatabaseURL:    store.TestDSN(t),
		AdminToken:     "secret",
	}
}
