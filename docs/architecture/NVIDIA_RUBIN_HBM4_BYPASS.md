# NVIDIA Rubin HBM4 Interconnect Splicing Core

## Overview
Sub-kernel transport boundary splicing subsystem within the FaultPlane Go daemon and C-based eBPF engine to shield hardware connection drops under a sub-2ms threshold.

## Architecture
- **PCIe DMA Bypass**: Intercepts data byte streams at the raw hardware card boundary, bypassing standard Linux userspace network allocation layers.
- **Lock-Free Pointer Swaps**: Uses atomic Compare-And-Swap (CAS) bit loops to hot-swap active file descriptors asynchronously with 0% volatile context loss.
- **Intel MPK Compliance**: Enforces cross-tenant data fencing rules at the silicon level.
