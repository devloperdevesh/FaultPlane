package api

import (
	"net/http"

	"github.com/devloperdevesh/FaultPlane/internal/auth"
)

func authenticatedUserID(w http.ResponseWriter, r *http.Request) (string, bool) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		http.Error(w, "authentication required", http.StatusUnauthorized)
		return "", false
	}
	return userID, true
}
