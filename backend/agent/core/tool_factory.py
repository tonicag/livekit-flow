"""Creates function tools dynamically from workflow JSON definitions.

Tool types:
- Webhook tools: HTTP calls to external APIs
- Parameter extraction tools: Store user-provided values
- Handoff tools: Transfer to another agent (from edges)
- Global escalation tools: Reachable from any conversation node
"""

from __future__ import annotations

import json
import logging
from typing import Any

import httpx
from livekit.agents import function_tool, RunContext

from .graph import ToolDef, Parameter, Edge, Node, GlobalNodeData, IntegrationActionRef, IntegrationInstance
from .session_state import WorkflowSession, resolve_template, resolve_dict_template

logger = logging.getLogger(__name__)


def create_webhook_tool(tool_def: ToolDef):
    """Create a function_tool that makes an HTTP request to a webhook."""
    raw_schema = {
        "name": tool_def.name,
        "description": tool_def.description or f"Call the {tool_def.name} webhook",
        "parameters": tool_def.parameters or {"type": "object", "properties": {}},
    }

    async def handler(raw_arguments: dict[str, object], context: RunContext[WorkflowSession]):
        session_state = context.userdata
        wh = tool_def.webhook

        # Resolve templates in URL
        url = resolve_template(wh.url, session_state)

        # Resolve templates in headers
        headers = {}
        for k, v in wh.headers.items():
            headers[k] = resolve_template(v, session_state)

        # Build body if POST/PUT/PATCH
        body = None
        if wh.method.upper() in ("POST", "PUT", "PATCH"):
            if wh.body_template:
                body = resolve_dict_template(wh.body_template, session_state)
            elif raw_arguments:
                body = dict(raw_arguments)

        # Also resolve any template vars in URL using raw_arguments
        for key, val in raw_arguments.items():
            url = url.replace(f"{{{{{key}}}}}", str(val))

        try:
            async with httpx.AsyncClient(timeout=wh.timeout_seconds) as client:
                response = await client.request(
                    method=wh.method.upper(),
                    url=url,
                    headers=headers,
                    json=body,
                )
                try:
                    return response.json()
                except Exception:
                    return response.text
        except httpx.ConnectError:
            logger.warning(f"Webhook '{tool_def.name}' failed: could not connect to {url}")
            return f"Error: could not connect to {url}. The service may be unavailable."
        except httpx.TimeoutException:
            logger.warning(f"Webhook '{tool_def.name}' timed out after {wh.timeout_seconds}s")
            return f"Error: request to {url} timed out after {wh.timeout_seconds} seconds."
        except httpx.HTTPError as e:
            logger.warning(f"Webhook '{tool_def.name}' failed: {e}")
            return f"Error: request failed — {e}"

    return function_tool(handler, raw_schema=raw_schema)


def create_parameter_extraction_tool(param: Parameter):
    """Create a function_tool that stores a parameter value from the conversation."""
    type_map = {
        "string": "string",
        "number": "number",
        "boolean": "boolean",
        "enum": "string",
    }
    json_type = type_map.get(param.type, "string")

    properties: dict[str, Any] = {
        "value": {"type": json_type, "description": param.description or f"The {param.name} value"},
    }
    if param.type == "enum" and param.enum_values:
        properties["value"]["enum"] = param.enum_values

    raw_schema = {
        "name": f"set_{param.name}",
        "description": f"Record the {param.name} when the user provides it. {param.description}",
        "parameters": {
            "type": "object",
            "properties": properties,
            "required": ["value"],
        },
    }

    async def handler(raw_arguments: dict[str, object], context: RunContext[WorkflowSession]):
        from .condition_engine import evaluate_edge_rule

        value = raw_arguments.get("value")
        session_state = context.userdata
        session_state.set_parameter(param.name, value)
        logger.info(f"Parameter '{param.name}' set to: {value}")

        # After setting a parameter, check outgoing rule edges from the current node.
        # If a rule edge now matches, trigger an immediate handoff.
        current_node_id = session_state.current_node_id
        if current_node_id and session_state.graph:
            edges = session_state.graph.get_edges_from(current_node_id)
            for edge in edges:
                if edge.data.condition_type == "rule":
                    if evaluate_edge_rule(edge.data, session_state):
                        target_agent = session_state.agents.get(edge.target)
                        if target_agent:
                            logger.info(
                                f"Rule edge matched after setting '{param.name}', "
                                f"handing off from {current_node_id} to {edge.target}"
                            )
                            session_state.prev_agent = context.session.current_agent
                            return target_agent, f"Routing based on {param.name}"

        return f"Recorded {param.name}: {value}"

    return function_tool(handler, raw_schema=raw_schema)


def create_handoff_tool(edge: Edge, target_node: Node, session_state: WorkflowSession):
    """Create a function_tool that returns the target agent for handoff.

    The LLM decides when to call this tool based on the edge's ai_condition description.
    """
    safe_name = f"transfer_to_{target_node.id}".replace("-", "_")
    base_description = edge.data.ai_condition or edge.label or f"Transfer to {getattr(target_node.data, 'name', target_node.id)}"

    raw_schema = {
        "name": safe_name,
        "description": base_description,
        "parameters": {"type": "object", "properties": {}},
    }

    async def handler(raw_arguments: dict[str, object], context: RunContext[WorkflowSession]):
        target_agent = context.userdata.agents.get(target_node.id)
        if target_agent is None:
            logger.error(f"Target agent for node {target_node.id} not found")
            return "Transfer failed - agent not available"
        context.userdata.prev_agent = context.session.current_agent
        target_name = getattr(target_node.data, "name", target_node.id)
        return target_agent, f"Transferring to {target_name}"

    tool = function_tool(handler, raw_schema=raw_schema)
    # Attach metadata for runtime re-resolution of AI context variables
    tool._edge_data = edge.data
    tool._base_description = base_description
    return tool


def create_integration_tool(
    ref: IntegrationActionRef,
    instance: IntegrationInstance,
):
    """Create a function_tool that executes an integration action.

    Used when an integration action is attached as a tool on a conversation node
    (LLM decides when to call it).
    """
    from integrations import get_integration

    defn = get_integration(instance.integration_id)
    if not defn:
        raise ValueError(f"Integration '{instance.integration_id}' not found in registry")
    action = defn.get_action(ref.action_id)
    if not action:
        raise ValueError(f"Action '{ref.action_id}' not found in integration '{instance.integration_id}'")

    # Build JSON schema for the action's parameters
    properties: dict[str, Any] = {}
    required: list[str] = []
    for param in action.params:
        type_map = {"string": "string", "number": "number", "boolean": "boolean"}
        properties[param.name] = {
            "type": type_map.get(param.type, "string"),
            "description": param.description or param.name,
        }
        if param.required:
            required.append(param.name)

    raw_schema = {
        "name": f"{instance.integration_id}_{action.id}",
        "description": action.description,
        "parameters": {
            "type": "object",
            "properties": properties,
            "required": required,
        },
    }

    async def handler(raw_arguments: dict[str, object], context: RunContext[WorkflowSession]):
        session_state = context.userdata

        # Merge input_mapping (pre-configured) with LLM-provided arguments
        inputs = {}
        for key, template in ref.input_mapping.items():
            inputs[key] = resolve_template(template, session_state)
        # LLM-provided arguments override input_mapping
        inputs.update(raw_arguments)

        if action.execute is None:
            return {"error": f"Action '{action.id}' has no execute function"}

        result = await action.execute(instance.credentials, inputs, session_state)

        if ref.output_variable:
            session_state.set_variable(ref.output_variable, result)
            logger.info(f"Integration result stored in '{ref.output_variable}'")

        return result

    return function_tool(handler, raw_schema=raw_schema)


def create_global_escalation_tool(global_node: Node, session_state: WorkflowSession):
    """Create a function_tool for a global node, injectable into all conversation agents."""
    gdata: GlobalNodeData = global_node.data
    safe_name = f"escalate_{global_node.id}".replace("-", "_")

    raw_schema = {
        "name": safe_name,
        "description": gdata.trigger_description,
        "parameters": {"type": "object", "properties": {}},
    }

    async def handler(raw_arguments: dict[str, object], context: RunContext[WorkflowSession]):
        target_id = gdata.target_node_id
        target_agent = context.userdata.agents.get(target_id)
        if target_agent is None:
            logger.error(f"Global escalation target {target_id} not found")
            return "Escalation failed - agent not available"
        context.userdata.prev_agent = context.session.current_agent
        return target_agent, f"Escalating to {gdata.name}"

    return function_tool(handler, raw_schema=raw_schema)
