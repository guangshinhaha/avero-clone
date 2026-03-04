package timetable

import (
	"net/http"

	"github.com/guangshinhaha/avero-clone/internal/middleware"
	"github.com/guangshinhaha/avero-clone/internal/shared"
)

type Handler struct{ repo *Repository }

func NewHandler(repo *Repository) *Handler { return &Handler{repo: repo} }

func (h *Handler) GetMyTimetable(w http.ResponseWriter, r *http.Request) {
	claims := middleware.GetClaims(r)
	slots, err := h.repo.GetMyTimetable(r.Context(), claims.UserID, 1)
	if err != nil {
		shared.Error(w, shared.ErrInternal)
		return
	}
	if slots == nil {
		slots = []Slot{}
	}
	shared.JSON(w, 200, slots)
}
