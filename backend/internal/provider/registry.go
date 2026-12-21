package provider

import "sync"

// Registry holds registered subtitle providers by normalized ID.
// Register replaces an existing provider in place (hot reload) while keeping
// registration order stable.
type Registry struct {
	mu    sync.RWMutex
	items map[string]Source
	order []string
}

// NewRegistry creates an empty provider registry.
func NewRegistry() *Registry {
	return &Registry{items: make(map[string]Source)}
}

// Register adds or replaces a provider. Nil sources / empty IDs are ignored.
func (r *Registry) Register(src Source) {
	if r == nil || src == nil {
		return
	}
	id := NormalizeID(src.ID())
	if id == "" {
		return
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.items == nil {
		r.items = make(map[string]Source)
	}
	if _, exists := r.items[id]; !exists {
		r.order = append(r.order, id)
	}
	r.items[id] = src
}

// Get returns the registered provider for id, if any.
func (r *Registry) Get(id string) (Source, bool) {
	if r == nil {
		return nil, false
	}
	r.mu.RLock()
	defer r.mu.RUnlock()
	src, ok := r.items[NormalizeID(id)]
	return src, ok
}

// List returns registered providers in registration order.
func (r *Registry) List() []Source {
	if r == nil {
		return nil
	}
	r.mu.RLock()
	defer r.mu.RUnlock()
	out := make([]Source, 0, len(r.order))
	for _, id := range r.order {
		if src, ok := r.items[id]; ok {
			out = append(out, src)
		}
	}
	return out
}
