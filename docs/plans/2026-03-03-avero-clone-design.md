# Avero Clone — Design Document

**Date:** 2026-03-03
**Status:** Approved
**Stack:** Vite + React + TypeScript / Go (Chi) / PostgreSQL + Redis

---

## Context

A full clone of the SAINTS school management portal — all 17 modules — built for real production use at a school. Standalone first (no external system integrations initially). Solo vibe-coder, flexible timeline. Architecture: monolith first, split later.

---

## Architecture

Single Go binary backend + single Vite frontend. One codebase, one deployment unit. Internal module boundaries enforced via Go packages (`internal/attendance`, `internal/exams`, etc.) to make future extraction easy without forcing premature microservices complexity.

```
avero-clone/
├── backend/
│   ├── cmd/server/main.go
│   ├── internal/
│   │   ├── config/
│   │   ├── db/migrations/
│   │   ├── middleware/         ← auth.go, rbac.go
│   │   ├── shared/             ← response.go, pagination.go, errors.go
│   │   ├── auth/               ← handler, service, repository
│   │   ├── attendance/
│   │   ├── exams/
│   │   ├── comms/
│   │   ├── leave/
│   │   ├── booking/
│   │   ├── discipline/
│   │   ├── forms/
│   │   ├── students/
│   │   └── ... (one package per module)
│   └── go.mod
│
├── frontend/
│   └── src/
│       ├── lib/                ← api.ts, auth.ts, utils.ts
│       ├── components/
│       │   ├── ui/             ← shadcn/ui primitives
│       │   ├── layout/         ← Sidebar, Topbar, PageShell
│       │   └── shared/         ← StudentCard, StatusBadge, etc.
│       ├── pages/              ← one folder per module
│       └── hooks/              ← one hook file per module
│
└── docker-compose.yml          ← Postgres + Redis locally
```

**Every Go module follows:** `handler → service → repository`
**Every API response follows:**
```json
{ "success": true, "data": {}, "error": null, "meta": { "page": 1, "total": 0 } }
```

---

## Key Libraries

**Go backend:**
- `chi` — router + middleware chaining
- `pgx/v5` — Postgres driver
- `golang-migrate` — SQL migrations
- `golang-jwt` — JWT tokens
- `bcrypt` — password hashing
- `asynq` — background jobs (Redis-backed)
- `go-redis` — Redis client
- `pquerna/otp` — TOTP for 2FA

**Vite frontend:**
- `react-router-dom` — routing
- `@tanstack/react-query` — server state + caching
- `@tanstack/react-table` — all data tables
- `shadcn/ui` + `tailwindcss` — UI components
- `react-hook-form` + `zod` — forms + validation
- `date-fns` — date manipulation
- `recharts` — dashboard charts

---

## Data Model (36 tables)

### Foundation
```sql
academic_years   (id, year INT, is_current BOOL)
terms            (id, year_id, name, start_date, end_date)
```

### Identity & Auth
```sql
users            (id, email, password_hash, role, is_active, last_login, created_at)
staff_profiles   (user_id PK, nric_masked, emp_id, dept_id, designation)
student_profiles (user_id PK, nric_masked, dob, admission_date)
parent_profiles  (user_id PK)
parent_students  (parent_id, student_id)
sessions         (id, user_id, token, expires_at)
totp_secrets     (user_id PK, secret, enabled)
```

### School Structure
```sql
departments      (id, name, hod_id)
subjects         (id, name, dept_id, level)
classes          (id, year_id, name, level, type)       -- type: CG | SG | OG
class_members    (class_id, user_id, role)              -- form_teacher | subject_teacher | student
timetable_slots  (id, class_id, subject_id, teacher_id, day, period, term_id)
```

### RBAC
```sql
roles            (id, name)
permissions      (id, role_id, module, action)
-- Enforced at query level via Postgres Row-Level Security
```

### Attendance
```sql
attendance       (id, student_id, class_id, term_id, date, period,
                  status, recorded_by, confirmed_by, confirmed_at)
                 -- status: present | absent | late | mc | vl | outside | loa | others
attendance_alerts(id, student_id, term_id, alert_type, absence_count,
                  triggered_at, actioned_by, actioned_at, resolved)
                 -- alert_type: 3_day | 7_day | 14_day
```

### Exams & Grades
```sql
exams            (id, year_id, term_id, name, status)
                 -- status: upcoming | active | marking | moderation | published
exam_subjects    (id, exam_id, subject_id, teacher_id, status)
exam_duties      (id, exam_id, user_id, venue_id, date, period, role)
results          (id, exam_id, student_id, subject_id,
                  raw_score, final_score, grade,
                  moderated_by, moderated_at, published_at)
```

### Leave & Booking
```sql
leave_requests   (id, user_id, term_id, type, from_date, to_date,
                  reason, status, approved_by, approved_at)
venues           (id, name, capacity, type, requires_approval)
venue_bookings   (id, venue_id, user_id, from_dt, to_dt, purpose, status, approved_by)
equipment        (id, name, type, quantity)
equipment_bookings(id, equipment_id, user_id, from_dt, to_dt, quantity, status)
```

### Communications
```sql
announcements    (id, author_id, title, body, audience_type, audience_ref,
                  published_at, expires_at, is_pinned)
notifications    (id, user_id, type, ref_type, ref_id, message, read, created_at)
```

### Discipline
```sql
incidents        (id, student_id, reported_by, term_id, type,
                  description, date, status)
offences         (id, incident_id, offence_code, consequence,
                  auto_triggered, letter_sent_at, parent_notified_at)
```

### Forms & Surveys
```sql
form_templates   (id, title, description, fields_json, created_by,
                  requires_approval, is_active)
form_assignments (id, template_id, assigned_to_type, assigned_to_ref, due_date, term_id)
form_responses   (id, template_id, assignment_id, user_id,
                  response_json, submitted_at, status)
```

### CCA
```sql
ccas             (id, name, type, teacher_ic_id, dept_id)
cca_members      (cca_id, student_id, role, year_id, joined_at)
```

### PTM
```sql
ptm_sessions     (id, term_id, name, date, mode)       -- mode: physical | virtual
ptm_slots        (id, session_id, teacher_id, start_time, end_time,
                  student_id, status, notes)
```

### Shared Infrastructure
```sql
attachments      (id, ref_type, ref_id, filename, storage_key,
                  mime_type, uploaded_by, created_at)
audit_log        (id, user_id, action, ref_type, ref_id,
                  old_json, new_json, ip_address, created_at)
background_jobs  (id, type, payload_json, status, attempts,
                  scheduled_at, completed_at, error)
```

---

## Module Phasing Plan

### Phase 1 — The Shell (Weeks 1–4)
*Goal: Real app, real login, real navigation.*

1. Auth — login, JWT, sessions, 2FA skeleton
2. RBAC — middleware + permissions table (enforce from day one)
3. School structure seed — departments, classes, users
4. Home Dashboard — widgets, announcements read-only
5. My Profile — view + edit particulars
6. Timetable viewer — read-only

### Phase 2 — Daily Drivers (Weeks 5–12)
*Goal: Teachers use this every single day.*

7. Attendance marking — CG daily view → status → confirm
8. Attendance alerts — 3/7/14-day logic + auto-offence trigger
9. Announcements — full CRUD + audience targeting
10. Notifications feed — aggregated, real-time
11. Staff Leave — submit + HOD approval workflow
12. Venue & Equipment Booking — self-contained CRUD + approval

### Phase 3 — Core Workflows (Weeks 13–22)
*Goal: Replace manual coordination in WhatsApp/email.*

13. Exams — schedule, invigilation duties, results entry
14. Exam moderation + grade publishing
15. PTM scheduling — slots, booking, teacher notes
16. Discipline & Incidents — log, offences, letters
17. Student Profiles — search with 60-filter, quick view

### Phase 4 — Complex Engines (Weeks 23–36)
*Goal: The hard 30%.*

18. Forms & Surveys engine — dynamic fields, approvals, routing
19. CCA management — membership, attendance, exco
20. Student Portfolio & Testimonials
21. 360 Assessment — multi-rater workflows
22. Reports & bulk exports — Excel/PDF generation (Go strength)
23. Audit log viewer — admin-facing compliance

### Phase 5 — Long Tail (Post-MVP)
Awards, scholarships, admissions pipeline (DSA/JAE), alumni directory, university applications, biometric/door access, School Cockpit sync.

---

## Security

| Concern | Approach |
|---|---|
| NRIC | Store masked (`Sxxxx123A`), never log full NRIC |
| Passwords | bcrypt cost factor 12 |
| JWT | 15min access token + 7d refresh token in httpOnly cookie |
| 2FA | TOTP (Google Authenticator) — required for admin/HOD |
| Postgres RLS | Row-level policies enforce data scoping at DB layer |
| Rate limiting | Chi middleware on auth endpoints (10 req/min) |
| Audit log | Every write to sensitive tables logged with old/new JSON |

---

## Error Handling

**Go:** Typed `AppError` struct — never leak raw DB errors to client.
**Frontend:** React Query global error boundary + per-query error handling for actionable errors.

---

## Testing Strategy

Test only what's dangerous to get wrong:

**Go:**
- RBAC middleware (permission checks)
- Attendance service (status transitions, 14-day alert logic)
- Exam results service (score calculation, moderation rules)

**Frontend:**
- Attendance grid component (status change interactions)
- Zod validation schemas

Run with `go test ./internal/...` and Vitest. No CI pipeline until Phase 3.
