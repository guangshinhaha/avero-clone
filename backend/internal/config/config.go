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
