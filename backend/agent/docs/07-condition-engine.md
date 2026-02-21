# condition_engine.py - Rule-Based Routing

## What This File Does

Evaluates **rule-based conditions** on edges. These are deterministic checks (no LLM involved) — like "if party_size > 6, go to Private Dining".

## The Function

```python
def evaluate_edge_rule(edge_data: EdgeData, session: WorkflowSession) -> bool
```

Takes an edge's data and the current session state, returns `True` if the condition is met.

## Available Operators

| Operator | What it does | Example |
|----------|-------------|---------|
| `equals` | Case-insensitive string match | `issue_type equals "billing"` |
| `not_equals` | Opposite of equals | `status not_equals "resolved"` |
| `contains` | Substring match (case-insensitive) | `description contains "refund"` |
| `gt` | Greater than (numeric) | `party_size gt 6` |
| `lt` | Less than (numeric) | `priority lt 3` |
| `exists` | Value is not None and not empty | `email exists` |
| `not_exists` | Value is None or empty | `phone not_exists` |

### How Numeric Comparison Works

For `gt` and `lt`, values are converted to `float` before comparison:

```python
elif op == "gt":
    try:
        return float(value) > float(target)
    except (ValueError, TypeError):
        return False  # If either value isn't a number, rule doesn't match
```

This means:
- `8 > 6` → `True` (numbers)
- `"8" > "6"` → `True` (strings converted to numbers)
- `None > 6` → `False` (None can't be converted)
- `"hello" > 6` → `False` (non-numeric string)

## Variable Resolution

The `rule_variable` field is a dotted path:

```python
def _resolve_variable(path: str, session: WorkflowSession) -> Any
```

| Path | Where it looks |
|------|---------------|
| `parameters.party_size` | `session.parameters["party_size"]` |
| `variables.api_result` | `session.variables["api_result"]` |
| `party_size` | Shorthand — tries parameters first, then variables |

## Where Rules Are Evaluated

Rules are checked in **three places**:

### 1. DynamicAgent.on_enter() (agent_factory.py)

When a conversation agent becomes active, it checks rule edges before speaking:

```python
# In DynamicAgent.on_enter():
edges = self._graph.get_edges_from(self._node.id)
for edge in edges:
    if edge.data.condition_type == "rule":
        if evaluate_edge_rule(edge.data, self._session_state):
            # Skip talking, go directly to target
            self.session.update_agent(target_agent)
            return
```

This handles cases like: Agent A sets `issue_type = "billing"` and transitions to Agent B. Agent B has a rule edge `issue_type == "billing"` → Agent C. On enter, Agent B immediately skips to Agent C.

### 2. ActionAgent._auto_advance() (agent_factory.py)

After an action node executes (API call, tool call), it checks rule edges on the result:

```python
# After executing HTTP request:
# Check rule edges first (maybe route based on API response)
for edge in edges:
    if edge.data.condition_type == "rule":
        if evaluate_edge_rule(edge.data, self._session_state):
            self.session.update_agent(target_agent)
            return
# Fall back to "always" edge
```

### 3. Parameter extraction tool handler (tool_factory.py)

After storing a parameter value, checks if any rule edge now matches:

```python
# After setting party_size = 8:
edges = session_state.graph.get_edges_from(current_node_id)
for edge in edges:
    if edge.data.condition_type == "rule":
        if evaluate_edge_rule(edge.data, session_state):
            return (target_agent, "Routing based on party_size")
```

This is critical for the restaurant workflow: the Host agent extracts `party_size`, and the rule edge `party_size > 6` is checked immediately after extraction.

## Example: Restaurant Reservation Routing

```
Workflow edges from Host:
  1. Rule: parameters.party_size gt 6  → Private Dining Agent
  2. AI: "Guest provided name, size, date, time and party <= 6" → Standard Booking

Call flow when caller says "party of 8":
  1. LLM calls set_party_size(value=8)
  2. Handler stores parameters["party_size"] = 8
  3. Handler checks rule edges from node_host
  4. Edge 1: party_size(8) > 6 → True!
  5. Returns (private_dining_agent, "Routing based on party_size")
  6. Agent switches to Private Dining Agent

Call flow when caller says "party of 4":
  1. LLM calls set_party_size(value=4)
  2. Handler stores parameters["party_size"] = 4
  3. Handler checks rule edges from node_host
  4. Edge 1: party_size(4) > 6 → False
  5. Returns "Recorded party_size: 4" (no routing)
  6. LLM continues conversation, eventually calls transfer_to_node_standard
```
