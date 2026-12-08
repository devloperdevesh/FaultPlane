package api

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestChaosInjectHandler(t *testing.T) {
	store := NewChaosStore()
	handler := ChaosInjectHandler(store)

	payload := []byte(`{"scenario":"tcp_set_state","target_node":"primary:8080","agent_id":"test-agent-01"}`)
	req := httptest.NewRequest(http.MethodPost, "/api/chaos/inject", bytes.NewReader(payload))
	rec := httptest.NewRecorder()

	handler.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected status 200, got %d", rec.Code)
	}

	var record ChaosEventRecord
	if err := json.NewDecoder(rec.Body).Decode(&record); err != nil {
		t.Fatalf("failed to decode response: %v", err)
	}

	if record.Scenario != ScenarioTCPSetState {
		t.Errorf("expected scenario %s, got %s", ScenarioTCPSetState, record.Scenario)
	}

	if !record.SubTwoMsBoundMet {
		t.Errorf("expected sub-2ms bound to be met, got %f ms", record.TotalFailoverMs)
	}

	if record.ContextLossCount != 0 {
		t.Errorf("expected 0 context loss count, got %d", record.ContextLossCount)
	}

	if record.TokensPreserved != 4096 {
		t.Errorf("expected 4096 tokens preserved, got %d", record.TokensPreserved)
	}

	if record.Status != "MASKED_FAILOVER_SUCCESS" {
		t.Errorf("expected MASKED_FAILOVER_SUCCESS, got %s", record.Status)
	}
}

func TestChaosHistoryHandler(t *testing.T) {
	store := NewChaosStore()
	store.Inject(ChaosInjectionRequest{
		Scenario:   ScenarioContainerKill,
		TargetNode: "primary:8080",
		AgentID:    "agent-test",
	})

	handler := ChaosHistoryHandler(store)
	req := httptest.NewRequest(http.MethodGet, "/api/chaos/history", nil)
	rec := httptest.NewRecorder()

	handler.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected status 200, got %d", rec.Code)
	}

	var res struct {
		Events []ChaosEventRecord `json:"events"`
		Count  int                `json:"count"`
	}
	if err := json.NewDecoder(rec.Body).Decode(&res); err != nil {
		t.Fatalf("failed to decode history response: %v", err)
	}

	if res.Count < 1 {
		t.Errorf("expected at least 1 event in history, got %d", res.Count)
	}

	if res.Events[0].Scenario != ScenarioContainerKill {
		t.Errorf("expected scenario %s, got %s", ScenarioContainerKill, res.Events[0].Scenario)
	}
}
