package models

import (
	"fmt"

	"github.com/google/uuid"
)

func UuidToBytes(uuid uuid.UUID, out *[]byte) {
	copy(*out, uuid[:])
}

func BytesToUuid(in []byte) (uuid.UUID, error) {
	if len(in) != 16 {
		return uuid.UUID{}, fmt.Errorf("invalid UUID bytes length: expected 16, got %d", len(in))
	}
	var u uuid.UUID
	copy(u[:], in)
	return u, nil
}

func BytesToUUIDNoCheck(in []byte) uuid.UUID {
	u, _ := BytesToUuid(in)
	return u
}
