package telemetry

import "time"

type RuntimeMetrics struct {
	Requests         uint64   `json:"requests"`
	Workers          uint64   `json:"workers"`
	Recoveries       uint64   `json:"recoveries"`
	Checkpoints      uint64   `json:"checkpoints"`
	ActiveSessions   uint64   `json:"active_sessions"`
	CheckpointsTotal uint64   `json:"checkpoints_total"`
	FailoversTotal   uint64   `json:"failovers_total"`
	LastFailoverMs   *float64 `json:"last_failover_ms"`

	TotalLatencyMs uint64 `json:"total_latency_ms"`
	LatencySamples uint64 `json:"latency_samples"`

	CPU    float64 `json:"cpu"`
	Memory float64 `json:"memory"`

	UpdatedAt time.Time `json:"updated_at"`
}

func (m RuntimeMetrics) AverageLatency() float64 {
	if m.LatencySamples == 0 {
		return 0
	}

	return float64(m.TotalLatencyMs) / float64(m.LatencySamples)
}
