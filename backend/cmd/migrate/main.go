package main

import (
	"errors"
	"flag"
	"fmt"
	"log/slog"
	"os"
	"path/filepath"
	"strconv"
	"winston/backend"
	"winston/backend/database"

	"github.com/golang-migrate/migrate/v4"
)

func main() {
	flag.Usage = func() {
		fmt.Fprintf(os.Stderr, "Usage: %s <command> [args]\n\n", os.Args[0])
		fmt.Fprintln(os.Stderr, "Commands:")
		fmt.Fprintln(os.Stderr, "  up              Apply all pending migrations")
		fmt.Fprintln(os.Stderr, "  down            Revert all migrations")
		fmt.Fprintln(os.Stderr, "  down 1          Revert the last migration")
		fmt.Fprintln(os.Stderr, "  drop            Drop all tables")
		fmt.Fprintln(os.Stderr, "  force VERSION   Set version without running migrations")
		fmt.Fprintln(os.Stderr, "  version         Print current migration version")
		fmt.Fprintln(os.Stderr, "  create NAME     Create a new migration file pair")
	}
	flag.Parse()

	if flag.NArg() < 1 {
		flag.Usage()
		os.Exit(1)
	}

	cmd := flag.Arg(0)

	// Handle create separately since it doesn't need database connection
	if cmd == "create" {
		if flag.NArg() < 2 {
			slog.Error("create requires a migration name")
			os.Exit(1)
		}
		if err := createMigration(flag.Arg(1)); err != nil {
			slog.Error("failed to create migration", "error", err)
			os.Exit(1)
		}
		return
	}

	env, err := backend.NewEnvironment()
	if err != nil {
		slog.Error("failed to load environment", "error", err)
		os.Exit(1)
	}

	m, err := database.NewMigrate(env.Pgx5Uri())
	if err != nil {
		slog.Error("failed to create migrate instance", "error", err)
		os.Exit(1)
	}
	defer m.Close()

	switch cmd {
	case "up":
		err = m.Up()
		if errors.Is(err, migrate.ErrNoChange) {
			slog.Info("no migrations to apply")
			return
		}
	case "down":
		if flag.NArg() > 1 {
			steps, parseErr := strconv.Atoi(flag.Arg(1))
			if parseErr != nil {
				slog.Error("invalid step count", "error", parseErr)
				os.Exit(1)
			}
			err = m.Steps(-steps)
		} else {
			err = m.Down()
		}
		if errors.Is(err, migrate.ErrNoChange) {
			slog.Info("no migrations to revert")
			return
		}
	case "drop":
		err = m.Drop()
	case "force":
		if flag.NArg() < 2 {
			slog.Error("force requires a version number")
			os.Exit(1)
		}
		version, parseErr := strconv.Atoi(flag.Arg(1))
		if parseErr != nil {
			slog.Error("invalid version", "error", parseErr)
			os.Exit(1)
		}
		err = m.Force(version)
	case "version":
		version, dirty, vErr := m.Version()
		if vErr != nil {
			if errors.Is(vErr, migrate.ErrNilVersion) {
				slog.Info("no migrations applied")
				return
			}
			slog.Error("failed to get version", "error", vErr)
			os.Exit(1)
		}
		slog.Info("migration version", "version", version, "dirty", dirty)
		return
	default:
		slog.Error("unknown command", "command", cmd)
		os.Exit(1)
	}

	if err != nil {
		slog.Error("migration failed", "error", err)
		os.Exit(1)
	}
	slog.Info("migration completed successfully", "command", cmd)
}

func createMigration(name string) error {
	migrationsPath := database.MigrationsPath()

	// Find the next sequence number
	entries, err := os.ReadDir(migrationsPath)
	if err != nil {
		return fmt.Errorf("failed to read migrations directory: %w", err)
	}

	nextSeq := 1
	for _, entry := range entries {
		if entry.IsDir() {
			continue
		}
		var seq int
		if _, err := fmt.Sscanf(entry.Name(), "%06d_", &seq); err == nil {
			if seq >= nextSeq {
				nextSeq = seq + 1
			}
		}
	}

	upFile := filepath.Join(migrationsPath, fmt.Sprintf("%06d_%s.up.sql", nextSeq, name))
	downFile := filepath.Join(migrationsPath, fmt.Sprintf("%06d_%s.down.sql", nextSeq, name))

	if err := os.WriteFile(upFile, []byte(""), 0644); err != nil {
		return fmt.Errorf("failed to create up migration: %w", err)
	}
	if err := os.WriteFile(downFile, []byte(""), 0644); err != nil {
		return fmt.Errorf("failed to create down migration: %w", err)
	}

	slog.Info("created migration files", "up", upFile, "down", downFile)
	return nil
}
