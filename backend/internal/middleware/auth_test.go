package middleware_test

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/guangshinhaha/avero-clone/internal/auth"
	"github.com/guangshinhaha/avero-clone/internal/middleware"
)

func TestAuthMiddlewareRejectsNoToken(t *testing.T) {
	svc := auth.NewService(nil, "test-secret-32-chars-minimum!!")
	mw := middleware.NewAuthMiddleware(svc)

	handler := mw.Authenticate(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(200)
	}))

	req := httptest.NewRequest("GET", "/", nil)
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, req)

	if w.Code != 401 {
		t.Errorf("expected 401, got %d", w.Code)
	}
}

func TestAuthMiddlewareAcceptsValidToken(t *testing.T) {
	svc := auth.NewService(nil, "test-secret-32-chars-minimum!!")
	mw := middleware.NewAuthMiddleware(svc)

	token, _ := svc.GenerateToken(1, "teacher")
	handler := mw.Authenticate(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(200)
	}))

	req := httptest.NewRequest("GET", "/", nil)
	req.Header.Set("Authorization", "Bearer "+token)
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, req)

	if w.Code != 200 {
		t.Errorf("expected 200, got %d", w.Code)
	}
}
