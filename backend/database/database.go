package database

import (
	"context"
	"winston/backend"
	"winston/backend/database/generated"

	"github.com/jackc/pgx/v5/pgxpool"
)

type DatabaseInterface interface {
	StreamsInterface
	RecordingsInterface

	Pool() *pgxpool.Pool
}

type Database struct {
	db   *generated.Queries
	pool *pgxpool.Pool
}

func (d *Database) Pool() *pgxpool.Pool {
	return d.pool
}

var _ DatabaseInterface = (*Database)(nil)

func NewDatabase(ctx context.Context, env backend.Environment) (*Database, error) {
	return NewDatabaseFromDSN(ctx, env.PgxUri())
}

func NewDatabaseFromDSN(ctx context.Context, dsn string) (*Database, error) {
	pool, err := pgxpool.New(ctx, dsn)
	if err != nil {
		return nil, err
	}

	return &Database{
		db:   generated.New(pool),
		pool: pool,
	}, nil
}

func NewDatabaseFromDBTX(dbtx generated.DBTX) *Database {
	return &Database{
		db: generated.New(dbtx),
	}
}
