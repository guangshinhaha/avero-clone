package shared_test

import (
	"encoding/json"
	"net/http/httptest"
	"testing"

	"github.com/guangshinhaha/avero-clone/internal/shared"
)

func TestSuccessResponse(t *testing.T) {
	w := httptest.NewRecorder()
	shared.JSON(w, 200, map[string]string{"key": "value"})

	var result map[string]interface{}
	json.NewDecoder(w.Body).Decode(&result)

	if result["success"] != true {
		t.Error("expected success=true")
	}
	if result["data"] == nil {
		t.Error("expected data field")
	}
}

func TestErrorResponse(t *testing.T) {
	w := httptest.NewRecorder()
	shared.Error(w, shared.NewAppError("NOT_FOUND", "resource not found", 404))

	if w.Code != 404 {
		t.Errorf("expected 404, got %d", w.Code)
	}
}
