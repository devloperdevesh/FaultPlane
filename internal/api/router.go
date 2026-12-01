package api

import (
	"net/http"

	"github.com/devloperdevesh/FaultPlane/internal/auth"
	"github.com/devloperdevesh/FaultPlane/internal/config"
	"github.com/devloperdevesh/FaultPlane/internal/control"
	"github.com/devloperdevesh/FaultPlane/internal/telemetry"
)

func NewRouter(
	controller *control.Controller,
	registry *telemetry.Registry,
) http.Handler {
	mux := http.NewServeMux()
	cfg := config.Load()
	verifier := auth.NewSupabaseTokenVerifier(cfg.SupabaseURL, cfg.SupabaseAnonKey)

	mux.HandleFunc(
		"/health",
		HealthHandler,
	)

	mux.Handle(
		"/checkpoint",
		auth.RequireSupabaseUser(verifier, CheckpointHandler(controller)),
	)

	mux.Handle(
		"/recover",
		auth.RequireSupabaseUser(verifier, http.HandlerFunc(RecoverHandler(controller))),
	)

	mux.Handle(
		"/metrics",
		MetricsHandler(registry),
	)

	return LoggingMiddleware(mux)
}
