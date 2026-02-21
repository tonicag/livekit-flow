"""Workflow session state (userdata) and template resolution."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from typing import Any

from .graph import WorkflowGraph


@dataclass
class WorkflowSession:
    """Shared state across all agents in a workflow session.

    This is passed as session.userdata and is available in RunContext.userdata.
    """
    graph: WorkflowGraph
    parameters: dict[str, Any] = field(default_factory=dict)
    variables: dict[str, Any] = field(default_factory=dict)  # tool_call/api_request outputs
    agents: dict[str, Any] = field(default_factory=dict)  # node_id -> Agent instance
    current_node_id: str = ""
    prev_agent: Any = None  # Previous agent before handoff (for context sharing)

    @property
    def parameters_json(self) -> str:
        return json.dumps(self.parameters, default=str)

    def set_parameter(self, name: str, value: Any) -> None:
        self.parameters[name] = value

    def get_parameter(self, name: str, default: Any = None) -> Any:
        return self.parameters.get(name, default)

    def set_variable(self, name: str, value: Any) -> None:
        self.variables[name] = value

    def get_variable(self, name: str, default: Any = None) -> Any:
        return self.variables.get(name, default)


# Template resolution pattern: {{parameters.X}}, {{X}}, {{variables.X}}, {{parameters_json}}
_TEMPLATE_PATTERN = re.compile(r"\{\{(.+?)\}\}")


def resolve_template(template: str, session: WorkflowSession) -> str:
    """Resolve {{...}} placeholders in a string using session state."""
    if not template or "{{" not in template:
        return template

    def replacer(match: re.Match) -> str:
        key = match.group(1).strip()

        if key == "parameters_json":
            return session.parameters_json

        # parameters.X
        if key.startswith("parameters."):
            param_name = key[len("parameters."):]
            val = session.parameters.get(param_name)
            return str(val) if val is not None else match.group(0)

        # variables.X
        if key.startswith("variables."):
            var_name = key[len("variables."):]
            val = session.variables.get(var_name)
            if val is None:
                return match.group(0)
            return json.dumps(val) if isinstance(val, (dict, list)) else str(val)

        # Shorthand: try parameters first, then variables
        if key in session.parameters:
            return str(session.parameters[key])
        if key in session.variables:
            val = session.variables[key]
            return json.dumps(val) if isinstance(val, (dict, list)) else str(val)

        return match.group(0)

    return _TEMPLATE_PATTERN.sub(replacer, template)


def resolve_dict_template(data: dict[str, Any], session: WorkflowSession) -> dict[str, Any]:
    """Recursively resolve templates in a dict."""
    result = {}
    for k, v in data.items():
        if isinstance(v, str):
            result[k] = resolve_template(v, session)
        elif isinstance(v, dict):
            result[k] = resolve_dict_template(v, session)
        elif isinstance(v, list):
            result[k] = [
                resolve_template(item, session) if isinstance(item, str)
                else resolve_dict_template(item, session) if isinstance(item, dict)
                else item
                for item in v
            ]
        else:
            result[k] = v
    return result
