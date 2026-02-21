"""Validates a WorkflowGraph for structural correctness."""

from __future__ import annotations

from dataclasses import dataclass, field

from .graph import WorkflowGraph, ConversationNodeData, EndCallNodeData, GlobalNodeData, IntegrationNodeData, TaskNodeData


@dataclass
class ValidationError:
    path: str
    message: str


@dataclass
class ValidationResult:
    errors: list[ValidationError] = field(default_factory=list)

    @property
    def is_valid(self) -> bool:
        return len(self.errors) == 0

    def add(self, path: str, message: str) -> None:
        self.errors.append(ValidationError(path=path, message=message))


def validate_graph(graph: WorkflowGraph) -> ValidationResult:
    result = ValidationResult()

    # Entry node must exist
    if not graph.entry_node_id:
        result.add("entry_node_id", "Entry node ID is required")
    elif graph.get_node(graph.entry_node_id) is None:
        result.add("entry_node_id", f"Entry node '{graph.entry_node_id}' not found in nodes")

    # Must have at least one node
    if not graph.nodes:
        result.add("nodes", "Workflow must have at least one node")

    node_ids = {n.id for n in graph.nodes}
    integration_ids = {i.id for i in graph.integrations}

    # Validate each node
    for node in graph.nodes:
        prefix = f"nodes[{node.id}]"

        if not node.id:
            result.add(prefix, "Node must have an id")
        if not node.type:
            result.add(prefix, "Node must have a type")

        if node.type == "conversation":
            data: ConversationNodeData = node.data
            # Validate tool references
            for tool_id in data.tools:
                if graph.get_tool_def(tool_id) is None:
                    result.add(f"{prefix}.tools", f"Tool '{tool_id}' not found in workflow tools")
            # Validate MCP references
            for mcp_id in data.mcp_servers:
                if graph.get_mcp_server(mcp_id) is None:
                    result.add(f"{prefix}.mcp_servers", f"MCP server '{mcp_id}' not found")
            # Validate parameter extraction references
            for param_name in data.extract_parameters:
                if graph.get_parameter(param_name) is None:
                    result.add(f"{prefix}.extract_parameters", f"Parameter '{param_name}' not defined")
            # Validate integration tool references
            for idx, int_ref in enumerate(data.integration_tools):
                if int_ref.integration_instance_id not in integration_ids:
                    result.add(f"{prefix}.integration_tools[{idx}]", f"Integration instance '{int_ref.integration_instance_id}' not found")

        elif node.type == "integration":
            int_data: IntegrationNodeData = node.data
            if not int_data.integration_instance_id:
                result.add(prefix, "Integration node must reference an integration instance")
            elif int_data.integration_instance_id not in integration_ids:
                result.add(prefix, f"Integration instance '{int_data.integration_instance_id}' not found")
            if not int_data.action_id:
                result.add(prefix, "Integration node must specify an action_id")

        elif node.type == "end_call":
            pass  # No strict requirements beyond what's in the schema

        elif node.type == "task":
            tdata: TaskNodeData = node.data
            if not tdata.task_type:
                result.add(prefix, "Task node must have a task_type")
            if tdata.task_type == "warm_transfer" and not tdata.transfer_phone_number:
                result.add(prefix, "Warm transfer task requires a phone number")
            if tdata.task_type == "get_dtmf" and tdata.dtmf_num_digits < 1:
                result.add(prefix, "DTMF digits must be at least 1")
            # Validate tool references on custom tasks
            for tool_id in tdata.tools:
                if graph.get_tool_def(tool_id) is None:
                    result.add(f"{prefix}.tools", f"Tool '{tool_id}' not found in workflow tools")
            for mcp_id in tdata.mcp_servers:
                if graph.get_mcp_server(mcp_id) is None:
                    result.add(f"{prefix}.mcp_servers", f"MCP server '{mcp_id}' not found")

        elif node.type == "global":
            gdata: GlobalNodeData = node.data
            if not gdata.trigger_description:
                result.add(prefix, "Global node must have a trigger_description")
            if gdata.target_node_id and gdata.target_node_id not in node_ids:
                result.add(prefix, f"Global node target '{gdata.target_node_id}' not found")

    # Validate edges
    for edge in graph.edges:
        prefix = f"edges[{edge.id}]"
        if edge.source not in node_ids:
            result.add(prefix, f"Edge source '{edge.source}' not found in nodes")
        if edge.target not in node_ids:
            result.add(prefix, f"Edge target '{edge.target}' not found in nodes")
        # Rule edges must have variable and operator
        if edge.data.condition_type == "rule":
            if not edge.data.rule_variable:
                result.add(prefix, "Rule edge must have a rule_variable")
            if not edge.data.rule_operator:
                result.add(prefix, "Rule edge must have a rule_operator")

    # Check for orphaned nodes (no incoming edge and not entry/global)
    targets = {e.target for e in graph.edges}
    global_targets = set()
    for n in graph.nodes:
        if n.type == "global" and isinstance(n.data, GlobalNodeData):
            global_targets.add(n.data.target_node_id)

    for node in graph.nodes:
        if node.type == "global":
            continue
        if node.id == graph.entry_node_id:
            continue
        if node.id not in targets and node.id not in global_targets:
            result.add(f"nodes[{node.id}]", "Node is unreachable (no incoming edges)")

    return result
