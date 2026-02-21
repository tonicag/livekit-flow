# LiveKit Flow

**A plug-and-play, open-source alternative to [Vapi.ai](https://vapi.ai) — built on [LiveKit](https://livekit.io).**

Design voice AI agent workflows visually, export as JSON, and run them as real-time phone/web agents powered by LiveKit's infrastructure. No vendor lock-in, no per-minute fees beyond your own LLM/TTS/STT costs.

> Think of it as **React Flow meets voice AI** — drag nodes, draw edges, configure routing logic, hit "Test Call", and talk to your agent.

---

## Why LiveKit Flow?

| | Vapi.ai | LiveKit Flow |
|---|---------|-------------|
| **Pricing** | Per-minute usage fees | Self-hosted, pay only for your own LLM/TTS/STT |
| **Lock-in** | Proprietary platform | Open-source, runs on your infrastructure |
| **Customization** | Limited to their API | Full source code — extend anything |
| **Models** | Their supported models | Any model via LiveKit's inference gateway |
| **Visual Builder** | Web dashboard | React Flow canvas with real-time preview |
| **Multi-agent** | Single agent per call | Multi-node workflows with routing & handoffs |

---

## How It Works

```
┌─────────────┐     ┌──────────────┐     ┌─────────────────┐
│   Frontend   │────▶│  Node.js API │────▶│  Python Agent   │
│  React Flow  │     │   Express    │     │  LiveKit SDK    │
│  Canvas UI   │     │  REST + WS   │     │  Agent Factory  │
└─────────────┘     └──────────────┘     └─────────────────┘
       │                    │                      │
       │  Design workflow   │  Dispatch agent      │  Run multi-agent
       │  visually          │  to LiveKit room     │  voice workflow
       ▼                    ▼                      ▼
  JSON workflow ──────▶ Room + Token ──────▶ Live voice call
```

1. **Design** — Build your agent workflow on a visual canvas. Add conversation nodes, API calls, tool executions, routing conditions.
2. **Export** — The canvas exports to a portable JSON workflow definition.
3. **Call** — Hit "Test Call" and the system creates a LiveKit room, dispatches your Python agent, and connects you via WebRTC.
4. **Talk** — The agent follows your workflow: greets the caller, routes based on rules or AI decisions, calls tools, hands off between agents, and ends the call.

---

## Quick Start

### Prerequisites

- **Python 3.11+** with `uv` package manager
- **Node.js 18+** with `npm`
- **LiveKit Cloud account** (free tier available) — [sign up here](https://cloud.livekit.io)

### 1. Clone & Install

```bash
git clone https://github.com/your-username/livekit-flow.git
cd livekit-flow

# Python agent
cd backend/agent
uv venv && uv pip install -e ".[dev]"
cd ../..

# Node.js API
cd backend/api
npm install
cd ../..

# Frontend
cd frontend
npm install
cd ..
```

### 2. Configure

Copy the example env files and add your LiveKit credentials:

```bash
cp backend/agent/.env.example backend/agent/.env.local
cp backend/api/.env.example backend/api/.env
```

Edit both files with your LiveKit Cloud credentials (found at [cloud.livekit.io](https://cloud.livekit.io) → Settings → Keys):

```env
LIVEKIT_API_KEY=your_api_key
LIVEKIT_API_SECRET=your_api_secret
LIVEKIT_URL=wss://your-project.livekit.cloud
```

No separate OpenAI, Deepgram, or Cartesia API keys needed — LiveKit Flow uses the [LiveKit inference gateway](https://docs.livekit.io/agents/integrations/) which routes to all providers through your LiveKit account.

### 3. Run

Open three terminals:

```bash
# Terminal 1: Python agent (must run from backend/agent/)
cd backend/agent
.venv/bin/python entrypoint.py dev

# Terminal 2: Node.js API
cd backend/api
npm run dev

# Terminal 3: Frontend
cd frontend
npm run dev
```

Open **http://localhost:5173** and start building.

---

## Architecture

```
livekit-flow/
├── frontend/                   # React + React Flow + Tailwind (port 5173)
│   ├── src/
│   │   ├── components/builder/ # Canvas, nodes, edges, config panels
│   │   ├── components/testing/ # Test call modal (WebRTC)
│   │   ├── hooks/              # Zustand store, graph import/export
│   │   └── lib/                # Schema, validation, model catalog
│   └── vite.config.ts          # Proxies /api → localhost:3001
│
├── backend/
│   ├── api/                    # Express server (port 3001)
│   │   └── src/
│   │       ├── routes/         # /api/workflows, /api/calls
│   │       └── lib/            # LiveKit SDK, file storage
│   │
│   └── agent/                  # Python LiveKit agent
│       └── core/
│           ├── graph.py        # Workflow JSON parser (dataclasses)
│           ├── agent_factory.py # Builds Agent instances from nodes
│           ├── model_factory.py # Provider/model string builder
│           ├── tool_factory.py  # Dynamic function_tool() creation
│           ├── condition_engine.py # Rule evaluation engine
│           └── session_state.py   # Shared state + template resolution
│
├── workflows/                  # Saved workflow JSON files
└── examples/                   # Curated example workflows
```

### Node Types

| Type | Purpose | Example |
|------|---------|---------|
| **Conversation** | Agent with instructions, tools, parameter extraction | Greeting agent, billing specialist |
| **Tool Call** | Executes a predefined webhook tool | Fetch order status |
| **API Request** | Makes arbitrary HTTP requests | Call external API |
| **End Call** | Closing message + disconnect | Thank you & hang up |
| **Global** | Trigger reachable from any conversation node | "I want to speak to a manager" |

### Edge Types (Routing)

| Type | How it works |
|------|-------------|
| **AI** | LLM decides when the condition is met (e.g., "The customer's issue is resolved") |
| **Rule** | Deterministic check on parameters/variables (e.g., `issue_type == "billing"`) |
| **Always** | Auto-advance immediately (used after tool calls) |

### Supported Models

LiveKit Flow supports all models available through LiveKit's inference gateway:

**STT:** Deepgram (Nova 3, Nova 2, Flux), Cartesia, AssemblyAI, ElevenLabs
**LLM:** OpenAI (GPT-4.1, GPT-5), Google (Gemini 2/3), DeepSeek, MoonShot AI
**TTS:** Cartesia (Sonic 3), Deepgram (Aura), ElevenLabs, Rime, Inworld

All models are selectable from dropdowns in the UI — no need to memorize provider strings.

---

## Workflow JSON Schema

Workflows are portable JSON files. Here's the structure:

```json
{
  "version": "1.0",
  "id": "my_workflow",
  "name": "My Workflow",
  "global_config": {
    "stt": { "provider": "deepgram", "model": "nova-3", "language": "en" },
    "llm": { "provider": "openai", "model": "gpt-4.1-mini", "temperature": 0.7 },
    "tts": { "provider": "cartesia", "model": "sonic-3", "voice_id": "..." },
    "allow_interruptions": true
  },
  "parameters": [],
  "tools": [],
  "nodes": [],
  "edges": [],
  "entry_node_id": "node_greeting"
}
```

Conversation nodes support `{{template}}` variables in instructions and messages:
- `{{parameters.customer_name}}` — named parameter value
- `{{variables.api_result}}` — tool/API output
- `{{customer_name}}` — shorthand (tries parameters, then variables)

Per-node model overrides let you use different STT/LLM/TTS per conversation node (e.g., a cheaper model for simple routing, a smarter model for complex conversations).

---

## Examples

The `examples/` directory contains curated workflow JSON files you can import directly into the builder. Each demonstrates different patterns and use cases.

### Customer Support
**`examples/customer_support.json`** — Multi-department routing

A greeting agent collects the customer's name and issue type, then routes to specialized agents (billing, tech support, general) using rule-based edges. Each specialist handles their domain, then AI-based edges detect resolution and route to an end call node.

**Patterns:** Parameter extraction, rule-based routing, AI-based transitions, template variables

---

### Appointment Booking
**`examples/appointment_booking.json`** — Clinic scheduling with tool integration

A receptionist gathers patient info and appointment preferences. Urgent cases are fast-tracked to a priority handler. Standard cases go through a scheduling agent that uses webhook tools to check availability and book slots. A confirmation agent summarizes everything before ending the call.

**Patterns:** Webhook tools, urgent/standard branching, multi-step tool flow

---

### Sales Lead Qualification
**`examples/lead_qualification.json`** — BANT qualification pipeline

An intro agent warms up the lead, then a CRM lookup integration fetches existing contact data. The qualification agent extracts budget, timeline, and company size. Leads are routed to hot/warm/cold tracks based on a mix of AI conditions and rule checks. Hot leads trigger a CRM write via integration tools.

**Patterns:** Integration nodes (HubSpot), AI + rule hybrid routing, parameter-based scoring

---

### Order Status & Returns
**`examples/order_status.json`** — E-commerce order management

After collecting the customer's info and intent, a tool call node fetches order data via webhook. Rule-based edges route to status, return, cancellation, or modification agents — each with access to the fetched order data via template variables. An "anything else" node handles follow-ups.

**Patterns:** Tool call nodes, 4-way rule routing, shared context via variables, follow-up loop

---

### Restaurant Reservation
**`examples/restaurant_reservation.json`** — Fine dining booking

A host agent collects reservation details. Large parties (>6 guests) are routed to a private dining specialist using a numeric rule. Standard reservations go through a booking flow. Both paths converge at a confirmation node that summarizes details and mentions the cancellation policy.

**Patterns:** Numeric comparison rules (`gt`), converging paths, optional parameters

---

### IT Helpdesk
**`examples/it_helpdesk.json`** — Tiered tech support

A triage agent verifies employee identity and categorizes the issue. Password resets and VPN issues have dedicated troubleshooting agents with step-by-step scripts. Hardware issues are immediately escalated. Each branch can either resolve the issue (happy path) or create a support ticket (escalation path), ending at different end-call nodes.

**Patterns:** Multi-branch triage, dual end nodes (resolved vs. ticketed), tool-assisted escalation

---

### Using Examples

1. Open the builder at http://localhost:5173
2. Click **"New Workflow"**
3. Copy any example JSON from the `examples/` directory
4. Use the import feature to load the workflow
5. Hit **"Test Call"** to try it out

Or load them programmatically:

```bash
# Copy an example to the workflows directory
cp examples/customer_support.json workflows/

# The API will serve it at GET /api/workflows
```

---

## Template System

Workflow instructions and messages support `{{...}}` placeholders resolved at runtime:

| Syntax | Source | Example |
|--------|--------|---------|
| `{{parameters.X}}` | Named parameter | `{{parameters.customer_name}}` |
| `{{variables.X}}` | Tool/API output | `{{variables.order_data}}` |
| `{{X}}` | Shorthand (tries both) | `{{customer_name}}` |
| `{{parameters_json}}` | All params as JSON | Debugging/logging |

---

## API Reference

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/workflows` | GET | List all saved workflows |
| `/api/workflows` | POST | Create a new workflow |
| `/api/workflows/:id` | GET | Get a specific workflow |
| `/api/workflows/:id` | PUT | Update a workflow |
| `/api/workflows/:id` | DELETE | Delete a workflow |
| `/api/calls` | POST | Start a test call |
| `/api/calls/:roomName/token` | GET | Get join token for a room |
| `/api/health` | GET | Health check |

---

## Contributing

Contributions are welcome. Please open an issue first to discuss what you'd like to change.

```bash
# Run Python tests
cd backend/agent && .venv/bin/pytest

# Run TypeScript type check
cd frontend && npx tsc --noEmit
```

---

## License

MIT License — see [LICENSE](LICENSE) for details.

Created by **Gavris Antoniu** ([gavrisantoniu@gmail.com](mailto:gavrisantoniu@gmail.com)). Attribution required.
