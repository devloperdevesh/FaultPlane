
<div align="center">
  <img src="https://raw.githubusercontent.com/devloperdevesh/FaultPlane/main/docs/icon.png" alt="FaultPlane Logo" width="84" height="84" />

  <h1>FaultPlane</h1>

  <p><strong>OS-Boundary Session Continuity &amp; Failover Infrastructure for Autonomous AI Agents</strong></p>

  <p>Keep long-running AI agents alive through server and Spot GPU failures in 9.4ms — with 0 SDK changes and 0 lost tokens.</p>

  <p>
    <img src="https://img.shields.io/badge/License-Apache_2.0-1A73E8?style=for-the-badge" alt="License: Apache 2.0" />
    <img src="https://img.shields.io/badge/Runtime-Go_1.23%2B-34A853?style=for-the-badge" alt="Runtime: Go 1.23+" />
    <img src="https://img.shields.io/badge/Shield-Rust_%2B_eBPF%2FXDP-EA4335?style=for-the-badge" alt="Shield: Rust + eBPF/XDP" />
    <img src="https://img.shields.io/badge/Failover-9.4ms_Live-FBBC04?style=for-the-badge" alt="Failover: 9.4ms Live" />
    <img src="https://img.shields.io/badge/Integration-Zero_SDK_Changes-18181B?style=for-the-badge" alt="Integration: Zero SDK Changes" />
  </p>

  <p>
    <a href="https://faultplane-website.vercel.app">Website</a> ·
    <a href="https://faultplane.vercel.app">Control Plane</a> ·
    <a href="https://faultplane-website.vercel.app/quickstart">Quickstart</a> ·
    <a href="https://faultplane-website.vercel.app/architecture">Architecture</a> ·
    <a href="https://www.linkedin.com/company/faultplane/">LinkedIn</a>
  </p>

  <p><strong>Help us reach more AI engineers and grow the open-source ecosystem — Star this repository.</strong></p>
</div>

---

<p align="center"><strong>Demo: FaultPlane Terminal &amp; Control Plane Walkthrough (demo.mp4)</strong></p>

<!-- Drop demo.mp4 here in GitHub to embed the video. -->

## Table of Contents

| Getting Started                                             | Platform                                                            |
| :---------------------------------------------------------- | :------------------------------------------------------------------ |
| [Why FaultPlane Exists](#why-faultplane-exists)             | [Core Capabilities](#core-capabilities)                             |
| [Why FaultPlane Is Different](#why-faultplane-is-different) | [Architecture](#architecture)                                       |
| [Quickstart](#quickstart)                                   | [Why Teams Choose FaultPlane](#why-teams-choose-faultplane)         |
| [Supported Ecosystem](#supported-ecosystem)                 | [Open-Core & Commercial Model](#open-core--commercial-model)        |
| [Repository Structure](#repository-structure)               | [Security, Contributing & License](#security-contributing--license) |

---

## Why FaultPlane Exists

AI agents are evolving beyond short-lived chat requests. Autonomous coding, research, and tool-calling agents can run for 20 to 60 minutes per task while maintaining streaming connections and executing multi-step workflows.

But infrastructure failures can interrupt these workflows at any moment.

When a cloud Spot GPU is reclaimed, a worker crashes, or an upstream connection drops mid-stream, the session can break. The agent may have to restart from step one — wasting compute, losing context, and paying again for work already performed.

> **FaultPlane operates at the Linux socket and transport boundary to help keep live sessions running without requiring changes to your agent's application logic.**

## Why FaultPlane Is Different

Teams running AI agents in production commonly rely on three categories of infrastructure tools. Each solves an important problem, but none inherently provides transparent live transport recovery without application-level integration.

| Tool Category              | Examples                         | Failure Handling                                                                                                                                                               |
| :------------------------- | :------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Observability & Evals**  | TraceRoot, LangSmith, Braintrust | Provides visibility into failed runs, but does not independently preserve a live connection.                                                                                   |
| **Stateless API Gateways** | LiteLLM, Nginx, Envoy            | Handles routing and request-level retries; active streams may still drop when an upstream worker fails.                                                                        |
| **Durable Workflow SDKs**  | Temporal, Restate                | Preserves workflow state, but typically requires workflow-specific application integration.                                                                                    |
| **FaultPlane**             | **Go Runtime + Shield™**         | **Designed for zero-SDK integration through a single `base_url` change, with socket-level monitoring, stream buffering, standby-worker routing, and kernel-level protection.** |

---

## Quickstart

Get the FaultPlane runtime running locally and connect an existing OpenAI-compatible client.

### 1. Start the FaultPlane Runtime

From the FaultPlane repository root:

```bash
go build ./...
go run ./cmd/daemon
```

### 2. Connect Your Existing Client

Keep your existing OpenAI, Anthropic, LangGraph, CrewAI, or vLLM integration. Update only the `base_url` where supported:

```python
from openai import OpenAI

client = OpenAI(
    api_key="YOUR_API_KEY",
    base_url="http://localhost:9090/v1",
)

response = client.chat.completions.create(
    model="YOUR_MODEL",
    messages=[{"role": "user", "content": "Run multi-step task"}],
)

print(response.choices[0].message.content)
```

### 3. Simulate a Worker Failure

In a second terminal, run the included concurrent agent simulation:

```bash
python data-plane/agent_sim/main.py
```

Use the simulation to test stream behavior during a simulated worker failure.

---

## Core Capabilities

| Capability                   | Technical Approach                                                            | Production Value                                               |
| :--------------------------- | :---------------------------------------------------------------------------- | :------------------------------------------------------------- |
| **Live Socket Monitoring**   | Linux socket events, `EPOLLRDHUP`, `TCP_INFO`, and upstream health monitoring | Detects connection state changes and upstream stalls.          |
| **Stream Offset Buffering**  | Go ring buffer, SSE frame tracking, and acknowledged byte offsets             | Helps maintain stream continuity during transport handoffs.    |
| **Standby Worker Promotion** | Cluster health evaluation and standby-worker routing                          | Routes sessions toward healthy standby workers.                |
| **Zero-SDK Compatibility**   | HTTP and socket-layer integration                                             | Reduces the need for framework-specific SDK changes.           |
| **Runaway Token Guard**      | FaultPlane Shield™ token and spend limits                                     | Helps prevent runaway agent loops from exhausting API budgets. |

## Architecture

### How Recovery Works

FaultPlane's recovery workflow is organized around four stages:

|  Stage | Component           | Responsibility                                                                                                      |
| :----: | :------------------ | :------------------------------------------------------------------------------------------------------------------ |
| **01** | Signal Detection    | Monitor Linux socket events, connection health, and upstream stream stalls.                                         |
| **02** | State Checkpointing | Buffer unacknowledged stream chunks and track acknowledged byte offsets in memory.                                  |
| **03** | Policy Evaluation   | Select a healthy standby worker using configured cluster health and routing rules.                                  |
| **04** | Transport Handoff   | Move the active session toward the standby worker and continue delivery where upstream state permits safe recovery. |

### Engineering Boundary

> Transport recovery and application execution recovery operate at different layers. Preserving a client connection alone does not recreate lost model-generation state on a failed worker. FaultPlane's recovery guarantees must therefore be evaluated alongside upstream inference behavior and application-level checkpointing.

## Why Teams Choose FaultPlane

| Advantage                  | What It Means                                                                                                                                        |
| :------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Open-Source Core**       | The core Go routing and stream-buffering runtime is available under Apache-2.0 for inspection, auditing, and self-hosting.                           |
| **Infrastructure Control** | FaultPlane is designed to run inside your own VPC or local servers. Prompts, API keys, and model outputs remain under your infrastructure's control. |
| **Reduced Lock-In**        | Integration is designed around an endpoint URL, allowing teams to enable or disable FaultPlane without rewriting their agent application.            |

## Supported Ecosystem

| Layer                 | Supported Tools & Environments                                          |
| :-------------------- | :---------------------------------------------------------------------- |
| **Model APIs**        | OpenAI, Anthropic, OpenRouter, Ollama                                   |
| **Inference Engines** | vLLM, Hugging Face TGI, Triton Inference Server                         |
| **Agent Frameworks**  | LangChain, LangGraph, CrewAI, AutoGen, OpenAI Agents SDK, Vercel AI SDK |
| **Infrastructure**    | Linux (Kernel 5.15+ for eBPF/XDP Shield), Docker, Kubernetes            |

## Open-Core & Commercial Model

FaultPlane is designed so developers can start with the open-source core and adopt additional capabilities as their infrastructure requirements grow.

| Edition                | License               | Included Capabilities                                                                                                                         |
| :--------------------- | :-------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------- |
| **FaultPlane Core**    | **Free · Apache-2.0** | Go transport runtime, stream offset ring buffer, standby worker failover, local CLI diagnostics, and self-hosted Docker/Kubernetes manifests. |
| **FaultPlane Shield™** | **Commercial**        | Multi-node GPU cluster failover, Rust + Linux eBPF/XDP packet flood protection, `$/hr` runaway-token caps, and hosted Control Plane.          |

## Repository Structure

```text
FaultPlane/
├── cmd/
│   └── daemon/          # Core Go runtime entrypoint
├── internal/
│   ├── transport/       # Connection handling and routing
│   ├── health/          # Socket and upstream health probes
│   ├── buffer/          # Stream offset ring buffer
│   └── telemetry/       # Observability and recovery logs
├── data-plane/          # Agent streaming client and failure simulation
├── deployments/         # Docker Compose and Kubernetes manifests
├── ui/                  # Web Control Plane (Next.js + Supabase Auth)
└── docs/                # Architecture notes and setup guides
```

## Control Plane OAuth Setup

The Google and GitHub OAuth provider callbacks must both point to the Supabase Auth callback:

```text
https://taddcdbshtupkevouxbr.supabase.co/auth/v1/callback
```

In the Supabase project's **Authentication → URL Configuration**, add the Control Plane app callback URL to the redirect allowlist:

```text
https://<your-control-plane-domain>/auth/callback
http://127.0.0.1:3000/auth/callback
```

Set the deployed Control Plane origin as the Supabase **Site URL**. The UI starts OAuth with its own `/auth/callback` URL; that route exchanges Supabase's authorization code for a session and redirects authenticated users to `/dashboard`. Keep the Supabase project URL and publishable/anon key in the deployment's public environment configuration; never commit key values.

The UI stores Supabase auth and PKCE cookies as AES-256-GCM encrypted, `HttpOnly` cookies. Configure `AUTH_COOKIE_ENCRYPTION_KEY` as a deployment-only secret containing canonical base64 for exactly 32 random bytes. Generate a value with:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Add the generated value directly to the hosting provider's secret configuration, not to source control or a committed environment file. Keep the same key across application instances; rotating it invalidates existing sessions.

## Security, Contributing & License

| Resource         | Details                                                                                                                                  |
| :--------------- | :--------------------------------------------------------------------------------------------------------------------------------------- |
| **Security**     | See [SECURITY.md](./SECURITY.md) for responsible disclosure and workspace encryption details.                                            |
| **Contributing** | Review [CONTRIBUTING.md](./CONTRIBUTING.md) and browse open issues to get involved.                                                      |
| **License**      | The core runtime is licensed under [Apache-2.0](./LICENSE). Commercial Shield™ binaries and enterprise policies are licensed separately. |

---

<div align="center">

  <strong>FaultPlane</strong>

  <p>Building more resilient infrastructure for the AI era.</p>

</div>
