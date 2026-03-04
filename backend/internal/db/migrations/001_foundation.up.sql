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
