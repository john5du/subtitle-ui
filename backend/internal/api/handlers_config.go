package api

import (
	"context"
	"net/http"

	"subtitle-ui/backend/internal/domain"
)

// Config endpoints accept an update payload and return the effective settings.
func configHandler[Config, Update any](get func() (Config, error), update func(Update) (Config, error)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var cfg Config
		var err error
		switch r.Method {
		case http.MethodGet:
			cfg, err = get()
		case http.MethodPut:
			var req Update
			if !decodeJSONBody(w, r, &req) {
				return
			}
			cfg, err = update(req)
		default:
			writeError(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		if err != nil {
			writeAppError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, cfg)
	}
}

func configTestHandler[Update any](test func(context.Context, Update) (domain.ConnectionTestResult, error)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			writeError(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		var req Update
		if !decodeJSONBody(w, r, &req) {
			return
		}
		result, err := test(r.Context(), req)
		if err != nil {
			writeAppError(w, err)
			return
		}
		writeJSON(w, http.StatusOK, result)
	}
}
