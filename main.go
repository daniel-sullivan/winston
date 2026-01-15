package main

import (
	"log/slog"
	"os"
	"winston/cmd/nvr-server"
)

func main() {
	if err := nvrserver.Run(); err != nil {
		slog.Error("nvr server failed", slog.String("error", err.Error()))
		os.Exit(1)
	}
}
