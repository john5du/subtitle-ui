# Local Development, Docker & Release Guide

## Local Development (macOS)

Requirements:
- macOS with `bash` and `lsof`
- Local Go 1.27.5 or newer (see `go.mod`) and Bun 1.5.0 (pinned in `frontend/package.json`)

### One-click scripts

```bash
cp scripts/.env.example scripts/.env   # first time only (gitignored)
./scripts/dev-up.sh                    # start Postgres (if needed), backend :9307, frontend :3300
./scripts/dev-down.sh                  # stop services (use --kill-by-port if pid files are missing)
./scripts/dev-restart.sh               # restart cleanly
```

- Automatically loads `scripts/.env` then `scripts/.env.local` (shell-exported vars take precedence).
- If `DATABASE_URL` is unset, starts the dev-only Compose Postgres (`127.0.0.1:5432`, `postgres:16`, `subtitle`/`subtitle`/`subtitle_ui`).
- Logs are written to `tmp/frontend.out.log`, `tmp/frontend.err.log`, `tmp/backend.out.log`, and `tmp/backend.err.log`.

### Manual startup

```bash
# Terminal 1 — Backend
go run ./backend/cmd/server

# Terminal 2 — Frontend (http://localhost:3300)
cd frontend
bun install
NEXT_PUBLIC_API_BASE=http://localhost:9307 bun run dev
```

### Frontend static build (for Go hosting)

```bash
cd frontend
bun run build
```

Generates `./frontend/out`, which matches the backend's default `UI_DIST`.

## Manual Docker Run

Build and run a local image. `APP_ENV=production` is baked into the image. The published `ghcr.io` image is the README Compose quick start; the commands below run the tag from this build.

The process opens Postgres once during startup and exits if the database is down. There is no connection retry, and `--rm` deletes the app container on that exit, so wait until Postgres is healthy before starting the app.

```bash
docker build -t subtitle-ui:local .

docker network inspect subtitle-ui >/dev/null 2>&1 || docker network create subtitle-ui

docker run -d --name subtitle-ui-pg --network subtitle-ui \
  -e POSTGRES_USER=subtitle \
  -e POSTGRES_PASSWORD=subtitle \
  -e POSTGRES_DB=subtitle_ui \
  --health-cmd="pg_isready -U subtitle -d subtitle_ui" \
  --health-interval=3s --health-timeout=3s --health-retries=20 \
  postgres:16-alpine

for i in $(seq 1 60); do
  status="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' subtitle-ui-pg 2>/dev/null || true)"
  case "$status" in
    healthy) break ;;
    unhealthy|exited|dead)
      echo "Postgres failed (status=$status)" >&2
      exit 1
      ;;
  esac
  if [ "$i" -eq 60 ]; then
    echo "Timed out waiting for Postgres to become healthy" >&2
    exit 1
  fi
  sleep 1
done

docker run --rm --network subtitle-ui -p 9307:9307 \
  -e DATABASE_URL='postgres://subtitle:subtitle@subtitle-ui-pg:5432/subtitle_ui?sslmode=disable' \
  -e ADMIN_TOKEN='replace-me' \
  -e STREAM_TICKET_SECRET='replace-me-too' \
  -v /path/to/movies:/data/media/movies \
  -v /path/to/tv:/data/media/tv \
  subtitle-ui:local
```

Default container paths: `MOVIE_MEDIA_ROOT=/data/media/movies`, `TV_MEDIA_ROOT=/data/media/tv`, `UI_DIST=/app/frontend/out`. Media mounts must be writable because subtitles are created/replaced in-place. Change the example password and tokens before any shared deployment.

## Release & Image Publishing

Releases are published manually via `.github/workflows/docker-publish.yml` (`workflow_dispatch` only; pushing to `main` does not publish):

1. Optional local verification before releasing:
   ```bash
   go test ./backend/...
   cd frontend && bun test && bun run lint && bun run typecheck && bun run build
   ```
2. Commit on `main` using Conventional Commits. Those subjects become the GitHub Release notes.
3. In GitHub Actions, run **Release Container Image** and choose `level`: `patch` (default), `minor`, or `major`. The workflow bumps `backend/internal/version/version.go` and `frontend/package.json` from their current version (`1.0.2` + patch → `1.0.3`, minor → `1.1.0`, major → `2.0.0`).
4. Pipeline runs `go test ./backend/...`, then frontend `bun test`, `bun run lint`, and `bun run typecheck` → builds & pushes `ghcr.io/john5du/subtitle-ui` (`vX.Y.Z`, `X.Y.Z`, `latest`, `sha-<short>`) → commits the version sync back to `main` → tags `vX.Y.Z` → creates a GitHub Release. Notes are commit subjects since the previous tag, oldest first. `chore: sync version files…` commits are omitted.
