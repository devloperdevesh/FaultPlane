package control

import (
	"context"
	"errors"
	"testing"
)

func TestOwnerScopedWorkflowOperationsHideOtherOwners(t *testing.T) {
	controller := NewController(nil, nil, nil)
	if _, err := controller.StartForOwner("user-a", "workflow-1", "owned"); err != nil {
		t.Fatalf("start workflow for owner: %v", err)
	}
	if err := controller.CreateCheckpointForOwner("user-a", "workflow-1", 1, []byte("owner-a")); err != nil {
		t.Fatalf("create checkpoint for owner: %v", err)
	}

	if _, err := controller.StartForOwner("user-b", "workflow-1", "probe"); !errors.Is(err, ErrWorkflowNotFound) {
		t.Fatalf("other owner workflow probe: got %v, want not found", err)
	}
	if err := controller.CreateCheckpointForOwner("user-b", "workflow-1", 2, []byte("owner-b")); !errors.Is(err, ErrWorkflowNotFound) {
		t.Fatalf("other owner checkpoint write: got %v, want not found", err)
	}
	if _, err := controller.RestoreCheckpointForOwner("user-b", "workflow-1"); !errors.Is(err, ErrWorkflowNotFound) {
		t.Fatalf("other owner checkpoint read: got %v, want not found", err)
	}
	if err := controller.RecoverContextForOwner(context.Background(), "user-b", "workflow-1"); !errors.Is(err, ErrWorkflowNotFound) {
		t.Fatalf("other owner recovery: got %v, want not found", err)
	}

	checkpoint, err := controller.RestoreCheckpointForOwner("user-a", "workflow-1")
	if err != nil {
		t.Fatalf("restore owner's checkpoint: %v", err)
	}
	if string(checkpoint.Payload) != "owner-a" {
		t.Fatalf("cross-owner write changed checkpoint payload: got %q", checkpoint.Payload)
	}
}
