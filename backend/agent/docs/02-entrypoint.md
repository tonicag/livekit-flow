# entrypoint.py - The Starting Point

## What This File Does

This is where everything begins. When the Node.js API dispatches a call, LiveKit runs this file. It:

1. Receives the workflow JSON
2. Parses it into Python objects
3. Validates it
4. Builds all the voice agents
5. Starts the call

## Line-by-Line Walkthrough

### Imports & Setup

```python
from dotenv import load_dotenv
from livekit import agents
from livekit.agents import AgentServer, AgentSession
from livekit.plugins import silero
```

- `load_dotenv` reads `.env.local` for API keys
- `AgentServer` is the LiveKit server that listens for dispatched jobs
- `AgentSession` manages a single call session (STT + LLM + TTS together)
- `silero` is a Voice Activity Detector (VAD) — it detects when someone starts/stops talking

```python
server = AgentServer()
```

Creates the server instance. Think of it as a web server, but for voice agents.

### The Entry Point

```python
@server.rtc_session(agent_name="workflow-agent")
async def entrypoint(ctx: agents.JobContext):
```

This decorator says: "When a job is dispatched with the name `workflow-agent`, run this function."

The `ctx` (JobContext) contains:

- `ctx.job.metadata` — the workflow JSON (as a string)
- `ctx.room` — the LiveKit room to join

### The Main Flow (`_run_workflow`)

#### Step 1: Load Workflow JSON

```python
metadata_str = ctx.job.metadata
metadata = json.loads(metadata_str)
workflow_data = metadata.get("workflow")
```

The API sends a JSON object like `{"workflow": {...}, "initial_parameters": {...}}`. We extract the workflow.

#### Step 2: Parse the Graph

```python
graph = GraphLoader.parse(workflow_data)
```

Converts raw JSON dict into typed Python dataclass objects. After this, yo	u have `graph.nodes`, `graph.edges`, `graph.global_config`, etc.

#### Step 3: Validate

```python
validation = validate_graph(graph)
if not validation.is_valid:
    for err in validation.errors:
        logger.error(f"Validation error at {err.path}: {err.message}")
    return
```

Checks things like: does the entry node exist? Do all edges reference real nodes? Are required fields present?

#### Step 4: Create Session State

```python
ws = WorkflowSession(graph=graph)
initial_params = metadata.get("initial_parameters", {})
ws.parameters.update(initial_params)
```

`WorkflowSession` is the shared state that all agents can read/write. It holds:

- `parameters` — values collected from the caller (name, issue type, etc.)
- `variables` — API response data
- `agents` — all built agent instances
- `current_node_id` — which node is active

#### Step 5: Build All Agents

```python
factory = AgentFactory(graph)
all_agents = factory.build_all(ws)
```

This is where the magic happens. `build_all()` creates an Agent instance for every node in the graph and wires them together with handoff tools. See [agent_factory.md](./04-agent-factory.md).

#### Step 6: Create the Session

```python
session = AgentSession[WorkflowSession](
    userdata=ws,
    stt=stt_str,        # e.g. "deepgram/nova-3:en"
    llm=llm_str,        # e.g. "openai/gpt-4.1-mini"
    tts=tts_str,        # e.g. "cartesia/sonic-3:voice_id"
    vad=silero.VAD.load(),
)
```

`AgentSession` is the LiveKit runtime that handles the voice pipeline:

- **VAD** detects when the caller speaks
- **STT** converts speech to text
- **LLM** generates a response
- **TTS** converts text back to speech

The `userdata=ws` makes our `WorkflowSession` accessible inside every agent and tool via `context.userdata`.

#### Step 7: Start the Call

```python
await session.start(agent=entry_agent, room=ctx.room)
await ctx.connect()
```

- `session.start()` begins the agent session with the entry node agent
- `ctx.connect()` connects to the LiveKit room so audio starts flowing

### Running the Agent

```python
if __name__ == "__main__":
    agents.cli.run_app(server)
```

When you run `python entrypoint.py dev`, this starts the agent server in development mode. It connects to LiveKit Cloud and waits for dispatched jobs.

## Important Notes

- The agent **must be started from** `backend/agent/` because `load_dotenv(".env.local")` uses a relative path
- The workflow JSON comes from `ctx.job.metadata`, NOT `ctx.room.metadata`
- Model strings like `"deepgram/nova-3:en"` are auto-converted by LiveKit into the right plugin instances
