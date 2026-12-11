package dma

import (
	"errors"
	"sync/atomic"
)

var ErrChannelClosed = errors.New("pcie dma channel is closed")

// BypassChannel provides low-latency PCIe DMA channel bypass for Hivemind context caching.
type BypassChannel struct {
	id     string
	active atomic.Bool
	bytes  atomic.Uint64
}

// NewBypassChannel initializes a new PCIe DMA bypass channel.
func NewBypassChannel(id string) *BypassChannel {
	ch := &BypassChannel{id: id}
	ch.active.Store(true)
	return ch
}

// WriteContext writes context bytes directly through the bypass channel.
func (c *BypassChannel) WriteContext(payload []byte) (int, error) {
	if !c.active.Load() {
		return 0, ErrChannelClosed
	}
	c.bytes.Add(uint64(len(payload)))
	return len(payload), nil
}

// Close closes the DMA bypass channel.
func (c *BypassChannel) Close() {
	c.active.Store(false)
}
