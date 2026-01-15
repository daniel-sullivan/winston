package backend

import (
	"errors"
	"fmt"
	"log/slog"
	"os"
	"path"
	"strconv"
	"winston/backend/tools"

	"github.com/joho/godotenv"
)

type Environment struct {
	dbHost        string
	dbPort        int
	dbUser        string
	dbPass        string
	dbName        string
	dbDisableSSL  bool
	recordingsDir string
	retentionDays int
	go2rtcURL     string
}

func NewEnvironment() (*Environment, error) {
	e := &Environment{}

	// attempt to load environment variables from .env file if one exists. This will always attempt to find a .env file in the root of the project (not in the backend folder)
	err := godotenv.Load(path.Join(tools.RootPath(), ".env"))
	if err != nil {
		slog.Warn("no .env file found")
	}

	if dbHost, ok := os.LookupEnv("DB_HOST"); ok {
		e.dbHost = dbHost
	} else {
		return nil, errors.New("DB_HOST not set in environment")
	}

	if dbPort, ok := os.LookupEnv("DB_PORT"); ok {
		e.dbPort, err = strconv.Atoi(dbPort)
		if err != nil {
			return nil, fmt.Errorf("failed to parse DB_PORT: %w", err)
		}
	} else {
		return nil, errors.New("DB_PORT not set in environment")
	}

	if dbUser, ok := os.LookupEnv("DB_USER"); ok {
		e.dbUser = dbUser
	} else {
		return nil, errors.New("DB_USER not set in environment")
	}

	if dbPass, ok := os.LookupEnv("DB_PASS"); ok {
		e.dbPass = dbPass
	} else {
		return nil, errors.New("DB_PASS not set in environment")
	}

	if dbName, ok := os.LookupEnv("DB_NAME"); ok {
		e.dbName = dbName
	} else {
		return nil, errors.New("DB_NAME not set in environment")
	}

	if dbDisableSSL, ok := os.LookupEnv("DB_DISABLE_SSL"); ok {
		e.dbDisableSSL, err = strconv.ParseBool(dbDisableSSL)
		if err != nil {
			slog.Warn("failed to parse DB_DISABLE_SSL. defaulting to using SSL", "error", err)
		}
	} else {
		return nil, errors.New("DB_USE_SSL not set in environment")
	}

	// Supervisor configuration (optional with defaults)
	e.recordingsDir = os.Getenv("RECORDINGS_DIR")
	if e.recordingsDir == "" {
		e.recordingsDir = "./recordings"
	}

	if retentionDays, ok := os.LookupEnv("RETENTION_DAYS"); ok {
		e.retentionDays, err = strconv.Atoi(retentionDays)
		if err != nil {
			slog.Warn("failed to parse RETENTION_DAYS. defaulting to 7 days", "error", err)
			e.retentionDays = 7
		}
	} else {
		e.retentionDays = 7
	}

	e.go2rtcURL = os.Getenv("GO2RTC_URL")
	if e.go2rtcURL == "" {
		e.go2rtcURL = "http://localhost:1984"
	}

	return e, nil
}

// PgxUri returns the URI for connecting to the database. This should be used with PGX5 library
func (e *Environment) PgxUri() string {
	uri := fmt.Sprintf("host=%s port=%d user=%s password=%s dbname=%s", e.dbHost, e.dbPort, e.dbUser, e.dbPass, e.dbName)
	if e.dbDisableSSL {
		uri += " sslmode=disable"
	}
	return uri
}

// Pgx5Uri returns the URI for connecting to the database. This should be used with migrations which require specification of the usage of the PGX5 library
func (e *Environment) Pgx5Uri() string {
	uri := fmt.Sprintf("pgx5://%s:%s@%s:%d/%s", e.dbUser, e.dbPass, e.dbHost, e.dbPort, e.dbName)
	if e.dbDisableSSL {
		uri += "?sslmode=disable"
	}
	return uri
}

// RecordingsDir returns the directory where recordings are stored
func (e *Environment) RecordingsDir() string {
	return e.recordingsDir
}

// RetentionDays returns the number of days to retain recordings
func (e *Environment) RetentionDays() int {
	return e.retentionDays
}

// Go2RTCUrl returns the URL for the go2rtc API
func (e *Environment) Go2RTCUrl() string {
	return e.go2rtcURL
}
