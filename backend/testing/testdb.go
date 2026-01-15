package testing

import (
	"context"
	"log/slog"
	"os"
	"testing"

	"winston/backend"
	"winston/backend/database"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/testcontainers/testcontainers-go"
	"github.com/testcontainers/testcontainers-go/wait"
)

// TestDB holds the shared test database resources
type TestDB struct {
	Pool      *pgxpool.Pool
	container testcontainers.Container
}

// SetupTestDB creates a PostgreSQL testcontainer and runs migrations.
// Call this from TestMain and use the returned TestDB for creating test transactions.
// The cleanup function should be deferred to terminate the container.
func SetupTestDB() (*TestDB, func()) {
	ctx := context.Background()
	testUser := "test"
	testPassword := "test"
	testDBName := "testdb"

	container, err := testcontainers.GenericContainer(ctx, testcontainers.GenericContainerRequest{
		ContainerRequest: testcontainers.ContainerRequest{
			Image:        "postgres:18",
			ExposedPorts: []string{"5432/tcp"},
			Env: map[string]string{
				"POSTGRES_USER":     testUser,
				"POSTGRES_PASSWORD": testPassword,
				"POSTGRES_DB":       testDBName,
			},
			WaitingFor: wait.ForListeningPort("5432/tcp"),
		},
		Started: true,
	})
	if err != nil {
		slog.Error("failed to start container", "error", err)
		os.Exit(1)
	}

	_ = os.Setenv("DB_USER", testUser)
	_ = os.Setenv("DB_PASS", testPassword)
	_ = os.Setenv("DB_NAME", testDBName)
	_ = os.Setenv("DB_DISABLE_SSL", "true")

	host, err := container.Host(ctx)
	if err != nil {
		slog.Error("failed to get container host", "error", err)
		os.Exit(1)
	}
	_ = os.Setenv("DB_HOST", host)

	port, err := container.MappedPort(ctx, "5432")
	if err != nil {
		slog.Error("failed to get container port", "error", err)
		os.Exit(1)
	}
	_ = os.Setenv("DB_PORT", port.Port())

	env, err := backend.NewEnvironment()
	if err != nil {
		slog.Error("failed to load environment", "error", err)
		os.Exit(1)
	}

	migrationTool, err := database.NewMigrate(env.Pgx5Uri())
	if err != nil {
		slog.Error("failed to create migration tool", "error", err)
		os.Exit(1)
	}

	if err := migrationTool.Up(); err != nil {
		slog.Error("failed to run migrations", "error", err)
		migrationTool.Close()
		os.Exit(1)
	}
	migrationTool.Close()

	pool, err := pgxpool.New(ctx, env.PgxUri())
	if err != nil {
		slog.Error("failed to create pool", "error", err)
		os.Exit(1)
	}

	if err := pool.Ping(ctx); err != nil {
		slog.Error("failed to ping database", "error", err)
		os.Exit(1)
	}

	testDB := &TestDB{
		Pool:      pool,
		container: container,
	}

	cleanup := func() {
		pool.Close()
		_ = container.Terminate(ctx)
	}

	return testDB, cleanup
}

// NewTestDatabase creates a new Database instance with an isolated transaction.
// The transaction is automatically rolled back when the test completes.
func (db *TestDB) NewTestDatabase(t *testing.T) *database.Database {
	t.Helper()

	ctx := context.Background()
	tx, err := db.Pool.Begin(ctx)
	if err != nil {
		t.Fatalf("failed to begin transaction: %v", err)
	}

	t.Cleanup(func() {
		_ = tx.Rollback(ctx)
	})

	return database.NewDatabaseFromDBTX(tx)
}
