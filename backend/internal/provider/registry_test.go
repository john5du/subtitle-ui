package provider

import (
	"context"
	"testing"
)

type fakeSource struct {
	id      string
	name    string
	enabled bool
}

func (f *fakeSource) ID() string            { return f.id }
func (f *fakeSource) Name() string          { return f.name }
func (f *fakeSource) Enabled() bool         { return f.enabled }
func (f *fakeSource) PageURL(string) string { return "" }
func (f *fakeSource) Search(context.Context, string, int) (*SearchPage, error) {
	return &SearchPage{}, nil
}
func (f *fakeSource) Download(context.Context, string) (*DownloadedFile, error) {
	return &DownloadedFile{}, nil
}

func TestRegistryRegisterGetListAndReplace(t *testing.T) {
	r := NewRegistry()
	a := &fakeSource{id: "SubHD", name: "SubHD", enabled: true}
	b := &fakeSource{id: " assrt ", name: "Assrt", enabled: false}
	r.Register(a)
	r.Register(b)
	r.Register(nil)
	r.Register(&fakeSource{id: " "})

	got, ok := r.Get("SUBHD")
	if !ok || got != a {
		t.Fatalf("Get(SUBHD) = %v, %v", got, ok)
	}
	if _, ok := r.Get("missing"); ok {
		t.Fatal("Get(missing) should miss")
	}

	list := r.List()
	if len(list) != 2 || list[0].ID() != "SubHD" || list[1].ID() != " assrt " {
		t.Fatalf("unexpected list order: %+v", list)
	}

	replacement := &fakeSource{id: "subhd", name: "SubHD v2", enabled: false}
	r.Register(replacement)
	got, ok = r.Get("subhd")
	if !ok || got != replacement {
		t.Fatalf("replaced provider not returned: %v", got)
	}
	list = r.List()
	if len(list) != 2 || list[0] != replacement {
		t.Fatalf("replace must preserve order: %+v", list)
	}
}

func TestNilRegistry(t *testing.T) {
	var r *Registry
	r.Register(&fakeSource{id: "x"})
	if _, ok := r.Get("x"); ok {
		t.Fatal("nil registry Get should miss")
	}
	if list := r.List(); list != nil {
		t.Fatalf("nil registry List = %+v", list)
	}
}
