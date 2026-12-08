package auth

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type verifierFunc func(context.Context, string) (string, error)

func (verify verifierFunc) Verify(ctx context.Context, token string) (string, error) {
	return verify(ctx, token)
}

func (verifierFunc) Configured() bool {
	return true
}

func TestNewSupabaseTokenVerifierRequiresValidConfiguration(t *testing.T) {
	for _, test := range []struct {
		name string
		url  string
		key  string
	}{
		{name: "missing url", key: "public-key"},
		{name: "missing key", url: "https://project.supabase.co"},
		{name: "insecure remote url", url: "http://project.supabase.co", key: "public-key"},
		{name: "url with path", url: "https://project.supabase.co/other", key: "public-key"},
	} {
		t.Run(test.name, func(t *testing.T) {
			verifier := NewSupabaseTokenVerifier(test.url, test.key)
			if _, err := verifier.Verify(context.Background(), "token"); !errors.Is(err, ErrAuthNotReady) {
				t.Fatalf("Verify() error = %v, want %v", err, ErrAuthNotReady)
			}
		})
	}
}

func TestNewSupabaseTokenVerifierAllowsLocalHTTP(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"id":"user-123"}`))
	}))
	defer server.Close()

	verifier := NewSupabaseTokenVerifier(server.URL, "public-key")
	userID, err := verifier.Verify(context.Background(), "access-token")
	if err != nil {
		t.Fatalf("Verify() error = %v", err)
	}
	if userID != "user-123" {
		t.Fatalf("Verify() userID = %q, want %q", userID, "user-123")
	}
}

func TestSupabaseTokenVerifierValidatesTokenWithSupabaseUserEndpoint(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/auth/v1/user" {
			t.Errorf("request path = %q, want /auth/v1/user", r.URL.Path)
		}
		if r.Header.Get("Authorization") != "Bearer access-token" {
			t.Errorf("authorization header = %q, want bearer token", r.Header.Get("Authorization"))
		}
		if r.Header.Get("apikey") != "public-key" {
			t.Errorf("apikey header = %q, want configured public key", r.Header.Get("apikey"))
		}
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"id":"user-123"}`))
	}))
	defer server.Close()

	verifier := NewSupabaseTokenVerifier(server.URL, "public-key")
	userID, err := verifier.Verify(context.Background(), "access-token")
	if err != nil {
		t.Fatalf("Verify() error = %v", err)
	}
	if userID != "user-123" {
		t.Fatalf("Verify() userID = %q, want %q", userID, "user-123")
	}
}

func TestSupabaseTokenVerifierRejectsInvalidToken(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		http.Error(w, "invalid", http.StatusUnauthorized)
	}))
	defer server.Close()

	verifier := NewSupabaseTokenVerifier(server.URL, "public-key")
	if _, err := verifier.Verify(context.Background(), "bad-token"); !errors.Is(err, ErrInvalidToken) {
		t.Fatalf("Verify() error = %v, want %v", err, ErrInvalidToken)
	}
}

func TestSupabaseTokenVerifierDoesNotForwardTokensAcrossRedirects(t *testing.T) {
	redirectTargetCalled := make(chan struct{}, 1)
	redirectTarget := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		redirectTargetCalled <- struct{}{}
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"id":"user-123"}`))
	}))
	defer redirectTarget.Close()

	redirector := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Location", redirectTarget.URL)
		w.WriteHeader(http.StatusFound)
	}))
	defer redirector.Close()

	verifier := NewSupabaseTokenVerifier(redirector.URL, "public-key")
	if _, err := verifier.Verify(context.Background(), "access-token"); !errors.Is(err, ErrAuthService) {
		t.Fatalf("Verify() error = %v, want %v", err, ErrAuthService)
	}
	select {
	case <-redirectTargetCalled:
		t.Fatal("verifier followed an auth endpoint redirect")
	default:
	}
}

func TestRequireSupabaseUserFailsClosedWhenNotConfigured(t *testing.T) {
	nextCalled := false
	handler := RequireSupabaseUser(NewSupabaseTokenVerifier("", ""), http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		nextCalled = true
	}))
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, httptest.NewRequest(http.MethodPost, "/api/checkpoint", nil))

	if response.Code != http.StatusServiceUnavailable {
		t.Fatalf("status = %d, want %d", response.Code, http.StatusServiceUnavailable)
	}
	if nextCalled {
		t.Fatal("next handler was called without an authenticator")
	}
}

func TestRequireSupabaseUserRejectsMissingAndInvalidBearerTokens(t *testing.T) {
	verifyCalled := false
	verifier := verifierFunc(func(context.Context, string) (string, error) {
		verifyCalled = true
		return "", ErrInvalidToken
	})
	handler := RequireSupabaseUser(verifier, http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		t.Fatal("next handler must not run for invalid token")
	}))

	for _, authorization := range []string{"", "Basic access-token", "Bearer", "Bearer one Bearer two"} {
		response := httptest.NewRecorder()
		request := httptest.NewRequest(http.MethodPost, "/api/checkpoint", nil)
		if authorization != "" {
			request.Header.Set("Authorization", authorization)
		}
		handler.ServeHTTP(response, request)
		if response.Code != http.StatusUnauthorized {
			t.Errorf("authorization %q: status = %d, want %d", authorization, response.Code, http.StatusUnauthorized)
		}
	}
	if verifyCalled {
		t.Fatal("verifier was called without a single bearer token")
	}

	response := httptest.NewRecorder()
	request := httptest.NewRequest(http.MethodPost, "/api/checkpoint", nil)
	request.Header.Set("Authorization", "Bearer invalid")
	handler.ServeHTTP(response, request)
	if response.Code != http.StatusUnauthorized {
		t.Fatalf("invalid token status = %d, want %d", response.Code, http.StatusUnauthorized)
	}
}

func TestRequireSupabaseUserAddsVerifiedUserToContext(t *testing.T) {
	verifier := verifierFunc(func(_ context.Context, token string) (string, error) {
		if token != "access-token" {
			t.Fatalf("token = %q, want %q", token, "access-token")
		}
		return "user-123", nil
	})
	handler := RequireSupabaseUser(verifier, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		userID, ok := UserIDFromContext(r.Context())
		if !ok || userID != "user-123" {
			t.Fatalf("UserIDFromContext() = (%q, %t), want (user-123, true)", userID, ok)
		}
		w.WriteHeader(http.StatusNoContent)
	}))
	request := httptest.NewRequest(http.MethodPost, "/api/checkpoint", nil)
	request.Header.Set("Authorization", "Bearer access-token")
	response := httptest.NewRecorder()

	handler.ServeHTTP(response, request)
	if response.Code != http.StatusNoContent {
		t.Fatalf("status = %d, want %d", response.Code, http.StatusNoContent)
	}
}

func TestRequireSupabaseUserReturnsUnavailableForAuthServiceErrors(t *testing.T) {
	handler := RequireSupabaseUser(verifierFunc(func(context.Context, string) (string, error) {
		return "", ErrAuthService
	}), http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		t.Fatal("next handler must not run when auth service is unavailable")
	}))
	request := httptest.NewRequest(http.MethodPost, "/api/checkpoint", nil)
	request.Header.Set("Authorization", "Bearer access-token")
	response := httptest.NewRecorder()

	handler.ServeHTTP(response, request)
	if response.Code != http.StatusServiceUnavailable {
		t.Fatalf("status = %d, want %d", response.Code, http.StatusServiceUnavailable)
	}
	if strings.Contains(response.Body.String(), "access-token") {
		t.Fatal("response must not contain the access token")
	}
}
