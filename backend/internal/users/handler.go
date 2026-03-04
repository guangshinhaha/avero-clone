package users

import (
	"net/http"

	"github.com/guangshinhaha/avero-clone/internal/middleware"
	"github.com/guangshinhaha/avero-clone/internal/shared"
)

type Handler struct{ repo *Repository }

func NewHandler(repo *Repository) *Handler { return &Handler{repo: repo} }

func (h *Handler) GetMe(w http.ResponseWriter, r *http.Request) {
	claims := middleware.GetClaims(r)
	profile, err := h.repo.GetProfile(r.Context(), claims.UserID)
	if err != nil {
		shared.Error(w, shared.ErrNotFound)
		return
	}
	shared.JSON(w, 200, profile)
}
