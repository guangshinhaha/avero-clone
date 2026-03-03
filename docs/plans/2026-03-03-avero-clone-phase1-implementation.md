# Avero Clone — Phase 1 Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build the application shell — working auth, RBAC, school structure seed, dashboard, profile, and timetable viewer — so the app feels real and every subsequent module has a solid foundation to build on.

**Architecture:** Go monolith (Chi router) + Vite/React frontend. Every Go module follows handler → service → repository. Postgres with Row-Level Security for RBAC. Redis for sessions.

**Tech Stack:** Go 1.22+, Chi, pgx/v5, golang-migrate, golang-jwt, bcrypt, pquerna/otp, go-redis, asynq | React 19, Vite 7, TypeScript, TanStack Router (file-based), TanStack Query, TanStack Table, shadcn/ui (base-maia style), Tailwind v4, @base-ui/react, @fontsource-variable/inter, @radix-ui/colors, lucide-react, sonner, react-hook-form, zod

**Design language:** Follows `moe-teacher-workspace-v0` — Inter Variable font, twblue (#0064ff) primary on Radix slate palette, collapsible shadcn sidebar with grouped sections, breadcrumb header with avatar dropdown, white cards on slate-1 background. Refined utilitarian aesthetic: clean, institutional, high information density.

---

## Task 1: Project Scaffolding

**Files:**
- Create: `backend/go.mod`
- Create: `backend/cmd/server/main.go`
- Create: `backend/internal/config/config.go`
- Create: `frontend/package.json`
- Create: `frontend/vite.config.ts`
- Create: `docker-compose.yml`
- Create: `.env.example`

**Step 1: Initialise Go module**

```bash
cd backend
go mod init github.com/yourusername/avero-clone
go get github.com/go-chi/chi/v5
go get github.com/jackc/pgx/v5
go get github.com/jackc/pgx/v5/stdlib
go get github.com/golang-migrate/migrate/v4
go get github.com/golang-migrate/migrate/v4/database/postgres
go get github.com/golang-migrate/migrate/v4/source/file
go get github.com/golang-jwt/jwt/v5
go get golang.org/x/crypto
go get github.com/redis/go-redis/v9
go get github.com/pquerna/otp
go get github.com/hibiken/asynq
go get github.com/joho/godotenv
```

**Step 2: Write `backend/internal/config/config.go`**

```go
package config

import (
    "os"
    "github.com/joho/godotenv"
)

type Config struct {
    DatabaseURL string
    RedisURL    string
    JWTSecret   string
    Port        string
}

func Load() *Config {
    godotenv.Load()
    return &Config{
        DatabaseURL: mustGet("DATABASE_URL"),
        RedisURL:    mustGet("REDIS_URL"),
        JWTSecret:   mustGet("JWT_SECRET"),
        Port:        getOrDefault("PORT", "8080"),
    }
}

func mustGet(key string) string {
    v := os.Getenv(key)
    if v == "" {
        panic("missing required env var: " + key)
    }
    return v
}

func getOrDefault(key, def string) string {
    if v := os.Getenv(key); v != "" {
        return v
    }
    return def
}
```

**Step 3: Write `backend/cmd/server/main.go`**

```go
package main

import (
    "fmt"
    "net/http"
    "github.com/go-chi/chi/v5"
    "github.com/go-chi/chi/v5/middleware"
    "github.com/yourusername/avero-clone/internal/config"
)

func main() {
    cfg := config.Load()
    r := chi.NewRouter()
    r.Use(middleware.Logger)
    r.Use(middleware.Recoverer)
    r.Use(middleware.RequestID)

    r.Get("/health", func(w http.ResponseWriter, r *http.Request) {
        w.Write([]byte("ok"))
    })

    fmt.Printf("Server running on :%s\n", cfg.Port)
    http.ListenAndServe(":"+cfg.Port, r)
}
```

**Step 4: Write `docker-compose.yml`**

```yaml
version: '3.8'
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: avero
      POSTGRES_USER: avero
      POSTGRES_PASSWORD: avero
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"

volumes:
  pgdata:
```

**Step 5: Write `.env.example`**

```
DATABASE_URL=postgres://avero:avero@localhost:5432/avero?sslmode=disable
REDIS_URL=redis://localhost:6379
JWT_SECRET=change-me-in-production-use-32-chars-min
PORT=8080
```

**Step 6: Initialise Vite frontend**

```bash
cd frontend
npm create vite@latest . -- --template react-ts
npm install

# TanStack ecosystem
npm install @tanstack/react-router @tanstack/react-router-devtools
npm install @tanstack/react-query @tanstack/react-query-devtools
npm install @tanstack/react-table
npm install @tanstack/router-plugin

# UI & design
npm install @base-ui/react
npm install @radix-ui/colors
npm install @fontsource-variable/inter
npm install lucide-react
npm install class-variance-authority clsx tailwind-merge
npm install sonner
npm install tw-animate-css

# Tailwind v4
npm install tailwindcss @tailwindcss/vite
npm install -D vite-tsconfig-paths

# Forms & validation
npm install react-hook-form zod @hookform/resolvers

# Utilities
npm install date-fns recharts

# shadcn (base-maia style — matches reference repo)
npx shadcn@latest init
# When prompted: style=base-maia, baseColor=gray, cssVariables=yes
# Then add core components:
npx shadcn@latest add sidebar button input avatar dropdown-menu breadcrumb
```

**Step 7: Verify server starts**

```bash
cd backend && docker-compose up -d && go run cmd/server/main.go
```

Expected: `Server running on :8080` and `curl localhost:8080/health` returns `ok`

**Step 8: Commit**

```bash
git init
git add .
git commit -m "feat: project scaffolding — Go backend + Vite frontend + docker-compose"
```

---

## Task 2: Database Migrations — Foundation Tables

**Files:**
- Create: `backend/internal/db/migrations/001_foundation.up.sql`
- Create: `backend/internal/db/migrations/001_foundation.down.sql`
- Create: `backend/internal/db/db.go`
- Create: `backend/internal/db/migrate.go`

**Step 1: Write migration `001_foundation.up.sql`**

```sql
-- Foundation
CREATE TABLE academic_years (
    id SERIAL PRIMARY KEY,
    year INT NOT NULL UNIQUE,
    is_current BOOL NOT NULL DEFAULT false
);

CREATE TABLE terms (
    id SERIAL PRIMARY KEY,
    year_id INT NOT NULL REFERENCES academic_years(id),
    name VARCHAR(10) NOT NULL,    -- 'S1', 'S2'
    start_date DATE NOT NULL,
    end_date DATE NOT NULL
);

-- Identity
CREATE TYPE user_role AS ENUM ('admin', 'teacher', 'hod', 'student', 'parent');

CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role user_role NOT NULL,
    is_active BOOL NOT NULL DEFAULT true,
    last_login TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE staff_profiles (
    user_id INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    nric_masked VARCHAR(20),
    emp_id VARCHAR(50) UNIQUE,
    dept_id INT,  -- FK added after departments table
    designation VARCHAR(100)
);

CREATE TABLE student_profiles (
    user_id INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    nric_masked VARCHAR(20),
    dob DATE,
    admission_date DATE
);

CREATE TABLE parent_profiles (
    user_id INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE parent_students (
    parent_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    student_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (parent_id, student_id)
);

CREATE TABLE sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(500) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE totp_secrets (
    user_id INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    secret VARCHAR(255) NOT NULL,
    enabled BOOL NOT NULL DEFAULT false
);

-- School structure
CREATE TABLE departments (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    hod_id INT REFERENCES users(id)
);

ALTER TABLE staff_profiles ADD CONSTRAINT fk_dept FOREIGN KEY (dept_id) REFERENCES departments(id);

CREATE TYPE class_type AS ENUM ('CG', 'SG', 'OG');

CREATE TABLE classes (
    id SERIAL PRIMARY KEY,
    year_id INT NOT NULL REFERENCES academic_years(id),
    name VARCHAR(50) NOT NULL,
    level VARCHAR(20) NOT NULL,   -- 'JC1', 'JC2'
    type class_type NOT NULL
);

CREATE TYPE class_member_role AS ENUM ('form_teacher', 'subject_teacher', 'student');

CREATE TABLE class_members (
    class_id INT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role class_member_role NOT NULL,
    PRIMARY KEY (class_id, user_id)
);

CREATE TABLE subjects (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    dept_id INT REFERENCES departments(id),
    level VARCHAR(20)
);

CREATE TABLE timetable_slots (
    id SERIAL PRIMARY KEY,
    class_id INT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    subject_id INT NOT NULL REFERENCES subjects(id),
    teacher_id INT NOT NULL REFERENCES users(id),
    term_id INT NOT NULL REFERENCES terms(id),
    day_of_week SMALLINT NOT NULL,  -- 1=Mon, 5=Fri
    period SMALLINT NOT NULL
);

-- RBAC
CREATE TABLE roles (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE permissions (
    id SERIAL PRIMARY KEY,
    role_id INT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    module VARCHAR(50) NOT NULL,
    action VARCHAR(50) NOT NULL,
    UNIQUE (role_id, module, action)
);

-- Shared infrastructure
CREATE TABLE attachments (
    id SERIAL PRIMARY KEY,
    ref_type VARCHAR(50) NOT NULL,
    ref_id INT NOT NULL,
    filename VARCHAR(255) NOT NULL,
    storage_key VARCHAR(500) NOT NULL,
    mime_type VARCHAR(100),
    uploaded_by INT REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE audit_log (
    id BIGSERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    ref_type VARCHAR(50),
    ref_id INT,
    old_json JSONB,
    new_json JSONB,
    ip_address INET,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed default roles and permissions
INSERT INTO roles (name) VALUES ('admin'), ('teacher'), ('hod'), ('student'), ('parent');
INSERT INTO academic_years (year, is_current) VALUES (2026, true);
INSERT INTO terms (year_id, name, start_date, end_date) VALUES
    (1, 'S1', '2026-01-06', '2026-05-31'),
    (1, 'S2', '2026-06-22', '2026-11-20');
```

**Step 2: Write `001_foundation.down.sql`**

```sql
DROP TABLE IF EXISTS audit_log, attachments, permissions, roles,
    timetable_slots, subjects, class_members, classes,
    departments, totp_secrets, sessions,
    parent_students, parent_profiles, student_profiles, staff_profiles,
    users, terms, academic_years CASCADE;
DROP TYPE IF EXISTS class_member_role, class_type, user_role;
```

**Step 3: Write `backend/internal/db/db.go`**

```go
package db

import (
    "context"
    "github.com/jackc/pgx/v5/pgxpool"
)

func Connect(databaseURL string) (*pgxpool.Pool, error) {
    return pgxpool.New(context.Background(), databaseURL)
}
```

**Step 4: Write `backend/internal/db/migrate.go`**

```go
package db

import (
    "github.com/golang-migrate/migrate/v4"
    _ "github.com/golang-migrate/migrate/v4/database/postgres"
    _ "github.com/golang-migrate/migrate/v4/source/file"
)

func RunMigrations(databaseURL string) error {
    m, err := migrate.New("file://internal/db/migrations", databaseURL)
    if err != nil {
        return err
    }
    if err := m.Up(); err != nil && err != migrate.ErrNoChange {
        return err
    }
    return nil
}
```

**Step 5: Run migrations**

```bash
cd backend
go run cmd/server/main.go  # will call RunMigrations on startup — add to main.go
```

Add to `main.go` before router setup:
```go
if err := db.RunMigrations(cfg.DatabaseURL); err != nil {
    log.Fatalf("migration failed: %v", err)
}
```

Expected: migrations run without error, tables visible in `psql avero`

**Step 6: Commit**

```bash
git add backend/internal/db/ backend/cmd/server/main.go
git commit -m "feat: database migrations — foundation tables, RBAC, school structure"
```

---

## Task 3: Shared API Response Pattern

**Files:**
- Create: `backend/internal/shared/response.go`
- Create: `backend/internal/shared/errors.go`
- Create: `backend/internal/shared/pagination.go`
- Test: `backend/internal/shared/response_test.go`

**Step 1: Write failing test `response_test.go`**

```go
package shared_test

import (
    "encoding/json"
    "net/http/httptest"
    "testing"
    "github.com/yourusername/avero-clone/internal/shared"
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
```

**Step 2: Run to verify it fails**

```bash
cd backend && go test ./internal/shared/... -v
```

Expected: FAIL — package not found

**Step 3: Write `response.go`**

```go
package shared

import (
    "encoding/json"
    "net/http"
)

type Response struct {
    Success bool        `json:"success"`
    Data    interface{} `json:"data,omitempty"`
    Error   *APIError   `json:"error,omitempty"`
    Meta    *Meta       `json:"meta,omitempty"`
}

type Meta struct {
    Page  int `json:"page"`
    Limit int `json:"limit"`
    Total int `json:"total"`
}

func JSON(w http.ResponseWriter, status int, data interface{}) {
    w.Header().Set("Content-Type", "application/json")
    w.WriteHeader(status)
    json.NewEncoder(w).Encode(Response{Success: true, Data: data})
}

func Error(w http.ResponseWriter, err *AppError) {
    w.Header().Set("Content-Type", "application/json")
    w.WriteHeader(err.Status)
    json.NewEncoder(w).Encode(Response{
        Success: false,
        Error:   &APIError{Code: err.Code, Message: err.Message},
    })
}
```

**Step 4: Write `errors.go`**

```go
package shared

type AppError struct {
    Code    string
    Message string
    Status  int
}

type APIError struct {
    Code    string `json:"code"`
    Message string `json:"message"`
}

func NewAppError(code, message string, status int) *AppError {
    return &AppError{Code: code, Message: message, Status: status}
}

var (
    ErrUnauthorized = NewAppError("UNAUTHORIZED", "authentication required", 401)
    ErrForbidden    = NewAppError("FORBIDDEN", "insufficient permissions", 403)
    ErrNotFound     = NewAppError("NOT_FOUND", "resource not found", 404)
    ErrInternal     = NewAppError("INTERNAL_ERROR", "an unexpected error occurred", 500)
)
```

**Step 5: Write `pagination.go`**

```go
package shared

import (
    "net/http"
    "strconv"
)

type Pagination struct {
    Page  int
    Limit int
    Offset int
}

func ParsePagination(r *http.Request) Pagination {
    page, _ := strconv.Atoi(r.URL.Query().Get("page"))
    limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
    if page < 1 { page = 1 }
    if limit < 1 || limit > 100 { limit = 20 }
    return Pagination{Page: page, Limit: limit, Offset: (page - 1) * limit}
}
```

**Step 6: Run tests to verify pass**

```bash
cd backend && go test ./internal/shared/... -v
```

Expected: PASS

**Step 7: Commit**

```bash
git add backend/internal/shared/
git commit -m "feat: shared API response envelope, error types, pagination"
```

---

## Task 4: Auth — Backend

**Files:**
- Create: `backend/internal/auth/repository.go`
- Create: `backend/internal/auth/service.go`
- Create: `backend/internal/auth/handler.go`
- Test: `backend/internal/auth/service_test.go`

**Step 1: Write failing test `service_test.go`**

```go
package auth_test

import (
    "testing"
    "github.com/yourusername/avero-clone/internal/auth"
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
```

**Step 2: Run to verify it fails**

```bash
cd backend && go test ./internal/auth/... -v
```

Expected: FAIL — package not found

**Step 3: Write `repository.go`**

```go
package auth

import (
    "context"
    "github.com/jackc/pgx/v5/pgxpool"
)

type User struct {
    ID           int
    Email        string
    PasswordHash string
    Role         string
    IsActive     bool
}

type Repository struct {
    db *pgxpool.Pool
}

func NewRepository(db *pgxpool.Pool) *Repository {
    return &Repository{db: db}
}

func (r *Repository) GetUserByEmail(ctx context.Context, email string) (*User, error) {
    u := &User{}
    err := r.db.QueryRow(ctx,
        `SELECT id, email, password_hash, role, is_active FROM users WHERE email = $1`,
        email,
    ).Scan(&u.ID, &u.Email, &u.PasswordHash, &u.Role, &u.IsActive)
    if err != nil {
        return nil, err
    }
    return u, nil
}

func (r *Repository) CreateSession(ctx context.Context, userID int, token string) error {
    _, err := r.db.Exec(ctx,
        `INSERT INTO sessions (user_id, token, expires_at)
         VALUES ($1, $2, NOW() + INTERVAL '7 days')`,
        userID, token,
    )
    return err
}

func (r *Repository) DeleteSession(ctx context.Context, token string) error {
    _, err := r.db.Exec(ctx, `DELETE FROM sessions WHERE token = $1`, token)
    return err
}

func (r *Repository) UpdateLastLogin(ctx context.Context, userID int) error {
    _, err := r.db.Exec(ctx, `UPDATE users SET last_login = NOW() WHERE id = $1`, userID)
    return err
}
```

**Step 4: Write `service.go`**

```go
package auth

import (
    "time"
    "github.com/golang-jwt/jwt/v5"
    "golang.org/x/crypto/bcrypt"
    "github.com/jackc/pgx/v5/pgxpool"
)

type Claims struct {
    UserID int    `json:"user_id"`
    Role   string `json:"role"`
    jwt.RegisteredClaims
}

type Service struct {
    repo      *Repository
    jwtSecret []byte
}

func NewService(db *pgxpool.Pool, jwtSecret string) *Service {
    var repo *Repository
    if db != nil {
        repo = NewRepository(db)
    }
    return &Service{repo: repo, jwtSecret: []byte(jwtSecret)}
}

func (s *Service) HashPassword(password string) (string, error) {
    hash, err := bcrypt.GenerateFromPassword([]byte(password), 12)
    return string(hash), err
}

func (s *Service) VerifyPassword(password, hash string) bool {
    return bcrypt.CompareHashAndPassword([]byte(hash), []byte(password)) == nil
}

func (s *Service) GenerateToken(userID int, role string) (string, error) {
    claims := Claims{
        UserID: userID,
        Role:   role,
        RegisteredClaims: jwt.RegisteredClaims{
            ExpiresAt: jwt.NewNumericDate(time.Now().Add(15 * time.Minute)),
            IssuedAt:  jwt.NewNumericDate(time.Now()),
        },
    }
    token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
    return token.SignedString(s.jwtSecret)
}

func (s *Service) ValidateToken(tokenStr string) (*Claims, error) {
    token, err := jwt.ParseWithClaims(tokenStr, &Claims{}, func(t *jwt.Token) (interface{}, error) {
        return s.jwtSecret, nil
    })
    if err != nil || !token.Valid {
        return nil, err
    }
    return token.Claims.(*Claims), nil
}
```

**Step 5: Write `handler.go`**

```go
package auth

import (
    "context"
    "encoding/json"
    "net/http"
    "strings"
    "github.com/yourusername/avero-clone/internal/shared"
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

func RegisterRoutes(r interface{ Post(string, http.HandlerFunc); With(...func(http.Handler) http.Handler) interface{ Post(string, http.HandlerFunc) } }, h *Handler) {
    // Called from main.go: r.Post("/auth/login", h.Login)
}
```

**Step 6: Run tests to verify pass**

```bash
cd backend && go test ./internal/auth/... -v
```

Expected: PASS

**Step 7: Wire routes in `main.go`**

```go
// In main.go, after db connection:
authSvc := auth.NewService(pool, cfg.JWTSecret)
authHandler := auth.NewHandler(authSvc)
r.Post("/api/auth/login", authHandler.Login)
r.Post("/api/auth/logout", authHandler.Logout)
```

**Step 8: Commit**

```bash
git add backend/internal/auth/
git commit -m "feat: auth — JWT login/logout, bcrypt password hashing, session management"
```

---

## Task 5: RBAC Middleware

**Files:**
- Create: `backend/internal/middleware/auth.go`
- Create: `backend/internal/middleware/rbac.go`
- Test: `backend/internal/middleware/auth_test.go`

**Step 1: Write failing test**

```go
package middleware_test

import (
    "net/http"
    "net/http/httptest"
    "testing"
    "github.com/yourusername/avero-clone/internal/auth"
    "github.com/yourusername/avero-clone/internal/middleware"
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
```

**Step 2: Run to verify it fails**

```bash
cd backend && go test ./internal/middleware/... -v
```

Expected: FAIL

**Step 3: Write `auth.go`**

```go
package middleware

import (
    "context"
    "net/http"
    "strings"
    "github.com/yourusername/avero-clone/internal/auth"
    "github.com/yourusername/avero-clone/internal/shared"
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
```

**Step 4: Write `rbac.go`**

```go
package middleware

import (
    "net/http"
    "github.com/yourusername/avero-clone/internal/shared"
)

// RequireRole returns middleware that checks the user's role.
func RequireRole(roles ...string) func(http.Handler) http.Handler {
    allowed := make(map[string]bool)
    for _, r := range roles {
        allowed[r] = true
    }
    return func(next http.Handler) http.Handler {
        return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
            claims := GetClaims(r)
            if claims == nil || !allowed[claims.Role] {
                shared.Error(w, shared.ErrForbidden)
                return
            }
            next.ServeHTTP(w, r)
        })
    }
}
```

**Step 5: Run tests to verify pass**

```bash
cd backend && go test ./internal/middleware/... -v
```

Expected: PASS

**Step 6: Commit**

```bash
git add backend/internal/middleware/
git commit -m "feat: auth middleware + role-based access control"
```

---

## Task 6: Seed Data Script

**Files:**
- Create: `backend/cmd/seed/main.go`

**Step 1: Write seed script**

```go
package main

import (
    "context"
    "fmt"
    "log"
    "golang.org/x/crypto/bcrypt"
    "github.com/yourusername/avero-clone/internal/config"
    "github.com/yourusername/avero-clone/internal/db"
)

func main() {
    cfg := config.Load()
    pool, err := db.Connect(cfg.DatabaseURL)
    if err != nil {
        log.Fatalf("connect failed: %v", err)
    }
    defer pool.Close()

    ctx := context.Background()
    hash, _ := bcrypt.GenerateFromPassword([]byte("password123"), 12)

    // Admin
    var adminID int
    pool.QueryRow(ctx,
        `INSERT INTO users (email, password_hash, role) VALUES ($1,$2,'admin') RETURNING id`,
        "admin@school.edu.sg", string(hash),
    ).Scan(&adminID)
    pool.Exec(ctx, `INSERT INTO departments (name) VALUES ('Administration')`)
    pool.Exec(ctx, `INSERT INTO staff_profiles (user_id, emp_id, designation) VALUES ($1,'EMP001','System Administrator')`, adminID)

    // HOD
    var hodID int
    pool.QueryRow(ctx,
        `INSERT INTO users (email, password_hash, role) VALUES ($1,$2,'hod') RETURNING id`,
        "hod.english@school.edu.sg", string(hash),
    ).Scan(&hodID)

    // Insert department with HOD
    var deptID int
    pool.QueryRow(ctx,
        `INSERT INTO departments (name, hod_id) VALUES ('English',  $1) RETURNING id`, hodID,
    ).Scan(&deptID)
    pool.Exec(ctx, `INSERT INTO staff_profiles (user_id, emp_id, dept_id, designation) VALUES ($1,'EMP002',$2,'Head of Department')`, hodID, deptID)

    // Teacher
    var teacherID int
    pool.QueryRow(ctx,
        `INSERT INTO users (email, password_hash, role) VALUES ($1,$2,'teacher') RETURNING id`,
        "teacher@school.edu.sg", string(hash),
    ).Scan(&teacherID)
    pool.Exec(ctx, `INSERT INTO staff_profiles (user_id, emp_id, dept_id, designation) VALUES ($1,'EMP003',$2,'Teacher')`, teacherID, deptID)

    // Students
    for i := 1; i <= 5; i++ {
        var studentID int
        pool.QueryRow(ctx,
            `INSERT INTO users (email, password_hash, role) VALUES ($1,$2,'student') RETURNING id`,
            fmt.Sprintf("student%d@school.edu.sg", i), string(hash),
        ).Scan(&studentID)
        pool.Exec(ctx, `INSERT INTO student_profiles (user_id) VALUES ($1)`, studentID)
    }

    // Class
    var classID int
    pool.QueryRow(ctx,
        `INSERT INTO classes (year_id, name, level, type) VALUES (1,'24S01A','JC1','CG') RETURNING id`,
    ).Scan(&classID)

    fmt.Println("Seed complete. Login with admin@school.edu.sg / password123")
}
```

**Step 2: Run seed**

```bash
cd backend && go run cmd/seed/main.go
```

Expected: "Seed complete. Login with admin@school.edu.sg / password123"

**Step 3: Commit**

```bash
git add backend/cmd/seed/
git commit -m "feat: seed script — admin, HOD, teacher, students, class"
```

---

## Task 7: Frontend — Auth Shell + Design Tokens

**Files:**
- Create: `frontend/vite.config.ts`
- Create: `frontend/src/styles.css`
- Create: `frontend/src/lib/api.ts`
- Create: `frontend/src/lib/auth.tsx`
- Create: `frontend/src/hooks/use-breadcrumbs.tsx`
- Create: `frontend/src/routes/__root.tsx`
- Create: `frontend/src/routes/_guest.tsx`
- Create: `frontend/src/routes/_guest.login.tsx`
- Create: `frontend/src/main.tsx`

**Step 1: Write `vite.config.ts`**

```ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { TanStackRouterVite } from '@tanstack/router-plugin/vite'
import tsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig({
  plugins: [
    TanStackRouterVite({ target: 'react', autoCodeSplitting: true }),
    react(),
    tailwindcss(),
    tsconfigPaths(),
  ],
  server: { port: 3000, proxy: { '/api': 'http://localhost:8080' } },
})
```

**Step 2: Write `frontend/src/styles.css` — exact design tokens from reference**

```css
@import 'tailwindcss';
@import 'tw-animate-css';
@import 'shadcn/tailwind.css';
@import '@fontsource-variable/inter';
@import '@radix-ui/colors/slate.css';
@import '@radix-ui/colors/slate-dark.css';
@import '@radix-ui/colors/crimson.css';
@import '@radix-ui/colors/crimson-dark.css';

@custom-variant dark (&:is(.dark *));

:root {
  /* Primary blue scale */
  --twblue-1: #fcfdff;
  --twblue-2: #f5f9ff;
  --twblue-3: #eaf3ff;
  --twblue-4: #daebff;
  --twblue-5: #c7e1ff;
  --twblue-6: #b2d3ff;
  --twblue-7: #98c1ff;
  --twblue-8: #73a7ff;
  --twblue-9: #0064ff;
  --twblue-10: #0058e6;
  --twblue-11: #015ceb;
  --twblue-12: #0b2d6b;

  /* Semantic tokens */
  --background: var(--slate-1);
  --foreground: var(--slate-12);
  --card: white;
  --card-foreground: var(--slate-12);
  --popover: white;
  --popover-foreground: var(--slate-12);
  --primary: var(--twblue-9);
  --primary-foreground: white;
  --secondary: var(--slate-3);
  --secondary-foreground: var(--slate-12);
  --muted: var(--slate-3);
  --muted-foreground: var(--slate-11);
  --accent: var(--slate-3);
  --accent-foreground: var(--slate-12);
  --destructive: var(--crimson-9);
  --border: var(--slate-6);
  --input: var(--slate-6);
  --ring: var(--twblue-8);
  --radius: 0.625rem;
  --radius-input: 14px;
  --sidebar: var(--slate-2);
  --sidebar-foreground: var(--slate-12);
  --sidebar-primary: var(--twblue-9);
  --sidebar-primary-foreground: white;
  --sidebar-accent: var(--slate-3);
  --sidebar-accent-foreground: var(--slate-12);
  --sidebar-border: var(--slate-6);
  --sidebar-ring: var(--twblue-8);
}

body {
  font-family: 'Inter Variable', sans-serif;
  background: var(--background);
  color: var(--foreground);
}
```

**Step 3: Write `frontend/src/lib/api.ts`**

```ts
const BASE_URL = '/api'

interface APIResponse<T> {
  success: boolean
  data?: T
  error?: { code: string; message: string }
  meta?: { page: number; limit: number; total: number }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const token = localStorage.getItem('avero_token')
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
  })
  const body: APIResponse<T> = await res.json()
  if (!body.success) throw new Error(body.error?.message || 'Request failed')
  return body.data as T
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, data: unknown) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(data) }),
  patch: <T>(path: string, data: unknown) =>
    request<T>(path, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
}
```

**Step 4: Write `frontend/src/lib/auth.tsx`**

```tsx
import * as React from 'react'

export interface AuthUser {
  id: number
  name: string
  email: string
  role: string
}

interface AuthContextValue {
  isLoggedIn: boolean
  user: AuthUser | null
  login: (token: string, user: AuthUser) => void
  logout: () => void
}

const AuthContext = React.createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isLoggedIn, setIsLoggedIn] = React.useState(
    () => !!localStorage.getItem('avero_token'),
  )
  const [user, setUser] = React.useState<AuthUser | null>(() => {
    const u = localStorage.getItem('avero_user')
    return u ? JSON.parse(u) : null
  })

  const login = React.useCallback((token: string, user: AuthUser) => {
    localStorage.setItem('avero_token', token)
    localStorage.setItem('avero_user', JSON.stringify(user))
    setIsLoggedIn(true)
    setUser(user)
  }, [])

  const logout = React.useCallback(() => {
    localStorage.removeItem('avero_token')
    localStorage.removeItem('avero_user')
    setIsLoggedIn(false)
    setUser(null)
  }, [])

  const value = React.useMemo(
    () => ({ isLoggedIn, user, login, logout }),
    [isLoggedIn, user, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = React.useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
```

**Step 5: Write `frontend/src/hooks/use-breadcrumbs.tsx`**

```tsx
import * as React from 'react'

export interface BreadcrumbItem {
  label: string
  href: string
}

interface BreadcrumbContextValue {
  breadcrumbs: BreadcrumbItem[]
  setBreadcrumbs: (items: BreadcrumbItem[]) => void
}

const BreadcrumbContext = React.createContext<BreadcrumbContextValue | null>(null)

export function BreadcrumbProvider({ children }: { children: React.ReactNode }) {
  const [breadcrumbs, setBreadcrumbs] = React.useState<BreadcrumbItem[]>([])
  const value = React.useMemo(() => ({ breadcrumbs, setBreadcrumbs }), [breadcrumbs])
  return <BreadcrumbContext.Provider value={value}>{children}</BreadcrumbContext.Provider>
}

export function useBreadcrumbs() {
  const ctx = React.useContext(BreadcrumbContext)
  if (!ctx) throw new Error('useBreadcrumbs must be within BreadcrumbProvider')
  return ctx.breadcrumbs
}

export function useSetBreadcrumbs(breadcrumbs: BreadcrumbItem[]) {
  const ctx = React.useContext(BreadcrumbContext)
  if (!ctx) throw new Error('useSetBreadcrumbs must be within BreadcrumbProvider')
  const { setBreadcrumbs } = ctx
  React.useEffect(() => {
    setBreadcrumbs(breadcrumbs)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(breadcrumbs)])
}
```

**Step 6: Write `frontend/src/routes/__root.tsx`**

```tsx
import * as React from 'react'
import {
  createRootRoute,
  Outlet,
  useRouterState,
  redirect,
} from '@tanstack/react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'

import { AuthProvider, useAuth } from '@/lib/auth'
import { BreadcrumbProvider } from '@/hooks/use-breadcrumbs'
import { AppSidebar } from '@/components/layout/app-sidebar'
import { AppHeader } from '@/components/layout/app-header'
import { SidebarProvider, SidebarInset } from '@/components/ui/sidebar'

export const Route = createRootRoute({
  component: RootComponent,
})

const queryClient = new QueryClient()

function RootComponent() {
  const matches = useRouterState({ select: (s) => s.matches })
  const isGuestRoute = matches.some((m) => m.routeId?.includes('_guest'))

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BreadcrumbProvider>
          {isGuestRoute ? (
            <Outlet />
          ) : (
            <AuthenticatedLayout />
          )}
          <Toaster position="bottom-center" />
        </BreadcrumbProvider>
      </AuthProvider>
    </QueryClientProvider>
  )
}

function AuthenticatedLayout() {
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="h-screen overflow-hidden">
        <AppHeader />
        <div className="flex min-h-0 flex-1 flex-col overflow-auto bg-[var(--slate-1)]">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
```

**Step 7: Write `frontend/src/routes/_guest.tsx` and `_guest.login.tsx`**

`_guest.tsx`:
```tsx
import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/_guest')({
  component: () => <Outlet />,
})
```

`_guest.login.tsx`:
```tsx
import * as React from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { toast } from 'sonner'

export const Route = createFileRoute('/_guest/login')({
  component: LoginPage,
})

function LoginPage() {
  const navigate = useNavigate()
  const { login } = useAuth()
  const [email, setEmail] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [loading, setLoading] = React.useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await api.post<{ token: string; user: { id: number; email: string; role: string } }>(
        '/auth/login', { email, password }
      )
      login(res.token, { id: res.user.id, name: res.user.email.split('@')[0], email: res.user.email, role: res.user.role })
      navigate({ to: '/' })
    } catch (err: any) {
      toast.error(err.message || 'Invalid email or password')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--slate-1)]">
      <div className="flex flex-1 items-center justify-center px-8">
        <div className="w-full max-w-sm">
          <div className="rounded-3xl border bg-white p-8">
            <h1 className="text-xl font-semibold text-[var(--slate-12)]">
              Sign in to Avero
            </h1>
            <p className="mt-2 text-sm text-[var(--slate-11)]">
              Enter your school email and password to continue.
            </p>
            <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3">
              <Input
                type="email"
                placeholder="e.g. name@school.edu.sg"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <Input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Signing in…' : 'Continue'}
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
```

**Step 8: Write `frontend/src/main.tsx`**

```tsx
import { StrictMode } from 'react'
import ReactDOM from 'react-dom/client'
import { createRouter, RouterProvider } from '@tanstack/react-router'
import { routeTree } from './routeTree.gen'
import './styles.css'

const router = createRouter({ routeTree })

declare module '@tanstack/react-router' {
  interface Register { router: typeof router }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
```

**Step 9: Verify app loads**

```bash
cd frontend && npm run dev
```

Expected: app loads at `http://localhost:3000`, navigating to `/login` shows the login card with rounded-3xl styling on a slate background

**Step 10: Commit**

```bash
git add frontend/
git commit -m "feat: frontend shell — TanStack Router, design tokens, auth context, login page"
```

---

## Task 8: App Shell — Collapsible Sidebar + Breadcrumb Header

**Files:**
- Create: `frontend/src/components/layout/app-sidebar.tsx`
- Create: `frontend/src/components/layout/app-header.tsx`

**Step 1: Write `app-sidebar.tsx`**

Matches the reference repo pattern exactly — collapsible icon mode, grouped sections, lucide icons.

```tsx
import * as React from 'react'
import { Link, useLocation } from '@tanstack/react-router'
import {
  Home, ClipboardCheck, Megaphone, Bell, CalendarOff,
  Building2, BookOpen, Users, AlertTriangle,
  ClipboardList, GraduationCap, User, Settings,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup,
  SidebarGroupContent, SidebarGroupLabel, SidebarHeader,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarTrigger,
} from '@/components/ui/sidebar'
import { useAuth } from '@/lib/auth'

interface NavItem {
  title: string
  url: string
  icon: LucideIcon
}

const coreItems: NavItem[] = [
  { title: 'Home', url: '/', icon: Home },
  { title: 'Attendance', url: '/attendance', icon: ClipboardCheck },
  { title: 'Announcements', url: '/announcements', icon: Megaphone },
  { title: 'Notifications', url: '/notifications', icon: Bell },
]

const workflowItems: NavItem[] = [
  { title: 'Leave', url: '/leave', icon: CalendarOff },
  { title: 'Bookings', url: '/bookings', icon: Building2 },
  { title: 'Exams', url: '/exams', icon: BookOpen },
  { title: 'Students', url: '/students', icon: Users },
  { title: 'Discipline', url: '/discipline', icon: AlertTriangle },
]

const adminItems: NavItem[] = [
  { title: 'Forms', url: '/forms', icon: ClipboardList },
  { title: 'CCA', url: '/cca', icon: GraduationCap },
]

function NavItems({ items, currentPath }: { items: NavItem[]; currentPath: string }) {
  return (
    <SidebarMenu>
      {items.map((item) => (
        <SidebarMenuItem key={item.title}>
          <SidebarMenuButton
            render={<Link to={item.url} />}
            isActive={currentPath === item.url}
            tooltip={item.title}
          >
            <item.icon className="size-4" />
            <span>{item.title}</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  )
}

export function AppSidebar() {
  const location = useLocation()
  const { logout } = useAuth()

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="p-0">
        <div className="flex h-14 items-center justify-between gap-2 px-4 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          <span className="min-w-0 flex-1 truncate text-sm font-semibold transition-[opacity,flex] duration-150 group-data-[collapsible=icon]:flex-[0] group-data-[collapsible=icon]:opacity-0">
            Avero
            <span className="ml-1.5 rounded-full bg-[var(--twblue-3)] px-1.5 py-0.5 text-xs font-medium text-[var(--twblue-9)]">
              Beta
            </span>
          </span>
          <SidebarTrigger />
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <NavItems items={coreItems} currentPath={location.pathname} />
          </SidebarGroupContent>
          <SidebarGroupLabel className="mt-2">Workflows</SidebarGroupLabel>
          <SidebarGroupContent>
            <NavItems items={workflowItems} currentPath={location.pathname} />
          </SidebarGroupContent>
          <SidebarGroupLabel className="mt-2">Admin</SidebarGroupLabel>
          <SidebarGroupContent>
            <NavItems items={adminItems} currentPath={location.pathname} />
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton render={<Link to="/profile" />} tooltip="Profile">
              <User className="size-4" />
              <span>Profile</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton render={<Link to="/settings" />} tooltip="Settings">
              <Settings className="size-4" />
              <span>Settings</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
```

**Step 2: Write `app-header.tsx`**

Matches the reference repo: breadcrumbs left, avatar dropdown right.

```tsx
import { Link } from '@tanstack/react-router'
import {
  Breadcrumb, BreadcrumbItem, BreadcrumbLink,
  BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useBreadcrumbs } from '@/hooks/use-breadcrumbs'
import { useAuth } from '@/lib/auth'

export function AppHeader() {
  const breadcrumbs = useBreadcrumbs()
  const { user, logout } = useAuth()
  const initials = user?.name?.slice(0, 1).toUpperCase() ?? 'U'

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b px-4">
      <div className="flex items-center gap-2">
        <Breadcrumb>
          <BreadcrumbList>
            {breadcrumbs.map((item, index) => {
              const isLast = index === breadcrumbs.length - 1
              return (
                <BreadcrumbItem key={item.href}>
                  {index > 0 && <BreadcrumbSeparator />}
                  {isLast ? (
                    <BreadcrumbPage>{item.label}</BreadcrumbPage>
                  ) : (
                    <BreadcrumbLink render={<Link to={item.href} />}>
                      {item.label}
                    </BreadcrumbLink>
                  )}
                </BreadcrumbItem>
              )
            })}
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="outline" size="icon-sm" className="rounded-full" />
          }
        >
          <Avatar size="xs">
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>{user?.email}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem render={<Link to="/profile" />}>
            Profile
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={logout}>Sign out</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  )
}
```

**Step 3: Verify layout renders**

Start dev server, navigate to `/` after login.
Expected: collapsible sidebar (toggle with trigger button), breadcrumb header with avatar, slate-1 content background.

**Step 4: Commit**

```bash
git add frontend/src/components/layout/
git commit -m "feat: app shell — collapsible sidebar with grouped nav, breadcrumb header"
```

---

## Task 9: Home Dashboard

**Files:**
- Create: `backend/internal/dashboard/handler.go`
- Create: `frontend/src/routes/index.tsx`
- Create: `frontend/src/components/dashboard/stat-card.tsx`
- Create: `frontend/src/components/dashboard/announcements-widget.tsx`
- Create: `frontend/src/components/dashboard/quick-links-widget.tsx`

**Step 1: Write backend `handler.go`**

```go
package dashboard

import (
    "net/http"
    "github.com/yourusername/avero-clone/internal/shared"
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
```

**Step 2: Wire route**

```go
// main.go
dashHandler := dashboard.NewHandler()
r.With(authMw.Authenticate).Get("/api/dashboard/summary", dashHandler.GetSummary)
```

**Step 3: Write `frontend/src/routes/index.tsx`**

Uses `createFileRoute('/')` and `useSetBreadcrumbs` — matches reference pattern exactly.

```tsx
import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useSetBreadcrumbs } from '@/hooks/use-breadcrumbs'
import { StatCard } from '@/components/dashboard/stat-card'
import { AnnouncementsWidget } from '@/components/dashboard/announcements-widget'
import { QuickLinksWidget } from '@/components/dashboard/quick-links-widget'
import { useAuth } from '@/lib/auth'

export const Route = createFileRoute('/')({
  component: HomePage,
})

function HomePage() {
  useSetBreadcrumbs([{ label: 'Home', href: '/' }])
  const { user } = useAuth()

  const { data: summary } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: () => api.get<{ pending_tasks: number; unread_notifications: number; today_classes: number }>('/dashboard/summary'),
  })

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-8">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--slate-12)]">
          {greeting}, {user?.name ?? 'Teacher'}
        </h1>
        <p className="mt-1 text-sm text-[var(--slate-11)]">
          {new Date().toLocaleDateString('en-SG', { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
      </div>

      <section className="grid grid-cols-3 gap-4">
        <StatCard label="Pending Tasks" value={summary?.pending_tasks ?? 0} />
        <StatCard label="Notifications" value={summary?.unread_notifications ?? 0} />
        <StatCard label="Classes Today" value={summary?.today_classes ?? 0} />
      </section>

      <div className="grid grid-cols-2 gap-4">
        <AnnouncementsWidget />
        <QuickLinksWidget />
      </div>
    </main>
  )
}
```

**Step 4: Write `stat-card.tsx`**

```tsx
interface Props { label: string; value: number }

export function StatCard({ label, value }: Props) {
  return (
    <div className="rounded-xl border bg-white p-5">
      <div className="text-2xl font-semibold text-[var(--slate-12)]">{value}</div>
      <div className="mt-1 text-sm text-[var(--slate-11)]">{label}</div>
    </div>
  )
}
```

**Step 5: Write `announcements-widget.tsx` (stub)**

```tsx
export function AnnouncementsWidget() {
  return (
    <div className="rounded-xl border bg-white p-5">
      <h2 className="text-sm font-semibold text-[var(--slate-12)] mb-3">Announcements</h2>
      <p className="text-sm text-[var(--slate-11)]">No announcements yet.</p>
    </div>
  )
}
```

**Step 6: Write `quick-links-widget.tsx`**

```tsx
import { Link } from '@tanstack/react-router'
import { ClipboardCheck, CalendarOff, Building2, CalendarDays } from 'lucide-react'

const links = [
  { label: 'Mark Attendance', href: '/attendance', icon: ClipboardCheck },
  { label: 'Submit Leave', href: '/leave', icon: CalendarOff },
  { label: 'Book Venue', href: '/bookings', icon: Building2 },
  { label: 'View Timetable', href: '/timetable', icon: CalendarDays },
]

export function QuickLinksWidget() {
  return (
    <div className="rounded-xl border bg-white p-5">
      <h2 className="text-sm font-semibold text-[var(--slate-12)] mb-3">Quick Links</h2>
      <div className="flex flex-col gap-1">
        {links.map((l) => (
          <Link key={l.href} to={l.href}
            className="flex items-center gap-2.5 rounded-lg px-2 py-2 text-sm text-[var(--slate-11)] hover:bg-[var(--slate-3)] hover:text-[var(--slate-12)] transition-colors">
            <l.icon className="size-4 text-[var(--twblue-9)]" />
            {l.label}
          </Link>
        ))}
      </div>
    </div>
  )
}
```

**Step 7: Verify dashboard**

Login → redirects to `/`. Expected: greeting with user name, date, 3 stat cards, announcements + quick links widgets. Slate background, white cards, blue icons on quick links.

**Step 8: Commit**

```bash
git add backend/internal/dashboard/ frontend/src/routes/index.tsx frontend/src/components/dashboard/
git commit -m "feat: home dashboard — greeting, stat cards, announcements and quick links widgets"
```

---

## Task 10: My Profile Page

**Files:**
- Create: `backend/internal/users/handler.go`
- Create: `backend/internal/users/repository.go`
- Create: `frontend/src/routes/profile.tsx`

**Step 1: Write `repository.go`**

```go
package users

import (
    "context"
    "github.com/jackc/pgx/v5/pgxpool"
)

type Profile struct {
    ID          int    `json:"id"`
    Email       string `json:"email"`
    Role        string `json:"role"`
    NRICMasked  string `json:"nric_masked"`
    EmpID       string `json:"emp_id"`
    Designation string `json:"designation"`
    Department  string `json:"department"`
}

type Repository struct{ db *pgxpool.Pool }
func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

func (r *Repository) GetProfile(ctx context.Context, userID int) (*Profile, error) {
    p := &Profile{}
    err := r.db.QueryRow(ctx, `
        SELECT u.id, u.email, u.role,
               COALESCE(sp.nric_masked,''), COALESCE(sp.emp_id,''),
               COALESCE(sp.designation,''), COALESCE(d.name,'')
        FROM users u
        LEFT JOIN staff_profiles sp ON sp.user_id = u.id
        LEFT JOIN departments d ON d.id = sp.dept_id
        WHERE u.id = $1
    `, userID).Scan(&p.ID, &p.Email, &p.Role, &p.NRICMasked, &p.EmpID, &p.Designation, &p.Department)
    return p, err
}
```

**Step 2: Write `handler.go`**

```go
package users

import (
    "net/http"
    "github.com/yourusername/avero-clone/internal/middleware"
    "github.com/yourusername/avero-clone/internal/shared"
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
```

**Step 3: Wire backend route**

```go
// main.go
usersRepo := users.NewRepository(pool)
usersHandler := users.NewHandler(usersRepo)
r.With(authMw.Authenticate).Get("/api/users/me", usersHandler.GetMe)
```

**Step 4: Write `frontend/src/routes/profile.tsx`**

```tsx
import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useSetBreadcrumbs } from '@/hooks/use-breadcrumbs'

export const Route = createFileRoute('/profile')({
  component: ProfilePage,
})

interface Profile {
  id: number; email: string; role: string
  nric_masked: string; emp_id: string; designation: string; department: string
}

function ProfilePage() {
  useSetBreadcrumbs([
    { label: 'Home', href: '/' },
    { label: 'Profile', href: '/profile' },
  ])

  const { data, isLoading } = useQuery({
    queryKey: ['me'],
    queryFn: () => api.get<Profile>('/users/me'),
  })

  const fields = [
    { label: 'Email', value: data?.email },
    { label: 'Role', value: data?.role },
    { label: 'NRIC', value: data?.nric_masked || '—' },
    { label: 'Employee ID', value: data?.emp_id || '—' },
    { label: 'Designation', value: data?.designation || '—' },
    { label: 'Department', value: data?.department || '—' },
  ]

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-8">
      <h1 className="text-xl font-semibold text-[var(--slate-12)]">My Profile</h1>

      {isLoading ? (
        <div className="text-sm text-[var(--slate-11)]">Loading…</div>
      ) : (
        <div className="rounded-xl border bg-white p-6 max-w-lg">
          <h2 className="text-sm font-semibold text-[var(--slate-12)] mb-4">Personal Particulars</h2>
          <dl className="flex flex-col gap-3">
            {fields.map(({ label, value }) => (
              <div key={label} className="flex gap-4">
                <dt className="w-32 shrink-0 text-sm text-[var(--slate-11)]">{label}</dt>
                <dd className="text-sm text-[var(--slate-12)] capitalize">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </main>
  )
}
```

**Step 5: Verify**

Navigate to `/profile`. Expected: breadcrumbs show "Home / Profile", white card on slate background, fields from seed data. Role shows "teacher" or "admin" capitalised.

**Step 6: Commit**

```bash
git add backend/internal/users/ frontend/src/routes/profile.tsx
git commit -m "feat: profile page — personal particulars, breadcrumb nav"
```

---

## Task 11: Timetable Viewer

**Files:**
- Create: `backend/internal/timetable/handler.go`
- Create: `backend/internal/timetable/repository.go`
- Create: `frontend/src/routes/timetable.tsx`

**Step 1: Write `repository.go`**

```go
package timetable

import (
    "context"
    "github.com/jackc/pgx/v5/pgxpool"
)

type Slot struct {
    ID          int    `json:"id"`
    ClassName   string `json:"class_name"`
    SubjectName string `json:"subject_name"`
    DayOfWeek   int    `json:"day_of_week"`
    Period      int    `json:"period"`
}

type Repository struct{ db *pgxpool.Pool }
func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

func (r *Repository) GetMyTimetable(ctx context.Context, userID, termID int) ([]Slot, error) {
    rows, err := r.db.Query(ctx, `
        SELECT ts.id, c.name, s.name, ts.day_of_week, ts.period
        FROM timetable_slots ts
        JOIN classes c ON c.id = ts.class_id
        JOIN subjects s ON s.id = ts.subject_id
        WHERE ts.teacher_id = $1 AND ts.term_id = $2
        ORDER BY ts.day_of_week, ts.period
    `, userID, termID)
    if err != nil { return nil, err }
    defer rows.Close()
    var slots []Slot
    for rows.Next() {
        var s Slot
        rows.Scan(&s.ID, &s.ClassName, &s.SubjectName, &s.DayOfWeek, &s.Period)
        slots = append(slots, s)
    }
    return slots, nil
}
```

**Step 2: Write `handler.go`**

```go
package timetable

import (
    "net/http"
    "github.com/yourusername/avero-clone/internal/middleware"
    "github.com/yourusername/avero-clone/internal/shared"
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
    if slots == nil { slots = []Slot{} }
    shared.JSON(w, 200, slots)
}
```

**Step 3: Wire backend route**

```go
ttRepo := timetable.NewRepository(pool)
ttHandler := timetable.NewHandler(ttRepo)
r.With(authMw.Authenticate).Get("/api/timetable/me", ttHandler.GetMyTimetable)
```

**Step 4: Write `frontend/src/routes/timetable.tsx`**

```tsx
import { createFileRoute } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useSetBreadcrumbs } from '@/hooks/use-breadcrumbs'

export const Route = createFileRoute('/timetable')({
  component: TimetablePage,
})

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
const PERIODS = [1, 2, 3, 4, 5, 6, 7, 8]

interface Slot {
  id: number; class_name: string; subject_name: string
  day_of_week: number; period: number
}

function TimetablePage() {
  useSetBreadcrumbs([
    { label: 'Home', href: '/' },
    { label: 'Timetable', href: '/timetable' },
  ])

  const { data: slots = [], isLoading } = useQuery({
    queryKey: ['timetable'],
    queryFn: () => api.get<Slot[]>('/timetable/me'),
  })

  const getSlot = (day: number, period: number) =>
    slots.find((s) => s.day_of_week === day && s.period === period)

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8">
      <h1 className="text-xl font-semibold text-[var(--slate-12)]">My Timetable</h1>

      {isLoading ? (
        <div className="text-sm text-[var(--slate-11)]">Loading…</div>
      ) : (
        <div className="rounded-xl border bg-white overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-[var(--slate-2)]">
                <th className="px-4 py-3 text-left text-xs font-medium text-[var(--slate-11)] w-16">
                  Period
                </th>
                {DAYS.map((d) => (
                  <th key={d} className="px-4 py-3 text-left text-xs font-medium text-[var(--slate-11)]">
                    {d}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERIODS.map((p) => (
                <tr key={p} className="border-b last:border-0 hover:bg-[var(--slate-2)] transition-colors">
                  <td className="px-4 py-3 text-xs font-medium text-[var(--slate-11)]">P{p}</td>
                  {[1, 2, 3, 4, 5].map((d) => {
                    const slot = getSlot(d, p)
                    return (
                      <td key={d} className="px-4 py-3">
                        {slot ? (
                          <div>
                            <div className="font-medium text-[var(--slate-12)]">{slot.subject_name}</div>
                            <div className="text-xs text-[var(--twblue-9)] mt-0.5">{slot.class_name}</div>
                          </div>
                        ) : (
                          <span className="text-[var(--slate-7)]">—</span>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  )
}
```

**Step 5: Verify**

Navigate to `/timetable`. Expected: weekly grid with slate-2 header row, empty slots show `—` in slate-7, class names show in twblue-9 when populated. Breadcrumbs show "Home / Timetable".

**Step 6: Commit**

```bash
git add backend/internal/timetable/ frontend/src/routes/timetable.tsx
git commit -m "feat: timetable viewer — weekly grid, period rows, design tokens"
```

---

## Phase 1 Complete ✓

At this point you have:
- Working login/logout with JWT
- RBAC middleware enforcing roles on all protected routes
- School structure in the database with seed data
- Home dashboard with summary widgets
- My profile page
- Timetable viewer

**Next:** Phase 2 — Daily Drivers (Attendance, Announcements, Notifications, Leave, Bookings)
See `docs/plans/2026-03-03-avero-clone-phase2-implementation.md` (to be written before starting Phase 2).
