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
