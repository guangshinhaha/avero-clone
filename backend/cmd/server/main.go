package main

import (
	"fmt"
	"log"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/guangshinhaha/avero-clone/internal/auth"
	"github.com/guangshinhaha/avero-clone/internal/config"
	"github.com/guangshinhaha/avero-clone/internal/db"
	appmw "github.com/guangshinhaha/avero-clone/internal/middleware"
)

func main() {
	cfg := config.Load()

	pool, err := db.Connect(cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("db connect failed: %v", err)
	}
	defer pool.Close()

	if err := db.RunMigrations(cfg.DatabaseURL); err != nil {
		log.Fatalf("migration failed: %v", err)
	}

	authSvc := auth.NewService(pool, cfg.JWTSecret)
	authHandler := auth.NewHandler(authSvc)
	authMw := appmw.NewAuthMiddleware(authSvc)

	r := chi.NewRouter()
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)
	r.Use(middleware.RequestID)

	r.Get("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte("ok"))
	})

	r.Post("/api/auth/login", authHandler.Login)
	r.With(authMw.Authenticate).Post("/api/auth/logout", authHandler.Logout)

	fmt.Printf("Server running on :%s\n", cfg.Port)
	http.ListenAndServe(":"+cfg.Port, r)
}
