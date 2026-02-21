# Vapi.ai Clone on LiveKit Agents

A full-stack platform for building voice AI agent workflows visually. Users design multi-agent workflows using a React Flow canvas, export as JSON, and a Python agent factory dynamically creates LiveKit agents at call time.

## Architecture

```
frontend/          Vite + React + React Flow + Tailwind (port 5173)
backend/api/       Node.js + Express + livekit-server-sdk (port 3001)
backend/agent/     Python + livekit-agents SDK (LiveKit agent process)
workflows/         File-based JSON storage for workflow definitions
```

## How to Run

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

The frontend dev server proxies `/api` requests to `localhost:3001` (see `frontend/vite.config.ts`).

## Environment Variables

- `backend/agent/.env.local` — `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `LIVEKIT_URL`
- `backend/api/.env` — same LiveKit credentials + `NEXT_PUBLIC_LIVEKIT_URL`
- No separate OpenAI/Deepgram/Cartesia keys needed — uses LiveKit Cloud inference gateway

## Call Dispatch Flow

1. Frontend calls `POST /api/calls` with workflow JSON
2. API creates LiveKit room via `RoomServiceClient.createRoom()`
3. API dispatches agent via `AgentDispatchClient.createDispatch(roomName, "workflow-agent", { metadata: jobMetadata })`
4. API generates participant token and returns `{ token, livekit_url }`
5. Frontend connects to LiveKit room using `LiveKitRoom` component
6. Python agent receives job, reads workflow from `ctx.job.metadata` (NOT `ctx.room.metadata`)
7. Agent builds all nodes into Agent instances, starts `AgentSession` with entry node agent

## Python Agent (`backend/agent/`)

### Key Files

| File | Purpose |
|------|---------|
| `entrypoint.py` | `AgentServer` + `@server.rtc_session(agent_name="workflow-agent")` entrypoint |
| `core/graph.py` | Dataclasses for all node/edge types + `GraphLoader.parse()` JSON parser |
| `core/graph_validator.py` | Validates `WorkflowGraph` structural correctness |
| `core/session_state.py` | `WorkflowSession` (shared state) + `{{template}}` resolution |
| `core/agent_factory.py` | `AgentFactory.build_all()` — creates Agent instances from graph nodes |
| `core/model_factory.py` | `ModelFactory` — creates inference gateway strings (e.g. `"deepgram/nova-3:en"`) |
| `core/tool_factory.py` | Creates `function_tool()` instances dynamically from workflow JSON |
| `core/condition_engine.py` | `evaluate_edge_rule()` — evaluates rule conditions on edges |

### Agent Types

- **`DynamicAgent`** (conversation nodes): Full `Agent` with tools, instructions, handoffs. `on_enter` checks outgoing rule edges first (auto-transitions if matched), then speaks the greeting message and lets LLM handle AI edges as handoff tools.
- **`ActionAgent`** (tool_call/api_request nodes): Executes HTTP call on `on_enter`, stores result, checks outgoing rule edges first then auto-advances via "always" edge.
- **`EndCallAgent`** (end_call nodes): Speaks closing message, fires webhook, calls `session.shutdown()`.

### LiveKit Agents SDK Patterns (v1.4)

- `AgentServer()` replaces old `WorkerOptions`/`Worker`
- `@server.rtc_session(agent_name="workflow-agent")` for explicit dispatch
- `AgentSession` accepts strings for `stt`/`llm`/`tts` — auto-converted via `from_model_string()`
- `session.generate_reply(instructions=...)` returns `SpeechHandle` (do NOT await unless you want to block until speech finishes)
- `session.update_agent(agent)` for programmatic agent switching (sync method)
- `session.shutdown()` for ending a call
- `function_tool(handler, raw_schema=...)` for dynamic tool creation
  - `raw_schema` is a `RawFunctionDescription` TypedDict: only `name`, `description`, `parameters` (no `"type": "function"`)
  - Handler signature: `async def handler(raw_arguments: dict[str, object], context: RunContext[T])`
- Agent handoffs from tools: return `(Agent, "message")` tuple

### Model String Formats

- STT: `"provider/model:language"` (e.g. `"deepgram/nova-3:en"`)
- LLM: `"provider/model"` (e.g. `"openai/gpt-4.1-mini"`)
- TTS: `"provider/model:voice_id"` (e.g. `"cartesia/sonic-3:some_voice_id"`)

### Dependencies

`pyproject.toml`: `livekit-agents[mcp,silero,turn-detector]~=1.4`, `livekit-plugins-openai`, `livekit-plugins-deepgram`, `livekit-plugins-cartesia`, `httpx`, `pydantic>=2.0`, `python-dotenv`

Python venv at `backend/agent/.venv/`, managed with `uv`.

## Node.js API (`backend/api/`)

### Key Files

| File | Purpose |
|------|---------|
| `src/index.ts` | Express server setup (port 3001), loads `dotenv/config` |
| `src/routes/workflows.ts` | CRUD endpoints for workflow JSON files |
| `src/routes/calls.ts` | `POST /api/calls` (dispatch) + `GET /api/calls/:roomName/token` |
| `src/lib/livekit.ts` | `createCall()` (room + dispatch + token), `generateToken()` |
| `src/lib/storage.ts` | File-based JSON storage in `workflows/` directory |

### API Endpoints

- `GET /api/workflows` — list all workflows
- `POST /api/workflows` — create workflow
- `GET /api/workflows/:id` — get workflow
- `PUT /api/workflows/:id` — update workflow
- `DELETE /api/workflows/:id` — delete workflow
- `POST /api/calls` — start test call (body: `{ workflow, initial_parameters? }` or `{ workflow_id }`)
- `GET /api/calls/:roomName/token` — get join token for existing room
- `GET /api/health` — health check

### Dependencies

Express 4, `livekit-server-sdk ^2.9.0`, `cors`, `dotenv`, `uuid`. Dev: `tsx` for hot reload.

## Frontend (`frontend/`)

### Key Files

| File | Purpose |
|------|---------|
| `src/App.tsx` | React Router: `/` (list), `/builder/:id?` (editor) |
| `src/pages/WorkflowListPage.tsx` | Lists saved workflows, create new |
| `src/pages/WorkflowBuilderPage.tsx` | Main editor page — canvas + sidebar + toolbar + test call modal |
| `src/hooks/useWorkflow.ts` | Zustand store for all workflow state |
| `src/hooks/useGraphExport.ts` | Converts React Flow state to `WorkflowGraph` JSON |
| `src/hooks/useGraphImport.ts` | Loads `WorkflowGraph` JSON into React Flow state |
| `src/lib/schema.ts` | TypeScript types mirroring Python dataclasses + defaults |
| `src/lib/api.ts` | Fetch wrapper for all API calls |
| `src/lib/validation.ts` | Client-side workflow validation |
| `src/components/testing/TestCallModal.tsx` | LiveKit test call UI (`LiveKitRoom`, `useVoiceAssistant`, `BarVisualizer`) |
| `src/components/builder/ReactFlowCanvas.tsx` | React Flow canvas with custom node/edge types |
| `src/components/builder/ConfigSidebar.tsx` | Right sidebar for editing selected node/edge |
| `src/components/builder/Toolbar.tsx` | Top toolbar (add nodes, save, test call) |
| `src/components/builder/nodes/*.tsx` | Custom React Flow node components per type |
| `src/components/builder/panels/*.tsx` | Config panels for node editing, global config, tools, parameters, MCP, edges |

### Node Types on Canvas

- **Conversation** — Agent with instructions, tools, parameter extraction
- **Tool Call** — Executes a predefined webhook tool
- **API Request** — Makes arbitrary HTTP requests
- **End Call** — Closing message + webhook + disconnect
- **Global** — Trigger reachable from any conversation node

Routing conditions live on edges, not nodes. Edges have a `condition_type` of `"ai"` (LLM decides via handoff tool), `"rule"` (deterministic check on parameters/variables), or `"always"` (auto-advance).

### Dependencies

React 19, `@xyflow/react ^12.4.0`, `zustand ^5.0.0`, `react-router-dom ^7.1.0`, `livekit-client ^2.9.0`, `@livekit/components-react ^2.7.0`, Tailwind CSS 3.

## Workflow JSON Schema

The canonical schema is defined in both `frontend/src/lib/schema.ts` (TypeScript) and `backend/agent/core/graph.py` (Python dataclasses). These must stay in sync.

Top-level structure:
```json
{
  "version": "1.0",
  "id": "workflow_id",
  "name": "Workflow Name",
  "global_config": { "stt": {...}, "llm": {...}, "tts": {...}, "allow_interruptions": true },
  "parameters": [{ "name": "...", "type": "string|number|boolean|enum", ... }],
  "tools": [{ "id": "...", "name": "...", "type": "webhook", "webhook": {...} }],
  "mcp_servers": [{ "id": "...", "name": "...", "type": "http", "url": "..." }],
  "nodes": [{ "id": "...", "type": "conversation|tool_call|api_request|end_call|integration|global", "position": {...}, "data": {...} }],
  "edges": [{ "id": "...", "source": "...", "target": "...", "label": "...", "data": { "condition_type": "ai|rule|always", "ai_condition": "...", "rule_variable": "parameters.X", "rule_operator": "equals|not_equals|contains|gt|lt|exists|not_exists", "rule_value": "..." } }],
  "entry_node_id": "node_id"
}
```

Sample workflow: `workflows/workflow_sample_cs.json` (Customer Support — greeting -> rule edges route to billing/tech/general -> end_call).

## Template System

Workflow instructions and messages support `{{...}}` placeholders resolved at runtime:
- `{{parameters.customer_name}}` — named parameter
- `{{variables.api_result}}` — tool/API output
- `{{customer_name}}` — shorthand (tries parameters then variables)
- `{{parameters_json}}` — all parameters as JSON string

## Known Issues & Past Fixes

- `GraphLoader.parse()` uses `.pop()` on input dicts — safe since JSON is parsed fresh each call, but don't reuse the dict
- `core/__init__.py` uses lazy `__getattr__` for `AgentFactory` to avoid circular imports
- Agent dispatch uses `AgentDispatchClient.createDispatch()` API (NOT token-based `RoomAgentDispatch`) because the latter had serialization issues with large workflow metadata
- `load_dotenv(".env.local")` in entrypoint.py uses a relative path — agent must be started from `backend/agent/` directory
- The `useVoiceAssistant` hook (used in TestCallModal) is now legacy in `@livekit/components-react` — `useAgent` is the newer replacement, but both work

## Tests

Python tests in `backend/agent/tests/`:
- `test_graph_parser.py` — tests GraphLoader parsing
- `test_condition_engine.py` — tests `evaluate_edge_rule()` with various operators
- `test_template_resolution.py` — tests `{{...}}` template resolution

Run with: `cd backend/agent && .venv/bin/pytest`
