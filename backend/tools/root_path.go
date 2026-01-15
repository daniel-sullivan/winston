package tools

import (
	"path/filepath"
	"runtime"
)

// RootPath returns the root path of the project (above the backend directory)
func RootPath() string {
	_, filename, _, _ := runtime.Caller(0)
	return filepath.Dir(filepath.Join(filename, "..", ".."))
}
