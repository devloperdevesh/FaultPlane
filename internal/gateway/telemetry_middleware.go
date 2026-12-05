package gateway

import (
	"net/http"
	"strings"
	"time"

	"github.com/devloperdevesh/FaultPlane/internal/api"
	"github.com/devloperdevesh/FaultPlane/internal/telemetry"
)

func TelemetryMiddleware(
	collector *telemetry.Collector,
	store *api.TelemetryStore,
	next http.Handler,
) http.Handler {
	return http.HandlerFunc(func(
		w http.ResponseWriter,
		r *http.Request,
	) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization, Accept")

		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusOK)
			return
		}

		start := time.Now()

		if r.URL.Path != "/api/demo/telemetry" {
			collector.RecordSessionActivity(r.Header.Get("X-FaultPlane-Session-ID"))
		}
		if !isTelemetryRead(r.URL.Path) && r.Header.Get("X-FaultPlane-Session-ID") == "" {
			collector.BeginRequestSession()
			defer collector.EndRequestSession()
		}
		collector.RecordRequest()

		if store != nil {
			store.Add(api.TelemetryEvent{
				Type:      "request",
				Timestamp: time.Now().UTC(),
				Metadata: map[string]string{
					"method": r.Method,
					"path":   r.URL.Path,
				},
			})
		}

		next.ServeHTTP(w, r)

		collector.RecordRequestLatency(time.Since(start))

		if store != nil {
			store.Add(api.TelemetryEvent{
				Type:      "request_complete",
				Timestamp: time.Now().UTC(),
				Value:     float64(time.Since(start).Microseconds()) / 1000,
				Metadata: map[string]string{
					"method": r.Method,
					"path":   r.URL.Path,
				},
			})
		}

	})
}

func isTelemetryRead(path string) bool {
	switch {
	case path == "/health",
		path == "/metrics",
		path == "/api/metrics",
		path == "/api/logs",
		path == "/api/telemetry",
		path == "/api/network/events",
		path == "/api/v1/metrics/prometheus",
		path == "/api/hardware/status",
		path == "/api/demo/telemetry",
		strings.HasPrefix(path, "/api/workers"):
		return true
	default:
		return false
	}
}
