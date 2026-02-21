"""Base classes for integration definitions."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Callable, Awaitable

from core.session_state import WorkflowSession


@dataclass
class CredentialField:
    """Describes a single credential the integration needs (e.g. API key)."""
    name: str
    label: str
    type: str = "password"  # "password" | "text"
    required: bool = True
    description: str = ""


@dataclass
class ActionParam:
    """Describes an input parameter for an integration action."""
    name: str
    type: str = "string"  # "string" | "number" | "boolean"
    description: str = ""
    required: bool = True


# Action execute function signature:
#   async def execute(credentials: dict, inputs: dict, session: WorkflowSession) -> Any
ExecuteFn = Callable[[dict[str, str], dict[str, Any], WorkflowSession], Awaitable[Any]]


@dataclass
class ActionDef:
    """Defines a single action within an integration."""
    id: str
    name: str
    description: str
    params: list[ActionParam] = field(default_factory=list)
    execute: ExecuteFn | None = None


@dataclass
class IntegrationDef:
    """Defines an integration provider (e.g. HubSpot, Slack)."""
    id: str
    name: str
    description: str
    icon: str = ""
    category: str = ""  # "crm", "communication", "calendar", etc.
    credential_fields: list[CredentialField] = field(default_factory=list)
    actions: list[ActionDef] = field(default_factory=list)

    def get_action(self, action_id: str) -> ActionDef | None:
        for a in self.actions:
            if a.id == action_id:
                return a
        return None
