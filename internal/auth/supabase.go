package auth

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"strings"
	"time"
)

var (
	ErrInvalidToken = errors.New("invalid access token")
	ErrAuthService  = errors.New("authentication service unavailable")
	ErrAuthNotReady = errors.New("authentication is not configured")
)

type TokenVerifier interface {
	Verify(context.Context, string) (string, error)
	Configured() bool
}

type SupabaseTokenVerifier struct {
	userEndpoint string
	anonKey      string
	client       *http.Client
	configured   bool
}

func NewSupabaseTokenVerifier(projectURL, anonKey string) *SupabaseTokenVerifier {
	verifier := &SupabaseTokenVerifier{
		client: &http.Client{
			Timeout: 5 * time.Second,
			CheckRedirect: func(*http.Request, []*http.Request) error {
				return http.ErrUseLastResponse
			},
		},
	}
	projectURL = strings.TrimSpace(projectURL)
	anonKey = strings.TrimSpace(anonKey)
	if projectURL == "" || anonKey == "" {
		return verifier
	}

	parsed, err := url.Parse(projectURL)
	if err != nil || parsed.Host == "" || parsed.User != nil || parsed.RawQuery != "" || parsed.Fragment != "" || (parsed.Path != "" && parsed.Path != "/") {
		return verifier
	}
	if parsed.Scheme != "https" && (parsed.Scheme != "http" || !isLoopbackHost(parsed.Hostname())) {
		return verifier
	}

	verifier.userEndpoint = strings.TrimRight(parsed.String(), "/") + "/auth/v1/user"
	verifier.anonKey = anonKey
	verifier.configured = true
	return verifier
}

func isLoopbackHost(host string) bool {
	if strings.EqualFold(host, "localhost") {
		return true
	}
	ip := net.ParseIP(host)
	return ip != nil && ip.IsLoopback()
}

func (v *SupabaseTokenVerifier) Configured() bool {
	return v != nil && v.configured
}

func (v *SupabaseTokenVerifier) Verify(ctx context.Context, accessToken string) (string, error) {
	if v == nil || !v.configured {
		return "", ErrAuthNotReady
	}

	request, err := http.NewRequestWithContext(ctx, http.MethodGet, v.userEndpoint, nil)
	if err != nil {
		return "", fmt.Errorf("%w: create validation request", ErrAuthService)
	}
	request.Header.Set("apikey", v.anonKey)
	request.Header.Set("Authorization", "Bearer "+accessToken)
	request.Header.Set("Accept", "application/json")

	response, err := v.client.Do(request)
	if err != nil {
		return "", fmt.Errorf("%w: validate session", ErrAuthService)
	}
	body, readErr := io.ReadAll(io.LimitReader(response.Body, (1<<20)+1))
	closeErr := response.Body.Close()
	if readErr != nil || closeErr != nil {
		return "", fmt.Errorf("%w: read validation response", ErrAuthService)
	}
	if len(body) > 1<<20 {
		return "", ErrInvalidToken
	}

	if response.StatusCode == http.StatusUnauthorized || response.StatusCode == http.StatusForbidden {
		return "", ErrInvalidToken
	}
	if response.StatusCode != http.StatusOK {
		return "", ErrAuthService
	}

	var user struct {
		ID string `json:"id"`
	}
	if err := json.Unmarshal(body, &user); err != nil || user.ID == "" {
		return "", ErrInvalidToken
	}
	return user.ID, nil
}

type userIDContextKey struct{}

func UserIDFromContext(ctx context.Context) (string, bool) {
	userID, ok := ctx.Value(userIDContextKey{}).(string)
	return userID, ok && userID != ""
}

func RequireSupabaseUser(verifier TokenVerifier, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if verifier == nil || !verifier.Configured() {
			http.Error(w, "authentication is not configured", http.StatusServiceUnavailable)
			return
		}

		authorization := r.Header.Values("Authorization")
		if len(authorization) != 1 {
			writeUnauthorized(w)
			return
		}
		parts := strings.Fields(authorization[0])
		if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") || parts[1] == "" {
			writeUnauthorized(w)
			return
		}

		userID, err := verifier.Verify(r.Context(), parts[1])
		if err != nil {
			if errors.Is(err, ErrInvalidToken) {
				writeUnauthorized(w)
			} else {
				http.Error(w, "authentication service unavailable", http.StatusServiceUnavailable)
			}
			return
		}

		ctx := context.WithValue(r.Context(), userIDContextKey{}, userID)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

func writeUnauthorized(w http.ResponseWriter) {
	w.Header().Set("WWW-Authenticate", `Bearer realm="FaultPlane"`)
	http.Error(w, "authentication required", http.StatusUnauthorized)
}
