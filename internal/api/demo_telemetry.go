package api

import (
	"encoding/json"
	"io"
	"math"
	"net"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/devloperdevesh/FaultPlane/internal/telemetry"
)

type demoTelemetryRequest struct {
	Type       string  `json:"type"`
	WorkflowID string  `json:"workflow_id"`
	Step       uint64  `json:"step,omitempty"`
	DurationMS float64 `json:"duration_ms,omitempty"`
}

// DemoTelemetryHandler accepts local agent-simulator checkpoint and recovery events.
func DemoTelemetryHandler(collector *telemetry.Collector, store *TelemetryStore) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			w.Header().Set("Allow", http.MethodPost)
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		if !isLoopbackRemote(r.RemoteAddr) || !isLocalOrigin(r.Header.Get("Origin")) {
			http.Error(w, "demo telemetry is available only to local clients", http.StatusForbidden)
			return
		}
		if collector == nil || store == nil {
			http.Error(w, "demo telemetry is unavailable", http.StatusServiceUnavailable)
			return
		}

		sessionID := strings.TrimSpace(r.Header.Get("X-FaultPlane-Session-ID"))
		if sessionID == "" || len(sessionID) > 128 {
			http.Error(w, "X-FaultPlane-Session-ID is required", http.StatusBadRequest)
			return
		}

		var event demoTelemetryRequest
		decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16*1024))
		decoder.DisallowUnknownFields()
		if err := decoder.Decode(&event); err != nil {
			http.Error(w, "invalid telemetry event", http.StatusBadRequest)
			return
		}
		if err := decoder.Decode(&struct{}{}); err != io.EOF {
			http.Error(w, "telemetry request must contain one JSON value", http.StatusBadRequest)
			return
		}
		if strings.TrimSpace(event.WorkflowID) == "" || len(event.WorkflowID) > 128 {
			http.Error(w, "workflow_id is required", http.StatusBadRequest)
			return
		}
		event.WorkflowID = strings.TrimSpace(event.WorkflowID)

		now := time.Now().UTC()
		switch event.Type {
		case "checkpoint_recorded":
			collector.RecordSessionActivity(sessionID)
			collector.RecordCheckpoint()
			store.Add(TelemetryEvent{
				Type:      event.Type,
				Timestamp: now,
				Value:     float64(event.Step),
				Metadata: map[string]string{
					"workflow_id": event.WorkflowID,
					"step":        strconv.FormatUint(event.Step, 10),
					"source":      "agent_sim",
				},
			})
		case "recovery_completed":
			if math.IsNaN(event.DurationMS) || math.IsInf(event.DurationMS, 0) || event.DurationMS < 0 || event.DurationMS > 300_000 {
				http.Error(w, "duration_ms is out of range", http.StatusBadRequest)
				return
			}
			collector.RecordSessionActivity(sessionID)
			collector.RecordRecovery(time.Duration(event.DurationMS * float64(time.Millisecond)))
			store.Add(TelemetryEvent{
				Type:      event.Type,
				Timestamp: now,
				Value:     event.DurationMS,
				Metadata: map[string]string{
					"workflow_id": event.WorkflowID,
					"source":      "agent_sim",
				},
			})
		default:
			http.Error(w, "unsupported telemetry event", http.StatusBadRequest)
			return
		}

		writeTelemetryJSON(w, http.StatusAccepted, map[string]string{"status": "recorded"})
	}
}

func isLoopbackRemote(remoteAddr string) bool {
	host, _, err := net.SplitHostPort(remoteAddr)
	if err != nil {
		host = strings.Trim(remoteAddr, "[]")
	}
	ip := net.ParseIP(host)
	return ip != nil && ip.IsLoopback()
}

func isLocalOrigin(origin string) bool {
	if origin == "" {
		return true
	}
	parsed, err := url.Parse(origin)
	if err != nil || (parsed.Scheme != "http" && parsed.Scheme != "https") {
		return false
	}
	host := parsed.Hostname()
	if strings.EqualFold(host, "localhost") {
		return true
	}
	ip := net.ParseIP(host)
	return ip != nil && ip.IsLoopback()
}
