.PHONY: all help install-tools migrate-up migrate-down migrate-version migrate-create migrate-drop migrate-force sqlc proto-gen proto-install server frontend

all: install-tools sqlc migrate-up

help:
	@echo "Available targets:"
	@echo "  all                Run install-tools, sqlc, migrate-up"
	@echo "  install-tools      Install required CLI tools (migrate, sqlc)"
	@echo "  migrate-up         Apply all pending migrations"
	@echo "  migrate-down       Revert all migrations"
	@echo "  migrate-down-1     Revert the last migration"
	@echo "  migrate-version    Print current migration version"
	@echo "  migrate-create     Create new migration (NAME=migration_name)"
	@echo "  migrate-drop       Drop all tables"
	@echo "  migrate-force      Force set version (VERSION=n)"
	@echo "  sqlc               Generate sqlc code"
	@echo "  proto-install      Install protobuf tools (Buf CLI + plugins)"
	@echo "  proto-gen          Generate all protobuf code (Go + TypeScript) via Buf"
	@echo "  server             Build and run the server (REST + gRPC)"
	@echo "  frontend           Install frontend dependencies"

install-tools:
	go install -tags 'pgx5' github.com/golang-migrate/migrate/v4/cmd/migrate@latest
	go install github.com/sqlc-dev/sqlc/cmd/sqlc@latest

proto-install:
	@echo "Installing Buf CLI (Go-based protoc alternative)..."
	go install github.com/bufbuild/buf/cmd/buf@latest
	@echo "Installing Go protobuf plugins..."
	go install google.golang.org/protobuf/cmd/protoc-gen-go@latest
	go install google.golang.org/grpc/cmd/protoc-gen-go-grpc@latest
	@echo "Installing protovalidate Go libraries..."
	go get buf.build/gen/go/bufbuild/protovalidate/protocolbuffers/go@latest
	go get buf.build/go/protovalidate@latest
	@echo "Installing frontend protobuf dependencies..."
	cd frontend && npm install @bufbuild/protobuf@^1 @connectrpc/connect@^1 @connectrpc/connect-web@^1
	cd frontend && npm install -D @bufbuild/protoc-gen-es@^1 @connectrpc/protoc-gen-connect-es@^1
	@echo ""
ifeq ($(OS),Windows_NT)
	@powershell -NoProfile -ExecutionPolicy Bypass -Command " \
		Write-Host 'Checking GOBIN in PATH...' -ForegroundColor Cyan; \
		$$gobin = Join-Path $$env:USERPROFILE 'go\bin'; \
		$$currentPath = [Environment]::GetEnvironmentVariable('Path', 'User'); \
		if ($$currentPath -notlike \"*$$gobin*\") { \
			Write-Host 'GOBIN is not in your PATH.' -ForegroundColor Yellow; \
			$$response = Read-Host 'Would you like to add $$gobin to PATH now? (y/n)'; \
			if ($$response -eq 'y' -or $$response -eq 'Y') { \
				$$newPath = $$currentPath + ';' + $$gobin; \
				[Environment]::SetEnvironmentVariable('Path', $$newPath, 'User'); \
				Write-Host 'Added to PATH successfully!' -ForegroundColor Green; \
				Write-Host 'Please restart your terminal for changes to take effect.' -ForegroundColor Cyan; \
			} else { \
				Write-Host 'Skipped. You can manually add it later:' -ForegroundColor Yellow; \
				Write-Host \"  Add '$$gobin' to your PATH environment variable\" -ForegroundColor Yellow; \
			} \
		} else { \
			Write-Host 'GOBIN is already in your PATH.' -ForegroundColor Green; \
		}"
else
	@bash -c ' \
		echo "Checking GOBIN in PATH..."; \
		gobin=$$(go env GOPATH)/bin; \
		if [[ ":$$PATH:" != *":$$gobin:"* ]]; then \
			echo "GOBIN ($$gobin) is not in your PATH."; \
			read -p "Would you like to add it to your PATH now? (y/n) " response; \
			if [[ "$$response" =~ ^[Yy]$$ ]]; then \
				shell=$$(basename $$SHELL); \
				if [[ "$$shell" == "zsh" ]]; then \
					config_file=$$HOME/.zshrc; \
				elif [[ "$$shell" == "bash" ]]; then \
					config_file=$$HOME/.bashrc; \
				else \
					config_file=$$HOME/.profile; \
				fi; \
				echo "" >> $$config_file; \
				echo "# Added by Winston proto-install" >> $$config_file; \
				echo "export PATH=\"\$$PATH:$$gobin\"" >> $$config_file; \
				echo "Added to $$config_file successfully!"; \
				echo "Please restart your terminal or run: source $$config_file"; \
			else \
				echo "Skipped. You can manually add it later:"; \
				echo "  Add export PATH=\"\$$PATH:$$gobin\" to your ~/.bashrc or ~/.zshrc"; \
			fi; \
		else \
			echo "GOBIN is already in your PATH."; \
		fi'
endif

proto-gen:
	@echo "Updating Buf dependencies..."
	@cd proto && buf dep update
	@echo "Generating protobuf code with Buf..."
ifeq ($(OS),Windows_NT)
	@if not exist backend\grpc\generated md backend\grpc\generated
	@if not exist frontend\src\shared\grpc_gen md frontend\src\shared\grpc_gen
	@powershell -Command "$$env:PATH='$(CURDIR)\frontend\node_modules\.bin;'+$$env:PATH; buf generate"
else
	@mkdir -p backend/grpc/generated frontend/src/shared/grpc_gen
	@PATH="$(PWD)/frontend/node_modules/.bin:$$PATH" buf generate
endif

migrate-up:
	go run ./backend/cmd/migrate up

migrate-down:
	go run ./backend/cmd/migrate down

migrate-down-1:
	go run ./backend/cmd/migrate down 1

migrate-version:
	go run ./backend/cmd/migrate version

migrate-create:
ifndef NAME
	$(error NAME is required. Usage: make migrate-create NAME=migration_name)
endif
	go run ./backend/cmd/migrate create $(NAME)

migrate-drop:
	go run ./backend/cmd/migrate drop

migrate-force:
ifndef VERSION
	$(error VERSION is required. Usage: make migrate-force VERSION=1)
endif
	go run ./backend/cmd/migrate force $(VERSION)

sqlc:
	go run ./backend/cmd/sqlc

server:
	@echo "Building server..."
	go build -o bin/server.exe ./cmd/server
	@echo "Starting Winston server (REST API: :8080, gRPC: :50051)..."
	./bin/server.exe

frontend:
	@echo "Installing frontend dependencies..."
	cd frontend && npm install

