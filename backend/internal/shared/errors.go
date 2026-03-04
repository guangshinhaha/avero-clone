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
