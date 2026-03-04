package main

import (
	"context"
	"fmt"
	"log"

	"golang.org/x/crypto/bcrypt"

	"github.com/guangshinhaha/avero-clone/internal/config"
	"github.com/guangshinhaha/avero-clone/internal/db"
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
		`INSERT INTO departments (name, hod_id) VALUES ('English', $1) RETURNING id`, hodID,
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
