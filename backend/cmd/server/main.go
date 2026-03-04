package main

import (
	"fmt"
	"log"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/guangshinhaha/avero-clone/internal/auth"
	"github.com/guangshinhaha/avero-clone/internal/config"
	"github.com/guangshinhaha/avero-clone/internal/dashboard"
	"github.com/guangshinhaha/avero-clone/internal/db"
	appmw "github.com/guangshinhaha/avero-clone/internal/middleware"
	"github.com/guangshinhaha/avero-clone/internal/timetable"
	"github.com/guangshinhaha/avero-clone/internal/users"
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

	dashHandler := dashboard.NewHandler()
	usersHandler := users.NewHandler(users.NewRepository(pool))
	ttHandler := timetable.NewHandler(timetable.NewRepository(pool))

	r := chi.NewRouter()
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)
	r.Use(middleware.RequestID)

	r.Get("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte("ok"))
	})

	r.Post("/api/auth/login", authHandler.Login)
	r.With(authMw.Authenticate).Post("/api/auth/logout", authHandler.Logout)

	r.With(authMw.Authenticate).Get("/api/dashboard/summary", dashHandler.GetSummary)
	r.With(authMw.Authenticate).Get("/api/users/me", usersHandler.GetMe)
	r.With(authMw.Authenticate).Get("/api/timetable/me", ttHandler.GetMyTimetable)

	fmt.Printf("Server running on :%s\n", cfg.Port)
	http.ListenAndServe(":"+cfg.Port, r)
}
