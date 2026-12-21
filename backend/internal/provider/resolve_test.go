package provider

import (
	"archive/zip"
	"bytes"
	"errors"
	"testing"
)

func makeZip(t *testing.T, files map[string]string) []byte {
	t.Helper()
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	for name, content := range files {
		w, err := zw.Create(name)
		if err != nil {
			t.Fatalf("zip create %s: %v", name, err)
		}
		if _, err := w.Write([]byte(content)); err != nil {
			t.Fatalf("zip write %s: %v", name, err)
		}
	}
	if err := zw.Close(); err != nil {
		t.Fatalf("zip close: %v", err)
	}
	return buf.Bytes()
}

func TestResolveInstallablePlainAndArchive(t *testing.T) {
	got, err := ResolveInstallable(&DownloadedFile{
		SID: "1", FileName: "movie.zh.srt", Data: []byte("1\n00:00:01,000 --> 00:00:02,000\nhi\n"),
	}, "")
	if err != nil || got.FileName != "movie.zh.srt" || got.Ext != ".srt" {
		t.Fatalf("plain resolve = %+v, %v", got, err)
	}

	zipData := makeZip(t, map[string]string{"sub/a.srt": "a", "sub/b.ass": "b"})
	_, err = ResolveInstallable(&DownloadedFile{SID: "2", FileName: "pack.zip", Data: zipData}, "")
	if !errors.Is(err, ErrMultipleEntries) {
		t.Fatalf("want ErrMultipleEntries, got %v", err)
	}
	var multi *MultipleEntriesError
	if !errors.As(err, &multi) || len(multi.Entries) != 2 {
		t.Fatalf("want MultipleEntriesError with 2 entries, got %v", err)
	}

	got, err = ResolveInstallable(&DownloadedFile{SID: "3", FileName: "pack.zip", Data: zipData}, "sub/b.ass")
	if err != nil || got.FileName != "b.ass" || got.Ext != ".ass" {
		t.Fatalf("archive resolve = %+v, %v", got, err)
	}
}

func TestResolveInstallableRejectsEmptyAndUnknown(t *testing.T) {
	if _, err := ResolveInstallable(nil, ""); !errors.Is(err, ErrProvider) {
		t.Fatalf("empty payload: want ErrProvider, got %v", err)
	}
	if _, err := ResolveInstallable(&DownloadedFile{SID: "x", FileName: "a.txt", Data: []byte("x")}, ""); !errors.Is(err, ErrNotInstallable) {
		t.Fatalf("txt: want ErrNotInstallable, got %v", err)
	}
}
