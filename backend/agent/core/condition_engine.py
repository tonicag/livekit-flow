"""Evaluates rule-based conditions on edges."""

from __future__ import annotations

import logging
from typing import Any

from .graph import EdgeData
from .session_state import WorkflowSession

logger = logging.getLogger(__name__)


def evaluate_edge_rule(edge_data: EdgeData, session: WorkflowSession) -> bool:
    """Evaluate a rule-based condition from an edge against session state."""
    variable = edge_data.rule_variable
    value = _resolve_variable(variable, session)
    target = edge_data.rule_value

    op = edge_data.rule_operator
    if op == "equals":
        return str(value).lower() == str(target).lower()
    elif op == "not_equals":
        return str(value).lower() != str(target).lower()
    elif op == "contains":
        return str(target).lower() in str(value).lower()
    elif op == "gt":
        try:
            return float(value) > float(target)
        except (ValueError, TypeError):
            return False
    elif op == "lt":
        try:
            return float(value) < float(target)
        except (ValueError, TypeError):
            return False
    elif op == "exists":
        return value is not None and value != ""
    elif op == "not_exists":
        return value is None or value == ""
    else:
        logger.warning(f"Unknown operator: {op}")
        return False


def _resolve_variable(path: str, session: WorkflowSession) -> Any:
    """Resolve a dotted path like 'parameters.issue_type' or 'variables.crm_contact.plan' to a value."""
    parts = path.split(".")
    if parts[0] == "parameters" and len(parts) >= 2:
        value = session.parameters.get(parts[1])
        remaining = parts[2:]
    elif parts[0] == "variables" and len(parts) >= 2:
        value = session.variables.get(parts[1])
        remaining = parts[2:]
    else:
        # Shorthand: try parameters first, then variables
        value = session.parameters.get(parts[0])
        if value is None:
            value = session.variables.get(parts[0])
        remaining = parts[1:]

    for key in remaining:
        if isinstance(value, dict):
            value = value.get(key)
        else:
            return None
    return value
