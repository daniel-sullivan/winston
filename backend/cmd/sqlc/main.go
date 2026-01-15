package main

import (
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"winston/backend/tools"
)

func main() {
	sqlcDir := filepath.Join(tools.RootPath(), "backend", "database")
	configPath := filepath.Join(sqlcDir, "sqlc.yml")

	if _, err := os.Stat(configPath); os.IsNotExist(err) {
		log.Fatalf("sqlc.yml not found at %s", configPath)
	}

	cmd := exec.Command("sqlc", "generate", "-f", configPath)
	cmd.Dir = sqlcDir
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr

	if err := cmd.Run(); err != nil {
		if exitErr, ok := err.(*exec.ExitError); ok {
			os.Exit(exitErr.ExitCode())
		}
		log.Fatalf("failed to run sqlc: %v", err)
	}

	fmt.Println("sqlc generate completed successfully")
}
