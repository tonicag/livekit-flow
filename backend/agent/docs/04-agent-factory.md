# agent_factory.py - Building Voice Agents from Nodes

## What This File Does

This is the **core of the runtime**. It takes a parsed workflow graph and creates actual LiveKit Agent instances — one per node. Each agent knows how to talk, use tools, and transition to other agents.

## The Build Process

`AgentFactory.build_all()` runs in two passes:

```
Pass 1: Create all agents (without handoff tools)
  conversation node  -->  DynamicAgent    (talks to caller)
  tool_call node     -->  ActionAgent     (executes webhook)
  api_request node   -->  ActionAgent     (makes HTTP request)
  integration node   -->  IntegrationActionAgent
  task node          -->  TaskAgent       (built-in tasks)
  end_call node      -->  EndCallAgent    (says goodbye, hangs up)
  global node        -->  (no agent - becomes a tool on others)

Pass 2: Wire handoff tools onto conversation agents
  For each AI-condition edge leaving a conversation node:
    Create a handoff tool like "transfer_to_node_billing"
    Add it to the source agent's tool list
  For each global node:
    Create an escalation tool like "escalate_node_emergency"
    Add it to ALL conversation agents
```

### Why Two Passes?

Because Agent A might need a handoff tool that points to Agent B. If we tried to create both at the same time, Agent B wouldn't exist yet when we're building Agent A's tools.

## Agent Classes Explained

### DynamicAgent (Conversation Nodes)

This is the most important agent — it's what actually talks to callers.

```python
class DynamicAgent(Agent):
```

**Constructor** — receives:
- `node` — the graph node with instructions, tools, etc.
- `session_state` — shared WorkflowSession
- `graph` — the full workflow graph
- `tools` — list of function tools (webhooks, param extraction, etc.)
- `mcp_servers` — MCP server connections

**`on_enter()`** — called when this agent becomes active:

```
1. Set current_node_id in session state
2. Publish node ID to room (so frontend can highlight it)
3. Re-resolve {{templates}} in instructions with latest state
4. Copy chat context from previous agent (if configured)
5. Check outgoing RULE edges:
   - If any rule matches → immediately switch to that agent (no talking)
   - This is for deterministic routing like "party_size > 6"
6. If no rule matched → speak the on_enter_message
   - The LLM handles AI edges as handoff tools
   - When the LLM decides a condition is met, it calls the handoff tool
```

**The rule-check-first pattern** is important:

```
User says "8 people" to Host agent
  → LLM calls set_party_size(8)        # parameter extraction tool
  → Tool handler checks rule edges      # party_size > 6? YES
  → Immediately hands off to Private Dining Agent
  → User never hears from Standard Booking Agent
```

**Context sharing**: When transitioning between agents, conversation history can carry over:
- `context_mode: "full"` — copy everything
- `context_mode: "last_n"` — copy last N messages
- `context_mode: "none"` — start fresh

### ActionAgent (Tool Call / API Request Nodes)

Executes an action silently — no talking to the caller.

```python
class ActionAgent(Agent):
```

**`on_enter()`**:
```
1. Execute the webhook or HTTP request
2. Store the result in session.variables
3. Auto-advance to the next node:
   - Check rule edges first (deterministic routing based on result)
   - Fall back to "always" edge (unconditional advance)
```

**Example flow**:
```
[Look Up Account] --(always)--> [Billing Agent]
     |
     on_enter():
       POST https://api.example.com/accounts
       Store result in variables.account_data
       Follow "always" edge to Billing Agent
```

**`_execute_tool_call()`** — for tool_call nodes:
- Finds the tool definition by `tool_id`
- Resolves `input_mapping` templates
- Makes HTTP request via httpx
- Stores response in `output_variable`

**`_execute_api_request()`** — for api_request nodes:
- Uses inline HTTP config (method, url, headers, body)
- Same resolve-and-call pattern

### EndCallAgent

Says goodbye and disconnects.

```python
class EndCallAgent(Agent):
```

**`on_enter()`**:
```
1. Speak the closing_message (waits for TTS to finish)
2. Fire post_call_webhook if configured (send parameters to your backend)
3. Wait 2 seconds (buffer for TTS)
4. Call session.shutdown() to disconnect
```

The `await speech` on the closing message is important — without it, the call might disconnect before the goodbye is fully spoken.

### TaskAgent

Runs built-in LiveKit tasks.

```python
class TaskAgent(Agent):
```

Available task types:
- `get_email` — Collects and validates an email address
- `get_address` — Collects a mailing address
- `get_dtmf` — Collects phone keypad input (e.g., "Press 1 for sales")
- `warm_transfer` — Transfers the call to a phone number
- `custom` — Just speaks instructions

### IntegrationActionAgent

Executes a registered integration action (like HubSpot contact lookup).

```python
class IntegrationActionAgent(Agent):
```

**`on_enter()`**:
```
1. Find the integration instance and action definition
2. Resolve input mapping templates
3. Call action.execute(credentials, inputs, session)
4. Store result, auto-advance
```

## How Handoff Tools Work

When the workflow has an AI edge like:

```json
{
  "source": "node_host",
  "target": "node_standard",
  "data": {
    "condition_type": "ai",
    "ai_condition": "The guest has provided name, party size, date, and time"
  }
}
```

The factory creates a tool on `node_host`'s agent:

```
Tool name: transfer_to_node_standard
Description: "The guest has provided name, party size, date, and time"
Parameters: (none)
```

The LLM sees this tool in its tool list. When it decides the condition is met (based on the conversation), it calls the tool. The tool handler returns `(target_agent, "Transferring to Standard Booking Agent")` — which tells LiveKit to switch to the new agent.

## How Global Tools Work

A global node like "Transfer to Human" with trigger "The caller asks to speak to a manager" creates a tool on **every** conversation agent:

```
Tool name: escalate_node_global_1
Description: "The caller asks to speak to a manager"
Parameters: (none)
```

No matter which agent is active, if the caller says "I want to talk to a manager", the LLM can call this tool.

## Publishing Node State

```python
async def _publish_current_node(agent, node_id):
    room = agent.session.room_io.room
    await room.local_participant.set_attributes({
        "workflow.node": node_id,
    })
```

This publishes the current node as a room participant attribute. The frontend can read this to highlight which node is currently active on the canvas.
