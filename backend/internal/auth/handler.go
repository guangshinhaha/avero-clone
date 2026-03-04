package auth

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"

	"github.com/guangshinhaha/avero-clone/internal/shared"
)

type Handler struct {
	svc *Service
}

func NewHandler(svc *Service) *Handler {
	return &Handler{svc: svc}
}

type loginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (h *Handler) Login(w http.ResponseWriter, r *http.Request) {
	var req loginRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		shared.Error(w, shared.NewAppError("BAD_REQUEST", "invalid request body", 400))
		return
	}

	user, err := h.svc.repo.GetUserByEmail(r.Context(), req.Email)
	if err != nil || !h.svc.VerifyPassword(req.Password, user.PasswordHash) {
		shared.Error(w, shared.NewAppError("INVALID_CREDENTIALS", "invalid email or password", 401))
		return
	}

	if !user.IsActive {
		shared.Error(w, shared.NewAppError("ACCOUNT_DISABLED", "your account has been disabled", 403))
		return
	}

	token, err := h.svc.GenerateToken(user.ID, user.Role)
	if err != nil {
		shared.Error(w, shared.ErrInternal)
		return
	}

	h.svc.repo.CreateSession(r.Context(), user.ID, token)
	h.svc.repo.UpdateLastLogin(r.Context(), user.ID)

	shared.JSON(w, 200, map[string]interface{}{
		"token": token,
		"user": map[string]interface{}{
			"id":    user.ID,
			"email": user.Email,
			"role":  user.Role,
		},
	})
}

func (h *Handler) Logout(w http.ResponseWriter, r *http.Request) {
	token := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
	h.svc.repo.DeleteSession(context.Background(), token)
	shared.JSON(w, 200, map[string]string{"message": "logged out"})
}
