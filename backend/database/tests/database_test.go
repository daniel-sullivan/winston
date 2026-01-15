package database_test

import (
	"os"
	"testing"

	"winston/backend/database"
	testutil "winston/backend/testing"
)

var testDB *testutil.TestDB

func TestMain(m *testing.M) {
	var cleanup func()
	testDB, cleanup = testutil.SetupTestDB()
	defer cleanup()

	os.Exit(m.Run())
}

func NewTestDatabaseTx(t *testing.T) *database.Database {
	return testDB.NewTestDatabase(t)
}
