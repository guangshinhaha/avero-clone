package middleware

import (
	"context"
	"net/http"
	"strings"

	"github.com/guangshinhaha/avero-clone/internal/auth"
	"github.com/guangshinhaha/avero-clone/internal/shared"
)

type contextKey string

const ClaimsKey contextKey = "claims"

type AuthMiddleware struct {
	svc *auth.Service
}

func NewAuthMiddleware(svc *auth.Service) *AuthMiddleware {
	return &AuthMiddleware{svc: svc}
}

func (m *AuthMiddleware) Authenticate(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		token := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
		if token == "" {
			shared.Error(w, shared.ErrUnauthorized)
			return
		}

		claims, err := m.svc.ValidateToken(token)
		if err != nil {
			shared.Error(w, shared.ErrUnauthorized)
			return
		}

		ctx := context.WithValue(r.Context(), ClaimsKey, claims)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

func GetClaims(r *http.Request) *auth.Claims {
	claims, _ := r.Context().Value(ClaimsKey).(*auth.Claims)
	return claims
}
