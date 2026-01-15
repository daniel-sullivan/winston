package grpc

import (
	"sync"

	"buf.build/go/protovalidate"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
	"google.golang.org/protobuf/proto"
)

// Global validator instance (initialized once)
var (
	validator     protovalidate.Validator
	validatorOnce sync.Once
	validatorErr  error
)

// GetValidator returns a singleton protovalidate validator
func GetValidator() (protovalidate.Validator, error) {
	validatorOnce.Do(func() {
		validator, validatorErr = protovalidate.New()
	})
	return validator, validatorErr
}

// ValidateMessage validates a protobuf message using protovalidate constraints
// Returns a gRPC status error with code InvalidArgument if validation fails
func ValidateMessage(msg proto.Message) error {
	v, err := GetValidator()
	if err != nil {
		return status.Errorf(codes.Internal, "failed to initialize validator: %v", err)
	}

	if err := v.Validate(msg); err != nil {
		return status.Errorf(codes.InvalidArgument, "validation failed: %v", err)
	}

	return nil
}
