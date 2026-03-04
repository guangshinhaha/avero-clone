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
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var slots []Slot
	for rows.Next() {
		var s Slot
		rows.Scan(&s.ID, &s.ClassName, &s.SubjectName, &s.DayOfWeek, &s.Period)
		slots = append(slots, s)
	}
	return slots, nil
}
