package database

import (
	"net/url"
	"path/filepath"
	"winston/backend/tools"

	"github.com/golang-migrate/migrate/v4"
	_ "github.com/golang-migrate/migrate/v4/database/pgx/v5"
	_ "github.com/golang-migrate/migrate/v4/source/file"
)

// NewMigrate creates a new migrate instance for the given migrations path and DSN.
// It handles cross-platform path conversion for the file:// URL scheme.
func NewMigrate(dsn string) (*migrate.Migrate, error) {

	sourceURL := url.URL{
		Scheme: "file",
		Path:   filepath.ToSlash(MigrationsPath()),
	}

	return migrate.New(sourceURL.String(), dsn)
}

func MigrationsPath() string {
	return filepath.Join(tools.RootPath(), "backend", "database", "migrations")
}
