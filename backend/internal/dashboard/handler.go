package dashboard

import (
	"net/http"

	"github.com/guangshinhaha/avero-clone/internal/shared"
)

type Handler struct{}

func NewHandler() *Handler { return &Handler{} }

func (h *Handler) GetSummary(w http.ResponseWriter, r *http.Request) {
	shared.JSON(w, 200, map[string]interface{}{
		"pending_tasks":        0,
		"unread_notifications": 0,
		"today_classes":        3,
	})
}
