package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestRunReportsCheckpointAndRecoveryToDaemon(t *testing.T) {
	var events []map[string]any
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost || r.URL.Path != "/api/demo/telemetry" {
			t.Errorf("unexpected telemetry request: %s %s", r.Method, r.URL.Path)
		}
		if got := r.Header.Get("X-FaultPlane-Session-ID"); got != "demo-agent" {
			t.Errorf("session id = %q, want demo-agent", got)
		}
		var event map[string]any
		if err := json.NewDecoder(r.Body).Decode(&event); err != nil {
			t.Errorf("decode event: %v", err)
		}
		events = append(events, event)
		w.WriteHeader(http.StatusAccepted)
	}))
	defer server.Close()

	if err := run(server.URL); err != nil {
		t.Fatalf("run simulator: %v", err)
	}

	if len(events) != 2 || events[0]["type"] != "checkpoint_recorded" || events[1]["type"] != "recovery_completed" {
		t.Fatalf("reported events = %#v", events)
	}
	if events[0]["workflow_id"] != "demo-agent" || events[1]["workflow_id"] != "demo-agent" {
		t.Fatalf("reported workflow IDs = %#v", events)
	}
}
