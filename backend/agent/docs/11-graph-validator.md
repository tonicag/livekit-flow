# graph_validator.py - Workflow Validation

## What This File Does

Before running a workflow, this file checks it for structural errors. It catches things like missing entry nodes, broken edge references, and orphaned nodes — problems that would crash the agent at runtime.

## When It Runs

In `entrypoint.py`, right after parsing:

```python
graph = GraphLoader.parse(workflow_data)
validation = validate_graph(graph)
if not validation.is_valid:
    for err in validation.errors:
        logger.error(f"Validation error at {err.path}: {err.message}")
    return  # Don't start the call
```

## What It Checks

### 1. Entry Node

- The `entry_node_id` must reference a node that exists in the graph
- Without this, the agent doesn't know where to start

### 2. Basic Node Validation

Every node must have:
- A non-empty `id`
- A valid `type` (conversation, tool_call, api_request, end_call, integration, global, task)

### 3. Conversation Node Validation

- Every `tool_id` in `data.tools` must reference a tool defined in the workflow
- Every `mcp_server_id` in `data.mcp_servers` must reference an MCP server in the workflow

### 4. Integration Node Validation

- Must have an `integration_instance_id`
- Must have an `action_id`

### 5. Task Node Validation

- `warm_transfer` tasks must have a `transfer_phone_number`
- `get_dtmf` tasks must have `dtmf_num_digits >= 1`

### 6. Global Node Validation

- Must have a `trigger_description` (what triggers the global escalation)
- `target_node_id` must reference a node that exists

### 7. Edge Validation

- `source` and `target` must reference existing nodes
- Rule edges must have:
  - `rule_variable` (what to check, e.g., `"parameters.issue_type"`)
  - `rule_operator` (how to check, e.g., `"equals"`)

### 8. Connectivity Check

Every node must be reachable:
- It's the entry node, OR
- It's a global node's target, OR
- It has at least one incoming edge

Orphaned nodes (unreachable) generate a warning.

## Output

```python
@dataclass
class ValidationError:
    path: str       # Where the error is, e.g., "nodes[2]" or "edges[0]"
    message: str    # What's wrong

@dataclass
class ValidationResult:
    is_valid: bool
    errors: list[ValidationError]
```

## Example Errors

| Path | Message |
|------|---------|
| `entry_node_id` | `Entry node 'node_xyz' not found in graph` |
| `nodes[2]` | `Conversation node references unknown tool 'bad_tool'` |
| `edges[0]` | `Edge source 'missing_node' not found` |
| `edges[1]` | `Rule edge missing rule_variable` |
| `nodes[3]` | `Node 'node_orphan' has no incoming edges and is not the entry node` |
