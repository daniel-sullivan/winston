package supervisor

import (
	"bytes"
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"
)

// Go2RTCClientImpl wraps the actual go2rtc client
type Go2RTCClientImpl struct {
	apiURL string
	client *http.Client
}

// NewGo2RTCClient creates a new go2rtc client wrapper
func NewGo2RTCClient(apiURL string) (Go2RTCClient, error) {
	return &Go2RTCClientImpl{
		apiURL: apiURL,
		client: &http.Client{},
	}, nil
}

// UpdateConfig sends the full stream configuration to go2rtc
// The config format is: map[streamName][]rtspURLs
// where rtspURLs are ordered by priority (highest quality first)
func (g *Go2RTCClientImpl) UpdateConfig(config map[string][]string) error {
	// Build the streams configuration in go2rtc format
	payload := map[string]interface{}{
		"streams": config,
	}

	jsonData, err := json.Marshal(payload)
	if err != nil {
		return fmt.Errorf("failed to marshal config: %w", err)
	}

	// PATCH /api/config with the streams configuration
	req, err := http.NewRequest("PATCH", g.apiURL+"/api/config", bytes.NewBuffer(jsonData))
	if err != nil {
		return fmt.Errorf("failed to create request: %w", err)
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := g.client.Do(req)
	if err != nil {
		return fmt.Errorf("failed to update go2rtc config: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("go2rtc returned status %d", resp.StatusCode)
	}

	slog.Info("updated go2rtc configuration", "stream_count", len(config))
	return nil
}

// Reload triggers go2rtc to reload its configuration
func (g *Go2RTCClientImpl) Reload() error {
	// POST /api/restart to reload
	resp, err := g.client.Post(g.apiURL+"/api/restart", "application/json", nil)
	if err != nil {
		return fmt.Errorf("failed to reload go2rtc: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("go2rtc reload returned status %d", resp.StatusCode)
	}

	slog.Info("reloaded go2rtc configuration")
	return nil
}

// MockGo2RTCClient is a mock implementation for testing
type MockGo2RTCClient struct {
	UpdateConfigFunc func(config map[string][]string) error
	ReloadFunc       func() error
	ConfigHistory    []map[string][]string
}

// NewMockGo2RTCClient creates a new mock client
func NewMockGo2RTCClient() *MockGo2RTCClient {
	return &MockGo2RTCClient{
		ConfigHistory: make([]map[string][]string, 0),
	}
}

func (m *MockGo2RTCClient) UpdateConfig(config map[string][]string) error {
	// Record the config update
	configCopy := make(map[string][]string)
	for k, v := range config {
		urlsCopy := make([]string, len(v))
		copy(urlsCopy, v)
		configCopy[k] = urlsCopy
	}
	m.ConfigHistory = append(m.ConfigHistory, configCopy)

	if m.UpdateConfigFunc != nil {
		return m.UpdateConfigFunc(config)
	}
	return nil
}

func (m *MockGo2RTCClient) Reload() error {
	if m.ReloadFunc != nil {
		return m.ReloadFunc()
	}
	return nil
}

// GetLastConfig returns the most recent configuration sent to UpdateConfig
func (m *MockGo2RTCClient) GetLastConfig() map[string][]string {
	if len(m.ConfigHistory) == 0 {
		return nil
	}
	return m.ConfigHistory[len(m.ConfigHistory)-1]
}

// GetConfigUpdateCount returns how many times UpdateConfig was called
func (m *MockGo2RTCClient) GetConfigUpdateCount() int {
	return len(m.ConfigHistory)
}
