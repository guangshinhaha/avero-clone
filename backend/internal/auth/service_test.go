package auth_test

import (
	"testing"

	"github.com/guangshinhaha/avero-clone/internal/auth"
)

func TestHashAndVerifyPassword(t *testing.T) {
	svc := auth.NewService(nil, "test-secret")

	hash, err := svc.HashPassword("mysecret123")
	if err != nil {
		t.Fatalf("hash failed: %v", err)
	}

	if !svc.VerifyPassword("mysecret123", hash) {
		t.Error("expected password to verify correctly")
	}

	if svc.VerifyPassword("wrongpassword", hash) {
		t.Error("expected wrong password to fail")
	}
}

func TestGenerateAndValidateToken(t *testing.T) {
	svc := auth.NewService(nil, "test-secret-32-chars-minimum!!")

	token, err := svc.GenerateToken(42, "teacher")
	if err != nil {
		t.Fatalf("token generation failed: %v", err)
	}

	claims, err := svc.ValidateToken(token)
	if err != nil {
		t.Fatalf("token validation failed: %v", err)
	}

	if claims.UserID != 42 {
		t.Errorf("expected userID 42, got %d", claims.UserID)
	}
}
