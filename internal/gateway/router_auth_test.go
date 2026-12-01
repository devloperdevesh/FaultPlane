package gateway

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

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
	controller := control.NewController(nil, collector, nil)
	handler := NewRouterWithEngineAndVerifier(
		registry,
		collector,
		nil,
		nil,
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
}
