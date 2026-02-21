# graph.py - Data Models & JSON Parser

## What This File Does

This file defines the **shape of every piece of data** in the workflow. It's the Python equivalent of `frontend/src/lib/schema.ts`. Every node type, edge type, and config option is a Python `dataclass` here.

It also contains `GraphLoader`, which parses raw JSON into these typed objects.

## Quick Reference: All Data Classes

```
GlobalConfig
  ├── STTConfig        (provider, model, language)
  ├── LLMConfig        (provider, model, temperature)
  └── TTSConfig        (provider, model, voice_id)

Parameter               (name, type, description, required, default, enum_values)
ToolDef                 (id, name, type, description, parameters, webhook: WebhookConfig)
MCPServerDef            (id, name, type, url)
IntegrationInstance     (id, integration_id, name, credentials)

Node
  ├── id, type, position
  └── data (one of):
      ├── ConversationNodeData
      ├── ToolCallNodeData
      ├── APIRequestNodeData
      ├── EndCallNodeData
      ├── GlobalNodeData
      ├── IntegrationNodeData
      └── TaskNodeData

Edge
  ├── id, source, target, label
  └── data: EdgeData
      ├── condition_type   ("ai" | "rule" | "always")
      ├── ai_condition     (natural language for LLM)
      ├── rule_variable    ("parameters.party_size")
      ├── rule_operator    ("equals" | "gt" | "lt" | ...)
      └── rule_value       ("6")

WorkflowGraph           (top-level container)
```

## Node Data Types Explained

### ConversationNodeData

This is the most complex node type — it's a full voice agent.

```python
@dataclass
class ConversationNodeData:
    name: str                        # Display name ("Host", "Billing Agent")
    instructions: str                # System prompt for the LLM
    on_enter_message: str            # What the agent says first
    tools: list[str]                 # IDs of webhook tools this agent can use
    mcp_servers: list[str]           # IDs of MCP servers to connect
    extract_parameters: list[str]    # Parameter names to capture ("party_size", "name")
    overrides: dict                  # Override global STT/LLM/TTS settings
    integration_tools: list          # Integration actions the LLM can call
    context_mode: str                # "full" | "last_n" | "none" — chat history sharing
    context_messages: int            # How many messages to carry over (if last_n)
```

Key concepts:
- **`instructions`** is the system prompt. Supports `{{templates}}` like `"Help {{guest_name}} with their reservation"`.
- **`on_enter_message`** is an instruction to the LLM for what to say when entering this node. It's NOT literal text — the LLM interprets it.
- **`extract_parameters`** creates tools like `set_party_size` that the LLM calls when the user provides a value.
- **`context_mode`** controls whether conversation history carries over when transitioning from another agent.

### ToolCallNodeData

Executes a webhook silently (no talking). Used for API calls between conversation steps.

```python
@dataclass
class ToolCallNodeData:
    name: str
    tool_id: str              # References a ToolDef by ID
    input_mapping: dict       # {"account_id": "{{customer_id}}"}
    output_variable: str      # Store result as "account_data"
```

### APIRequestNodeData

Like ToolCallNodeData but defines the HTTP request inline (no pre-defined tool needed).

```python
@dataclass
class APIRequestNodeData:
    name: str
    method: str               # "GET", "POST", etc.
    url: str                  # "https://api.example.com/..."
    headers: dict             # {"Authorization": "Bearer {{api_key}}"}
    body_template: dict       # Request body with templates
    output_variable: str      # Store result as variable
```

### EndCallNodeData

Says goodbye and disconnects.

```python
@dataclass
class EndCallNodeData:
    name: str
    closing_message: str            # "Thanks for calling, {{guest_name}}!"
    post_call_webhook: WebhookConfig  # Optional webhook after call ends
```

### GlobalNodeData

A special node that's reachable from ANY conversation agent. Used for escalation like "transfer to human".

```python
@dataclass
class GlobalNodeData:
    name: str
    trigger_description: str   # "The caller asks to speak to a manager"
    target_node_id: str        # Where to route when triggered
```

Every conversation agent gets a tool like `escalate_node_global_1` injected automatically.

### TaskNodeData

Built-in tasks from the LiveKit Agents SDK.

```python
@dataclass
class TaskNodeData:
    name: str
    instructions: str
    task_type: str            # "get_email" | "get_address" | "get_dtmf" | "warm_transfer" | "custom"
    result_variable: str      # Store task result
    # Task-specific fields:
    dtmf_num_digits: int
    dtmf_ask_confirmation: bool
    transfer_phone_number: str
    sip_trunk_id: str
```

## Edge Conditions

Edges connect nodes and control routing. There are three types:

### AI Edges (`condition_type: "ai"`)

The LLM decides when to transition. The edge becomes a **handoff tool** that the LLM can call.

```json
{
  "condition_type": "ai",
  "ai_condition": "The guest has provided all reservation details"
}
```

This becomes a tool like `transfer_to_node_confirm` with the description "The guest has provided all reservation details". The LLM calls this tool when it thinks the condition is met.

### Rule Edges (`condition_type: "rule"`)

Deterministic check — no LLM involved. Evaluated automatically.

```json
{
  "condition_type": "rule",
  "rule_variable": "parameters.party_size",
  "rule_operator": "gt",
  "rule_value": "6"
}
```

Checked in two places:
1. When entering a node (`on_enter`) — if it matches, skip straight to the target
2. After a parameter extraction tool sets a value — if it matches, hand off immediately

### Always Edges (`condition_type: "always"`)

Auto-advance. Used after action nodes (tool_call, api_request) to move to the next step.

## GraphLoader.parse()

The `parse()` static method converts a JSON dict into a `WorkflowGraph`:

```python
graph = GraphLoader.parse(workflow_json_dict)
```

What it does:
1. Extracts `global_config`, `parameters`, `tools`, `mcp_servers`, `integrations`
2. Parses each node by type (dispatches to `_parse_node()`)
3. Parses all edges
4. Returns a `WorkflowGraph` with helper methods

### WorkflowGraph Helper Methods

```python
graph.get_node("node_host")              # Find a node by ID
graph.get_edges_from("node_host")        # All edges leaving a node
graph.get_tool_def("lookup_account")     # Find a tool definition
graph.get_parameter("party_size")        # Find a parameter definition
graph.get_mcp_server("mcp_1")           # Find an MCP server
graph.get_integration("hubspot_1")       # Find an integration instance
graph.get_global_nodes()                 # All global-type nodes
```

## Important Notes

- `GraphLoader.parse()` uses `.pop()` on input dicts — this modifies the dict. It's safe because JSON is parsed fresh each call, but don't reuse the dict.
- The Python dataclasses must stay in sync with `frontend/src/lib/schema.ts`.
- Default values in dataclasses match what the frontend sends for new nodes.
