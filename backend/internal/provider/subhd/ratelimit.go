package subhd

import (
	"time"

	"subtitle-ui/backend/internal/provider/httpx"
)

// limiter is a minimum-interval gate for SubHD download API calls, backed by
// the shared provider rate limiter.
type limiter struct {
	inner *httpx.Limiter
}

func newLimiter(minInterval time.Duration) *limiter {
	return &limiter{inner: httpx.NewLimiterWithProvider("subhd", minInterval)}
}

func (l *limiter) wait() {
	l.inner.Wait()
}

func (l *limiter) markRateLimited() {
	l.inner.MarkRateLimited()
}

func (l *limiter) markSuccess() {
	l.inner.MarkSuccess()
}
