package api

import (
	"encoding/json"
	"errors"
	"net/http"
	"time"

	"github.com/devloperdevesh/FaultPlane/internal/control"
)

type recoverRequest struct {
	WorkflowID string `json:"workflow_id"`
}

func RecoverHandler(controller *control.Controller, stores ...*TelemetryStore) func(http.ResponseWriter, *http.Request) {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		ownerID, ok := authenticatedUserID(w, r)
		if !ok {
			return
		}
		var req recoverRequest

		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, "invalid request body", http.StatusBadRequest)
			return
		}

		if req.WorkflowID == "" {
			http.Error(w, "workflow_id is required", http.StatusBadRequest)
			return
		}

		startedAt := time.Now()
		if err := controller.RecoverContextForOwner(r.Context(), ownerID, req.WorkflowID); err != nil {
			if errors.Is(err, control.ErrWorkflowNotFound) || errors.Is(err, control.ErrCheckpointNotFound) {
				http.Error(w, "workflow not found", http.StatusNotFound)
				return
			}
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		duration := time.Since(startedAt)
		if store := firstTelemetryStore(stores); store != nil {
			store.Add(TelemetryEvent{
				Type:      "recovery_completed",
				Timestamp: time.Now().UTC(),
				Value:     float64(duration.Microseconds()) / 1000,
				Metadata: map[string]string{
					"workflow_id": req.WorkflowID,
					"source":      "control_plane",
				},
			})
		}
		payload, err := json.Marshal(map[string]string{
			"status": "recovered",
		})
		if err != nil {
			http.Error(w, "failed to encode recovery response", http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write(payload)
	}
}
