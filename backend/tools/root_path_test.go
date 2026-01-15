package tools_test

import (
	"fmt"
	"path/filepath"
	"testing"
	"winston/backend/tools"

	"github.com/stretchr/testify/assert"
)

func TestRootPath(t *testing.T) {
	root := tools.RootPath()
	t.Logf("resolved root path: %s\n", root)

	// check that we have what *looks like* the winston folder structure under the path
	expectedSubFolders := []string{"backend", "frontend", "scripts"}
	for _, folder := range expectedSubFolders {
		assert.DirExists(t, filepath.Join(root, folder), fmt.Sprintf("Expected folder '%s' not found in root path", folder))
	}
}
