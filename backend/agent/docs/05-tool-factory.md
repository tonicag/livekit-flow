# tool_factory.py - Creating Tools for Agents

## What This File Does

This file creates **function tools** that agents can use. In the LiveKit Agents SDK, a tool is a function the LLM can call during a conversation. This file creates them dynamically from the workflow JSON.

## LiveKit function_tool Basics

In LiveKit Agents, you create tools like this:

```python
from livekit.agents import function_tool, RunContext

# Define the JSON schema (what the LLM sees)
raw_schema = {
    "name": "get_weather",
    "description": "Get the current weather for a city",
    "parameters": {
        "type": "object",
        "properties": {
            "city": {"type": "string", "description": "City name"}
        },
        "required": ["city"]
    }
}

# Define the handler (what actually runs)
async def handler(raw_arguments: dict, context: RunContext):
    city = raw_arguments["city"]
    # ... do something ...
    return {"temp": 72, "condition": "sunny"}

# Combine them
tool = function_tool(handler, raw_schema=raw_schema)
```

Key points:
- `raw_schema` only has `name`, `description`, `parameters` — no `"type": "function"` wrapper
- Handler always receives `raw_arguments` (dict) and `context` (RunContext)
- `context.userdata` gives you the WorkflowSession (shared state)
- Return value is sent back to the LLM as the tool result

## Tool Types

### 1. Webhook Tools

Created by `create_webhook_tool(tool_def)`.

These let the LLM call external APIs during conversation.

```
Workflow JSON defines a tool:
  name: "lookup_account"
  webhook: { url: "https://api.example.com/accounts/{{account_id}}", method: "GET" }

Result:
  LLM can call lookup_account(account_id="12345")
  → Makes GET request to https://api.example.com/accounts/12345
  → Returns the JSON response to the LLM
```

The handler:
1. Resolves `{{templates}}` in the URL and headers using session state
2. Builds request body for POST/PUT/PATCH methods
3. Makes the HTTP request with httpx
4. Returns response JSON/text to the LLM
5. Handles errors gracefully (connection errors, timeouts)

### 2. Parameter Extraction Tools

Created by `create_parameter_extraction_tool(param)`.

These let the LLM capture information from the caller and store it.

```
Workflow defines extract_parameters: ["party_size", "guest_name"]

Result: Two tools are created:
  set_party_size(value: number)    → stores in session.parameters["party_size"]
  set_guest_name(value: string)    → stores in session.parameters["guest_name"]
```

The handler:
1. Stores the value in `session.parameters`
2. **Checks outgoing rule edges** from the current node
3. If a rule edge matches (e.g., `party_size > 6`), returns a handoff tuple `(target_agent, message)` to trigger immediate routing
4. If no rule matches, returns a confirmation string

**Why check rule edges here?** Because rule edges on conversation nodes are also checked on `on_enter`, but parameters aren't set yet at that point. By checking after each parameter is stored, we catch conditions as soon as they become true.

Example:
```
Caller says: "Table for 8 please"
LLM calls: set_party_size(value=8)
Handler:
  1. session.parameters["party_size"] = 8
  2. Check edges from current node...
  3. Edge "party_size > 6" → evaluates to True!
  4. Return (private_dining_agent, "Routing based on party_size")
  → Agent switches immediately to Private Dining Agent
```

### 3. Handoff Tools

Created by `create_handoff_tool(edge, target_node, session_state)`.

These are created from AI-condition edges. The LLM decides when to call them.

```
Edge: node_host → node_standard
  condition: "The guest has provided name, party size, date, and time"

Result:
  Tool: transfer_to_node_standard()
  Description: "The guest has provided name, party size, date, and time"
```

The handler returns a tuple `(target_agent, "Transferring to ...")`. This is a LiveKit convention — when a tool returns `(Agent, str)`, the SDK switches to that agent.

### 4. Global Escalation Tools

Created by `create_global_escalation_tool(global_node, session_state)`.

Same as handoff tools, but injected into **all** conversation agents.

```
Global node: "Emergency Transfer"
  trigger: "The caller mentions a safety concern"
  target: node_emergency

Result:
  Every conversation agent gets:
  Tool: escalate_node_emergency()
  Description: "The caller mentions a safety concern"
```

### 5. Integration Tools

Created by `create_integration_tool(ref, instance)`.

These let the LLM call integration actions (like HubSpot lookups) during conversation.

```
Integration: HubSpot
  Action: lookup_contact
  Params: email (string, required)

Result:
  Tool: hubspot_lookup_contact(email: string)
  → Calls HubSpot API with configured credentials
  → Returns contact data to LLM
```

The handler:
1. Merges pre-configured `input_mapping` with LLM-provided arguments
2. Calls `action.execute(credentials, inputs, session)`
3. Stores result in `output_variable` if configured

## How Tools Get Attached to Agents

In `agent_factory.py`, during agent building:

```python
# Pass 1: Create agent with direct tools
tools = []
tools += [create_webhook_tool(t) for t in node.tools]
tools += [create_parameter_extraction_tool(p) for p in node.extract_parameters]
tools += [create_integration_tool(r, i) for r in node.integration_tools]
agent = DynamicAgent(node, tools=tools, ...)

# Pass 2: Add handoff and global tools
handoff_tools = [create_handoff_tool(edge, ...) for edge in ai_edges]
global_tools = [create_global_escalation_tool(g, ...) for g in global_nodes]
agent._tools.extend(handoff_tools + global_tools)
```

## What the LLM Sees

For a Host agent with party_size extraction and two outgoing edges, the LLM's tool list looks like:

```
1. set_guest_name(value: string)     — "Record the guest_name when the user provides it"
2. set_party_size(value: number)     — "Record the party_size when the user provides it"
3. set_date(value: string)           — "Record the date when the user provides it"
4. set_time(value: string)           — "Record the time when the user provides it"
5. transfer_to_node_standard()       — "Guest has provided details and party <= 6"
6. transfer_to_node_large_party()    — (won't exist as AI edge if it's a rule edge)
7. escalate_node_emergency()         — "The caller mentions a safety concern" (global)
```

The LLM calls these tools as it converses with the caller.
