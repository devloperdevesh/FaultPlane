package gateway

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/devloperdevesh/FaultPlane/internal/api"
	"github.com/devloperdevesh/FaultPlane/internal/auth"
	"github.com/devloperdevesh/FaultPlane/internal/control"
	"github.com/devloperdevesh/FaultPlane/internal/telemetry"
)

type rejectingTokenVerifier struct {
	called bool
}

func (v *rejectingTokenVerifier) Verify(context.Context, string) (string, error) {
	v.called = true
	return "", auth.ErrInvalidToken
}

func (*rejectingTokenVerifier) Configured() bool {
	return true
}

type userTokenVerifier map[string]string

func (v userTokenVerifier) Verify(_ context.Context, token string) (string, error) {
	userID, ok := v[token]
	if !ok {
		return "", auth.ErrInvalidToken
	}
	return userID, nil
}

func (userTokenVerifier) Configured() bool { return true }

func TestGatewayExposesHealthUptimeAndMetricsAlias(t *testing.T) {
	registry := telemetry.NewRegistry()
	collector := telemetry.NewCollector(registry)
	handler := NewRouterWithEngineAndVerifier(
		registry,
		collector,
		nil,
		nil,
		nil,
		nil,
		nil,
		nil,
		NewRoutingEngine(),
		userTokenVerifier{},
	)

	for _, path := range []string{"/metrics", "/api/metrics"} {
		response := httptest.NewRecorder()
		handler.ServeHTTP(response, httptest.NewRequest(http.MethodGet, path, nil))
		if response.Code != http.StatusOK {
			t.Fatalf("%s status = %d, want %d", path, response.Code, http.StatusOK)
		}
		var payload map[string]interface{}
		if err := json.Unmarshal(response.Body.Bytes(), &payload); err != nil {
			t.Fatalf("%s response JSON: %v", path, err)
		}
		if _, ok := payload["checkpoints"].(float64); !ok {
			t.Fatalf("%s response does not contain numeric checkpoint count: %s", path, response.Body)
		}
		for _, field := range []string{
			"active_sessions",
			"checkpoints_total",
			"failovers_total",
			"last_failover_ms",
		} {
			if _, ok := payload[field]; !ok {
				t.Errorf("%s response does not contain %q: %s", path, field, response.Body)
			}
		}
	}

	response := httptest.NewRecorder()
	healthHandler(registry)(response, httptest.NewRequest(http.MethodGet, "/health", nil))
	var health HealthResponse
	if err := json.Unmarshal(response.Body.Bytes(), &health); err != nil {
		t.Fatalf("health response JSON: %v", err)
	}
	if health.Status != "healthy" || health.UptimeSeconds < 0 {
		t.Fatalf("health status/uptime = %q/%f", health.Status, health.UptimeSeconds)
	}
	if health.ActiveSessions != 0 || health.CheckpointsTotal != 0 || health.FailoversTotal != 0 {
		t.Fatalf("unexpected health counters: %+v", health)
	}
}

func TestDemoAgentTelemetryUpdatesMetricsAndEventStream(t *testing.T) {
	registry := telemetry.NewRegistry()
	collector := telemetry.NewCollector(registry)
	events := api.NewTelemetryStore()
	handler := NewRouterWithEngineAndVerifier(
		registry,
		collector,
		nil,
		events,
		nil,
		nil,
		nil,
		nil,
		NewRoutingEngine(),
		userTokenVerifier{},
	)

	send := func(body string) *httptest.ResponseRecorder {
		request := httptest.NewRequest(http.MethodPost, "/api/demo/telemetry", strings.NewReader(body))
		request.RemoteAddr = "127.0.0.1:12345"
		request.Header.Set("X-FaultPlane-Session-ID", "demo-agent")
		request.Header.Set("Content-Type", "application/json")
		response := httptest.NewRecorder()
		handler.ServeHTTP(response, request)
		return response
	}

	checkpoint := send(`{"type":"checkpoint_recorded","workflow_id":"demo-agent","step":3}`)
	if checkpoint.Code != http.StatusAccepted {
		t.Fatalf("checkpoint status = %d, want %d: %s", checkpoint.Code, http.StatusAccepted, checkpoint.Body)
	}
	recovery := send(`{"type":"recovery_completed","workflow_id":"demo-agent","duration_ms":12.5}`)
	if recovery.Code != http.StatusAccepted {
		t.Fatalf("recovery status = %d, want %d: %s", recovery.Code, http.StatusAccepted, recovery.Body)
	}

	metrics := registry.Snapshot()
	if metrics.ActiveSessions != 1 || metrics.CheckpointsTotal != 1 || metrics.FailoversTotal != 1 {
		t.Fatalf("unexpected runtime metrics: %+v", metrics)
	}
	if metrics.LastFailoverMs == nil || *metrics.LastFailoverMs != 12.5 {
		t.Fatalf("last failover latency = %v, want 12.5ms", metrics.LastFailoverMs)
	}

	for _, path := range []string{"/health", "/metrics"} {
		response := httptest.NewRecorder()
		handler.ServeHTTP(response, httptest.NewRequest(http.MethodGet, path, nil))
		var payload map[string]interface{}
		if err := json.Unmarshal(response.Body.Bytes(), &payload); err != nil {
			t.Fatalf("%s response JSON: %v", path, err)
		}
		if payload["active_sessions"] != float64(1) ||
			payload["checkpoints_total"] != float64(1) ||
			payload["failovers_total"] != float64(1) ||
			payload["last_failover_ms"] != 12.5 {
			t.Fatalf("%s counters = %#v", path, payload)
		}
	}

	var eventTypes []string
	for _, event := range events.Snapshot() {
		if event.Type == "checkpoint_recorded" || event.Type == "recovery_completed" {
			eventTypes = append(eventTypes, event.Type)
		}
	}
	if strings.Join(eventTypes, ",") != "checkpoint_recorded,recovery_completed" {
		t.Fatalf("event stream types = %v", eventTypes)
	}
}

func TestDemoAgentTelemetryRejectsRemoteOrigin(t *testing.T) {
	registry := telemetry.NewRegistry()
	handler := NewRouterWithEngineAndVerifier(
		registry,
		telemetry.NewCollector(registry),
		nil,
		api.NewTelemetryStore(),
		nil,
		nil,
		nil,
		nil,
		NewRoutingEngine(),
		userTokenVerifier{},
	)
	request := httptest.NewRequest(http.MethodPost, "/api/demo/telemetry", strings.NewReader(
		`{"type":"checkpoint_recorded","workflow_id":"demo-agent","step":1}`,
	))
	request.RemoteAddr = "127.0.0.1:12345"
	request.Header.Set("Origin", "https://faultplane.vercel.app")
	request.Header.Set("X-FaultPlane-Session-ID", "demo-agent")
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, request)

	if response.Code != http.StatusForbidden {
		t.Fatalf("status = %d, want %d", response.Code, http.StatusForbidden)
	}
	if metrics := registry.Snapshot(); metrics.CheckpointsTotal != 0 || metrics.ActiveSessions != 0 {
		t.Fatalf("rejected telemetry changed counters: %+v", metrics)
	}
}

func TestGatewayControlRoutesRequireVerifiedBearerToken(t *testing.T) {
	registry := telemetry.NewRegistry()
	collector := telemetry.NewCollector(registry)
	verifier := &rejectingTokenVerifier{}
	handler := NewRouterWithEngineAndVerifier(
		registry,
		collector,
		nil,
		nil,
		nil,
		nil,
		&control.Controller{},
		nil,
		NewRoutingEngine(),
		verifier,
	)

	for _, path := range []string{"/api/workflows", "/api/checkpoint", "/api/recover"} {
		response := httptest.NewRecorder()
		request := httptest.NewRequest(http.MethodPost, path, nil)
		handler.ServeHTTP(response, request)
		if response.Code != http.StatusUnauthorized {
			t.Errorf("%s without token: status = %d, want %d", path, response.Code, http.StatusUnauthorized)
		}
	}
	if verifier.called {
		t.Fatal("verifier must not be called for requests without a bearer token")
	}
}

func TestGatewayControlRoutesEnforceWorkflowOwnership(t *testing.T) {
	registry := telemetry.NewRegistry()
	collector := telemetry.NewCollector(registry)
	events := api.NewTelemetryStore()
	controller := control.NewController(nil, collector, nil)
	handler := NewRouterWithEngineAndVerifier(
		registry,
		collector,
		nil,
		events,
		nil,
		nil,
		controller,
		nil,
		NewRoutingEngine(),
		userTokenVerifier{"token-a": "user-a", "token-b": "user-b"},
	)

	request := func(method, path, token, body string) *httptest.ResponseRecorder {
		response := httptest.NewRecorder()
		req := httptest.NewRequest(method, path, strings.NewReader(body))
		req.Header.Set("Authorization", "Bearer "+token)
		req.Header.Set("Content-Type", "application/json")
		handler.ServeHTTP(response, req)
		return response
	}

	created := request(http.MethodPost, "/api/workflows", "token-a", `{"id":"workflow-1","name":"owner A"}`)
	if created.Code != http.StatusCreated {
		t.Fatalf("owner A create: status = %d, want %d: %s", created.Code, http.StatusCreated, created.Body)
	}
	checkpoint := request(http.MethodPost, "/api/checkpoint", "token-a", `{"workflow_id":"workflow-1","step":1,"payload":"cHJpdmF0ZQ=="}`)
	if checkpoint.Code != http.StatusOK {
		t.Fatalf("owner A checkpoint: status = %d, want %d: %s", checkpoint.Code, http.StatusOK, checkpoint.Body)
	}

	foreignCreate := request(http.MethodPost, "/api/workflows", "token-b", `{"id":"workflow-1","name":"probe"}`)
	if foreignCreate.Code != http.StatusNotFound {
		t.Fatalf("owner B create probe: status = %d, want %d", foreignCreate.Code, http.StatusNotFound)
	}
	foreignCheckpoint := request(http.MethodPost, "/api/checkpoint", "token-b", `{"workflow_id":"workflow-1","step":2,"payload":"YXR0YWNrZXI="}`)
	if foreignCheckpoint.Code != http.StatusNotFound {
		t.Fatalf("owner B checkpoint: status = %d, want %d", foreignCheckpoint.Code, http.StatusNotFound)
	}
	foreignRecovery := request(http.MethodPost, "/api/recover", "token-b", `{"workflow_id":"workflow-1"}`)
	if foreignRecovery.Code != http.StatusNotFound {
		t.Fatalf("owner B recovery: status = %d, want %d", foreignRecovery.Code, http.StatusNotFound)
	}

	ownerRecovery := request(http.MethodPost, "/api/recover", "token-a", `{"workflow_id":"workflow-1"}`)
	if ownerRecovery.Code != http.StatusOK {
		t.Fatalf("owner A recovery: status = %d, want %d: %s", ownerRecovery.Code, http.StatusOK, ownerRecovery.Body)
	}
	var response map[string]string
	if err := json.Unmarshal(ownerRecovery.Body.Bytes(), &response); err != nil || response["status"] != "recovered" {
		t.Fatalf("owner A recovery response = %q, err = %v", ownerRecovery.Body.String(), err)
	}
	var checkpointLogged, recoveryLogged bool
	for _, event := range events.Snapshot() {
		checkpointLogged = checkpointLogged || event.Type == "checkpoint_recorded"
		recoveryLogged = recoveryLogged || event.Type == "recovery_completed"
	}
	if !checkpointLogged || !recoveryLogged {
		t.Fatalf("checkpoint/recovery events not recorded: %+v", events.Snapshot())
	}
}
