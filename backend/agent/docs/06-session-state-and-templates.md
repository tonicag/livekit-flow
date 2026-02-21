# session_state.py - Shared State & Templates

## What This File Does

Two things:

1. **WorkflowSession** — a shared data object that all agents read/write during a call
2. **Template resolution** — replaces `{{placeholders}}` with actual values at runtime

## WorkflowSession

Think of this as a **shared whiteboard** that every agent in the workflow can see and write on.

```python
@dataclass
class WorkflowSession:
    graph: WorkflowGraph              # The parsed workflow (read-only reference)
    parameters: dict[str, Any]        # Values collected from the caller
    variables: dict[str, Any]         # Results from API calls / tool executions
    agents: dict[str, Any]            # node_id → Agent instance (set by AgentFactory)
    current_node_id: str              # Which node is currently active
    prev_agent: Any                   # Previous agent (for context sharing)
```

### parameters vs variables

| | `parameters` | `variables` |
|---|---|---|
| **What** | Values from the caller | Results from tools/APIs |
| **Set by** | Parameter extraction tools (`set_party_size`) | ActionAgent, tool results |
| **Examples** | `guest_name: "John"`, `party_size: 8` | `account_data: {...}`, `booking_result: {...}` |
| **Template syntax** | `{{guest_name}}` or `{{parameters.guest_name}}` | `{{variables.account_data}}` |

### How It's Used

```python
# In entrypoint.py — created once per call
ws = WorkflowSession(graph=graph)
ws.parameters["customer_id"] = "initial_value"  # Pre-populated from API

# In tool_factory.py — parameter extraction tools write to it
context.userdata.set_parameter("party_size", 8)

# In agent_factory.py — ActionAgent stores API results
session_state.set_variable("booking_result", {"status": "confirmed"})

# In agent_factory.py — agents reference each other
target_agent = session_state.agents["node_billing"]
```

### Accessing in Tools

Every tool handler receives a `RunContext` with the session:

```python
async def handler(raw_arguments: dict, context: RunContext[WorkflowSession]):
    session = context.userdata          # The WorkflowSession
    name = session.parameters["guest_name"]
    session.set_variable("result", {"ok": True})
```

## Template Resolution

Templates are `{{...}}` placeholders in instructions, messages, and URLs that get replaced with real values at runtime.

### Syntax

| Template | What it resolves to |
|----------|-------------------|
| `{{guest_name}}` | Shorthand — tries `parameters["guest_name"]` first, then `variables["guest_name"]` |
| `{{parameters.guest_name}}` | Explicit — only looks in parameters |
| `{{variables.api_result}}` | Explicit — only looks in variables |
| `{{parameters_json}}` | Special — ALL parameters as a JSON string |

### Examples

```python
# Before resolution:
"Welcome {{guest_name}}! Your party of {{party_size}} on {{date}} at {{time}}."

# After resolution (with parameters = {"guest_name": "John", "party_size": 8, "date": "Friday", "time": "7pm"}):
"Welcome John! Your party of 8 on Friday at 7pm."
```

```python
# If a value doesn't exist yet, the placeholder stays:
"Welcome {{guest_name}}!"  →  "Welcome {{guest_name}}!"  (guest_name not set yet)
```

### Where Templates Are Used

| Location | Example |
|----------|---------|
| Node instructions | `"Help {{guest_name}} with their reservation for {{party_size}} guests"` |
| on_enter_message | `"Welcome {{guest_name}} to La Maison"` |
| closing_message | `"Goodbye {{guest_name}}, see you on {{date}}!"` |
| Webhook URLs | `"https://api.example.com/accounts/{{account_id}}"` |
| HTTP headers | `"Authorization": "Bearer {{api_key}}"` |
| Request bodies | `{"customer_name": "{{guest_name}}"}` |

### How It Works Internally

```python
def resolve_template(template: str, session: WorkflowSession) -> str:
    # Uses regex to find all {{...}} patterns
    # For each match, looks up the value in session state
    # Replaces with the value, or leaves unchanged if not found
```

For dict templates (request bodies), `resolve_dict_template()` recursively resolves templates in nested dicts and lists.

### When Templates Are Resolved

Templates are resolved **at runtime**, not at parse time. This is important because:

1. When `node_host` is built, `{{guest_name}}` might not be set yet
2. When the agent transitions to `node_confirm`, the instructions get re-resolved with the latest values
3. `DynamicAgent.on_enter()` re-resolves instructions: `self._instructions = resolve_template(data.instructions, self._session_state)`

This means instructions like `"Confirm {{guest_name}}'s reservation"` will show the actual name by the time the Confirmation agent runs.
