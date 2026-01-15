# Winston Project Configuration

## Repository Structure

```
winston/
├── backend/
│   ├── database/
│   │   ├── database.go          # Database connection and initialization
│   │   ├── sqlc.yml             # SQLC configuration
│   │   ├── migrations/          # SQL migration files (golang-migrate format)
│   │   ├── models/              # SQLC generated code (DO NOT EDIT)
│   │   ├── queries/             # SQL query definitions for SQLC
│   │   └── tests/               # Database integration tests
│   └── tools/
│       ├── env.go               # Environment configuration
│       ├── migrations.go        # Migration helpers (cross-platform)
│       ├── migrate/             # Migration CLI tool
│       └── sqlc/                # SQLC wrapper tool
├── Makefile                     # Build and development commands
├── docker-compose.yml           # Local development services
└── go.mod                       # Go module definition
```

## Database Layer

### SQLC Code Generation

Queries are defined in `backend/database/queries/*.sql` and code is generated via SQLC.

**Query return types:**
- Use `:one` for INSERT/UPDATE with RETURNING clause (returns the entity)
- Use `:many` for SELECT returning multiple rows
- Use `:exec` for DELETE or statements without return values

**Example query patterns:**
```sql
-- name: CreateStream :one
INSERT INTO streams (name)
VALUES (sqlc.arg(name)) RETURNING sqlc.embed(streams);

-- name: GetStreams :many
SELECT sqlc.embed(streams), sqlc.embed(sub_streams)
FROM streams
    LEFT JOIN sub_streams ON streams.id = sub_streams.parent_stream_id;

-- name: DeleteStream :exec
DELETE FROM streams WHERE id = sqlc.arg(id);
```

**Regenerate code after query changes:**
```bash
make sqlc
```

### Migrations

Migrations use golang-migrate with paired up/down files:
- Format: `XXXXXX_description.up.sql` and `XXXXXX_description.down.sql`
- Location: `backend/database/migrations/`

**Programmatic migration helpers** (in `backend/tools/migrations.go`):
```go
// Create a migrate instance (handles cross-platform path conversion)
tools.NewMigrate(migrationsPath, dsn) (*migrate.Migrate, error)

// Run all pending migrations (used in tests)
tools.RunMigrationsUp(migrationsPath, dsn) error
```

**CLI Commands:**
```bash
make migrate-up          # Apply all pending migrations
make migrate-down        # Revert all migrations
make migrate-down-1      # Revert last migration
make migrate-create NAME=foo  # Create new migration pair
make migrate-version     # Show current version
```

### Database Constructors

The `Database` struct wraps SQLC's `Queries` and provides multiple constructors:

```go
// Production: uses Environment config
NewDatabase(ctx, env) (*Database, error)

// Direct DSN connection
NewDatabaseFromDSN(ctx, dsn) (*Database, error)

// From existing connection/transaction (for testing)
NewDatabaseFromDBTX(dbtx) *Database
```

## Testing Patterns

### Database Integration Tests

Tests are located in `backend/database/tests/` and follow these patterns:

**Test file naming:** Match query files - `queries/streams.sql` → `tests/streams_test.go`

**TestMain setup:**
1. Start PostgreSQL 18 testcontainer
2. Run migrations using golang-migrate
3. Create connection pool for test use

**Transaction isolation:**
- Each test gets its own transaction via `NewTestContext(t)`
- Transaction is rolled back on `Cleanup()` - no data persists between tests
- Tests use `database.NewDatabaseFromDBTX(tx)` for isolation

**Test organization:**
- Use testify (`assert`/`require`) for assertions
- Nest tests by concern using `t.Run()`
- Group by entity: `TestStream`, `TestSubStream`, etc.

**Example structure:**
```go
func TestStream(t *testing.T) {
    t.Run("can create", func(t *testing.T) {
        tc := NewTestContext(t)
        defer tc.Cleanup()

        result, err := tc.DB.CreateStream(tc.Ctx, "Test")
        require.NoError(t, err)
        assert.Equal(t, "Test", result.Stream.Name)
    })

    t.Run("can delete", func(t *testing.T) {
        // ...
    })
}
```

**Important rules:**
- NO raw SQL in test cases - use only generated Database methods
- Each subtest creates its own `TestContext` for isolation
- Use `require` for errors that should stop the test
- Use `assert` for value comparisons

### Running Tests

```bash
# Run all database tests (requires Docker for testcontainers)
go test ./backend/database/tests/...

# Run specific test
go test ./backend/database/tests/... -run TestStream

# Verbose output
go test -v ./backend/database/tests/...
```

## Code Style

### Logging

**Use `log/slog` for all logging.** Do not use `fmt.Printf`, `fmt.Fprintf(os.Stderr, ...)`, or the `log` package.

```go
// Errors - use structured logging with error field
slog.Error("failed to create resource", "error", err)
slog.Error("validation failed", "field", "name", "error", err)

// Warnings
slog.Warn("configuration not found, using defaults")

// Info - for successful operations and status
slog.Info("migration completed successfully", "command", cmd)
slog.Info("server started", "port", 8080)

// Debug - for development troubleshooting
slog.Debug("processing request", "id", requestID)
```

**Guidelines:**
- Use `slog.Error` + `os.Exit(1)` instead of `log.Fatal`
- Always include `"error", err` as the last key-value pair for error logs
- Use structured key-value pairs, not formatted strings
- Keep messages lowercase and concise

### Go Conventions

- Use standard Go formatting (`gofmt`)
- Error handling: return errors, don't panic
- Context: pass `context.Context` as first parameter
- Naming: follow Go conventions (CamelCase exports, camelCase private)

### Database Code

- Never modify files in `backend/database/models/` - they are generated
- All queries go in `backend/database/queries/*.sql`
- Use `sqlc.arg()` for parameters, `sqlc.embed()` for returning full structs
- Migrations must be reversible (provide both up and down)

### Testing

- Use testify for assertions
- Organize tests by concern with `t.Run()`
- Test file per query file
- No test pollution - each test isolated via transactions

## Dependencies

Key dependencies:
- `github.com/jackc/pgx/v5` - PostgreSQL driver
- `github.com/golang-migrate/migrate/v4` - Database migrations
- `github.com/testcontainers/testcontainers-go` - Container-based testing
- `github.com/stretchr/testify` - Test assertions
- `github.com/joho/godotenv` - Environment loading

## Environment

Required environment variables (via `.env` file):
- `WINSTON_DB_DSN` - PostgreSQL connection string

## Make Commands

```bash
make sqlc              # Generate SQLC code
make migrate-up        # Apply migrations
make migrate-down      # Revert migrations
make migrate-down-1    # Revert last migration
make migrate-create    # Create new migration (NAME=xxx)
make migrate-version   # Show migration version
make migrate-drop      # Drop all tables
make migrate-force     # Force set version (VERSION=xxx)
```
