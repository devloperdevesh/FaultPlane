package telemetry

import "sync"

// ExceptionEvent represents a captured cross-layer telemetry exception.
type ExceptionEvent struct {
	Layer   string
	Code    int
	Message string
}

// SentrialInterceptor ingests cross-layer telemetry exceptions into a thread-safe pool.
type SentrialInterceptor struct {
	mu   sync.Mutex
	pool []ExceptionEvent
}

// NewSentrialInterceptor creates a new SentrialInterceptor instance.
func NewSentrialInterceptor() *SentrialInterceptor {
	return &SentrialInterceptor{
		pool: make([]ExceptionEvent, 0),
	}
}

// Hook records an exception event into the Sentrial telemetry pool.
func (s *SentrialInterceptor) Hook(ev ExceptionEvent) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.pool = append(s.pool, ev)
}

// Drain returns all buffered exception events and clears the pool.
func (s *SentrialInterceptor) Drain() []ExceptionEvent {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := make([]ExceptionEvent, len(s.pool))
	copy(out, s.pool)
	s.pool = s.pool[:0]
	return out
}
