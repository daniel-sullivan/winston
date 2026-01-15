package main

import (
	"context"
	"log"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"winston/backend"
	"winston/backend/database"
	grpcServer "winston/backend/grpc"
	frontend "winston/backend/grpc/generated/frontend"
	"winston/backend/winston/stream"
	"winston/backend/winston/supervisor"

	"github.com/improbable-eng/grpc-web/go/grpcweb"
	"google.golang.org/grpc"
	"google.golang.org/grpc/reflection"
)

func main() {
	// Load environment
	env, err := backend.NewEnvironment()
	if err != nil {
		log.Fatalf("Failed to load environment: %v", err)
	}

	// Initialize database
	ctx := context.Background()
	baseDB, err := database.NewDatabase(ctx, *env)
	if err != nil {
		log.Fatalf("Failed to initialize database: %v", err)
	}

	// Create go2rtc client
	go2rtcClient, err := supervisor.NewGo2RTCClient(env.Go2RTCUrl())
	if err != nil {
		log.Fatalf("Failed to create go2rtc client: %v", err)
	}

	// Create FFmpeg implementation for stream processing and recording
	ffmpeg := stream.NewFFmpeg()

	// Create and start supervisor
	sup := supervisor.NewSupervisor(supervisor.Config{
		RecordingsDir: env.RecordingsDir(),
		RetentionDays: env.RetentionDays(),
		Go2RTCClient:  go2rtcClient,
		Database:      baseDB,
		FFmpeg:        ffmpeg,
	})

	if err := sup.Start(ctx); err != nil {
		log.Fatalf("Failed to start supervisor: %v", err)
	}

	// Wrap database with hooks to trigger supervisor on mutations
	db := database.NewDatabaseWithHooks(baseDB, sup.OnStreamMutated)

	// Create gRPC server
	s := grpc.NewServer()
	streamingService := grpcServer.NewStreamingServer(db, ffmpeg)
	frontend.RegisterStreamingServiceServer(s, streamingService)
	reflection.Register(s)

	// Create gRPC-Web wrapper
	wrappedGrpc := grpcweb.WrapServer(s)

	// Create combined HTTP handler
	mux := http.NewServeMux()

	// Handle gRPC-Web requests (usually start with /winston.frontend.StreamingService/)
	mux.Handle("/winston.frontend.StreamingService/", wrappedGrpc)

	// Serve recorded video files
	// Videos are accessed via /recordings/{path} where {path} matches the database file_path
	recordingsFS := http.FileServer(http.Dir(env.RecordingsDir()))
	mux.Handle("/recordings/", http.StripPrefix("/recordings/", recordingsFS))

	// Setup graceful shutdown
	sigChan := make(chan os.Signal, 1)
	signal.Notify(sigChan, os.Interrupt, syscall.SIGTERM)

	// Start HTTP server in a goroutine
	httpServer := &http.Server{
		Addr:    ":8090",
		Handler: mux,
	}

	go func() {
		slog.Info("starting server", "port", 8090)
		if err := httpServer.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("Failed to serve: %v", err)
		}
	}()

	// Wait for shutdown signal
	<-sigChan
	slog.Info("shutdown signal received, stopping server")

	// Graceful shutdown
	if err := sup.Stop(); err != nil {
		slog.Error("error stopping supervisor", "error", err)
	}

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*1000000000)
	defer cancel()
	if err := httpServer.Shutdown(shutdownCtx); err != nil {
		slog.Error("error shutting down HTTP server", "error", err)
	}

	slog.Info("server stopped")
}
