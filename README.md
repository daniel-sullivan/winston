# Winston NVR System

## Prerequisites

- Go 1.21+
- Docker & Docker Compose
- Make

## Windows Environment Setup

### Option 1: PowerShell Script (Recommended)

Run the setup script in an elevated PowerShell terminal:
```powershell
.\scripts\setup-windows.ps1
```

### Option 2: Manual Installation

1. **Install Chocolatey** (if not already installed):
   ```powershell
   Set-ExecutionPolicy Bypass -Scope Process -Force
   [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072
   iex ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))
   ```

2. **Install required tools**:
   ```powershell
   choco install golang docker-desktop make -y
   ```

3. **Restart your terminal** to refresh PATH, then verify:
   ```powershell
   go version
   make --version
   docker --version
   ```

## Setup

1. Copy `.env.example` to `.env` and configure your database connection:
   ```
   WINSTON_DB_DSN=pgx://winston:winston@localhost:5440/winston?sslmode=disable
   ```

2. Install CLI tools:
   ```
   make install-tools
   ```

3. Start the services:
   ```
   docker-compose up -d
   ```

4. Run database migrations:
   ```
   make migrate-up
   ```

## Development

### Available Make Targets

Run `make help` to see all available targets:

```
make install-tools      # Install required CLI tools (migrate, sqlc)
make migrate-up         # Apply all pending migrations
make migrate-down       # Revert all migrations
make migrate-down-1     # Revert the last migration
make migrate-version    # Print current migration version
make migrate-create NAME=foo  # Create new migration
make migrate-drop       # Drop all tables
make migrate-force VERSION=n  # Force set version
make sqlc               # Generate sqlc code
```

### Database Migrations

Create a new migration:
```
make migrate-create NAME=add_users_table
```

This creates two files in `backend/database/migrations/`:
- `000002_add_users_table.up.sql`
- `000002_add_users_table.down.sql`

### Code Generation

After modifying SQL queries in `backend/database/queries/`, regenerate the Go code:
```
make sqlc
```

Generated code is output to `backend/database/models/`.
