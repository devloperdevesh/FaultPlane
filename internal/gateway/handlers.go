package gateway

import (
	"encoding/json"
	"net/http"
	"time"

	"github.com/devloperdevesh/FaultPlane/internal/telemetry"
)

type HealthResponse struct {
	Status           string    `json:"status"`
	Service          string    `json:"service"`
	Timestamp        time.Time `json:"timestamp"`
	UptimeSeconds    float64   `json:"uptime_seconds"`
	ActiveSessions   uint64    `json:"active_sessions"`
	CheckpointsTotal uint64    `json:"checkpoints_total"`
	FailoversTotal   uint64    `json:"failovers_total"`
	LastFailoverMs   *float64  `json:"last_failover_ms"`
}

type MetricsResponse struct {
	Requests uint64  `json:"requests"`
	Latency  float64 `json:"latency"`
	CPU      float64 `json:"cpu"`
	Memory   float64 `json:"memory"`
}

func healthHandler(registry *telemetry.Registry) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		now := time.Now()
		var metrics telemetry.RuntimeMetrics
		if registry != nil {
			metrics = registry.Snapshot()
		}
		writeJSON(
			w,
			http.StatusOK,
			HealthResponse{
				Status:           "healthy",
				Service:          "faultplane-gateway",
				Timestamp:        now,
				UptimeSeconds:    time.Since(gatewayStartedAt).Seconds(),
				ActiveSessions:   metrics.ActiveSessions,
				CheckpointsTotal: metrics.CheckpointsTotal,
				FailoversTotal:   metrics.FailoversTotal,
				LastFailoverMs:   metrics.LastFailoverMs,
			},
		)
	}
}

var gatewayStartedAt = time.Now()

func writeJSON(w http.ResponseWriter, status int, value interface{}) {
	payload, err := json.Marshal(value)
	if err != nil {
		http.Error(w, "failed to encode JSON response", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if _, err := w.Write(payload); err != nil {
		return
	}
}
