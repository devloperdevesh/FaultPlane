package gateway

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/devloperdevesh/FaultPlane/internal/telemetry"
)

func TestTelemetryMiddlewareTracksInFlightSessions(t *testing.T) {
	registry := telemetry.NewRegistry()
	collector := telemetry.NewCollector(registry)
	entered := make(chan struct{})
	release := make(chan struct{})
	handler := TelemetryMiddleware(collector, nil, http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		close(entered)
		<-release
		w.WriteHeader(http.StatusOK)
	}))

	done := make(chan struct{})
	go func() {
		handler.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(http.MethodPost, "/api/workflows", nil))
		close(done)
	}()

	<-entered
	if got := registry.Snapshot().ActiveSessions; got != 1 {
		t.Fatalf("active sessions during request = %d, want 1", got)
	}

	close(release)
	<-done
	if got := registry.Snapshot().ActiveSessions; got != 0 {
		t.Fatalf("active sessions after request = %d, want 0", got)
	}
}
