package main

import (
	"bytes"
	"context"
	"encoding/json"
	"flag"
	"fmt"
	"net/http"
	"os"
	"time"

	"github.com/devloperdevesh/FaultPlane/data-plane/agent_sim/simulator"
)

func main() {
	daemonURL := flag.String("daemon-url", "http://127.0.0.1:8080", "local FaultPlane daemon URL")
	flag.Parse()

	if err := run(*daemonURL); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run(daemonURL string) error {
	fmt.Println("=== AgentMesh Recovery Demo ===")

	agent := simulator.NewAgent("demo-agent")

	agent.ExecuteStep()
	agent.ExecuteStep()

	agent.CreateCheckpoint()
	if err := reportEvent(daemonURL, "demo-agent", map[string]any{
		"type":        "checkpoint_recorded",
		"workflow_id": agent.Workflow.ID,
		"step":        agent.Checkpoint,
	}); err != nil {
		return fmt.Errorf("report checkpoint to daemon: %w", err)
	}

	agent.ExecuteStep()

	agent.Crash()

	recoveryStarted := time.Now()
	agent.Recover()
	recoveryMS := float64(time.Since(recoveryStarted).Microseconds()) / 1000
	if err := reportEvent(daemonURL, "demo-agent", map[string]any{
		"type":        "recovery_completed",
		"workflow_id": agent.Workflow.ID,
		"duration_ms": recoveryMS,
	}); err != nil {
		return fmt.Errorf("report recovery to daemon: %w", err)
	}

	agent.ExecuteStep()

	fmt.Println("=== Workflow Completed ===")
	return nil
}

func reportEvent(daemonURL, sessionID string, event map[string]any) error {
	body, err := json.Marshal(event)
	if err != nil {
		return fmt.Errorf("encode telemetry event: %w", err)
	}

	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	request, err := http.NewRequestWithContext(
		ctx,
		http.MethodPost,
		daemonURL+"/api/demo/telemetry",
		bytes.NewReader(body),
	)
	if err != nil {
		return fmt.Errorf("create telemetry request: %w", err)
	}
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("X-FaultPlane-Session-ID", sessionID)

	response, err := http.DefaultClient.Do(request)
	if err != nil {
		return fmt.Errorf("connect to daemon: %w", err)
	}
	statusCode := response.StatusCode
	closeErr := response.Body.Close()
	if statusCode != http.StatusAccepted {
		if closeErr != nil {
			return fmt.Errorf("daemon returned HTTP %d; close response body: %w", statusCode, closeErr)
		}
		return fmt.Errorf("daemon returned HTTP %d", statusCode)
	}
	if closeErr != nil {
		return fmt.Errorf("close daemon response body: %w", closeErr)
	}
	return nil
}
