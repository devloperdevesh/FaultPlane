package api

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/devloperdevesh/FaultPlane/internal/control"
	"github.com/devloperdevesh/FaultPlane/internal/telemetry"
)

func TestLegacyControlRoutesFailClosedWithoutSupabaseConfiguration(t *testing.T) {
	t.Setenv("FAULTPLANE_SUPABASE_URL", "")
	t.Setenv("FAULTPLANE_SUPABASE_ANON_KEY", "")
	t.Setenv("NEXT_PUBLIC_SUPABASE_URL", "")
	t.Setenv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "")

	handler := NewRouter(&control.Controller{}, telemetry.NewRegistry())
	for _, path := range []string{"/checkpoint", "/recover"} {
		response := httptest.NewRecorder()
		request := httptest.NewRequest(http.MethodPost, path, nil)
		request.Header.Set("Authorization", "Bearer mock-token")
		handler.ServeHTTP(response, request)
		if response.Code != http.StatusServiceUnavailable {
			t.Errorf("%s without auth config: status = %d, want %d", path, response.Code, http.StatusServiceUnavailable)
		}
	}
}
