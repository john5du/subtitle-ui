package httpx

import (
	"log"
	"sync"
	"time"
)

// Limiter is a process-wide minimum-interval gate with exponential rate-limit
// backoff. Providers use it for download calls.
type Limiter struct {
	mu           sync.Mutex
	minInterval  time.Duration
	last         time.Time
	backoffUntil time.Time
	backoffStep  time.Duration
	maxBackoff   time.Duration
	label        string
}

// NewLimiter creates a limiter with a default 3s minimum interval.
func NewLimiter(providerID string, minInterval time.Duration) *Limiter {
	if providerID == "" {
		providerID = "provider"
	}
	if minInterval <= 0 {
		minInterval = 3 * time.Second
	}
	return &Limiter{
		label:       providerID,
		minInterval: minInterval,
		backoffStep: 30 * time.Second,
		maxBackoff:  10 * time.Minute,
	}
}

// Wait blocks until the next download attempt is allowed.
func (l *Limiter) Wait() {
	l.mu.Lock()
	now := time.Now()
	var sleep time.Duration
	if now.Before(l.backoffUntil) {
		sleep = l.backoffUntil.Sub(now)
	}
	if !l.last.IsZero() {
		elapsed := now.Add(sleep).Sub(l.last)
		if elapsed < l.minInterval {
			extra := l.minInterval - elapsed
			if extra > sleep {
				sleep = extra
			}
		}
	}
	l.mu.Unlock()
	if sleep > 0 {
		if sleep >= 5*time.Second {
			log.Printf("%s limiter wait sleep_s=%.1f", l.label, sleep.Seconds())
		}
		time.Sleep(sleep)
	}
	l.mu.Lock()
	l.last = time.Now()
	l.mu.Unlock()
}

// MarkRateLimited records an upstream rate limit and extends backoff.
func (l *Limiter) MarkRateLimited() {
	l.mu.Lock()
	defer l.mu.Unlock()
	step := l.backoffStep
	if step <= 0 {
		step = 30 * time.Second
	}
	until := time.Now().Add(step)
	if l.backoffUntil.After(time.Now()) {
		next := l.backoffUntil.Add(step)
		if next.After(until) {
			until = next
		}
	}
	maxUntil := time.Now().Add(l.maxBackoff)
	if until.After(maxUntil) {
		until = maxUntil
	}
	l.backoffUntil = until
	if l.backoffStep < l.maxBackoff {
		l.backoffStep *= 2
		if l.backoffStep > l.maxBackoff {
			l.backoffStep = l.maxBackoff
		}
	}
	remaining := time.Until(l.backoffUntil)
	if remaining < 0 {
		remaining = 0
	}
	log.Printf("%s limiter backoff remaining_s=%.0f step_s=%.0f",
		l.label, remaining.Seconds(), l.backoffStep.Seconds())
}

// MarkSuccess resets rate-limit backoff after a successful call.
func (l *Limiter) MarkSuccess() {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.backoffStep = 30 * time.Second
	l.backoffUntil = time.Time{}
}
