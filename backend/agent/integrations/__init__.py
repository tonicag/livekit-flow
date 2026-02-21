"""Integration registry.

Usage:
    from integrations import get_integration, all_integrations

    defn = get_integration("hubspot")
    action = defn.get_action("lookup_contact")
"""

from __future__ import annotations

from .base import IntegrationDef

_registry: dict[str, IntegrationDef] = {}
_loaded = False


def register(defn: IntegrationDef) -> None:
    """Register an integration definition."""
    _registry[defn.id] = defn


def get_integration(integration_id: str) -> IntegrationDef | None:
    """Get an integration definition by ID."""
    _ensure_loaded()
    return _registry.get(integration_id)


def all_integrations() -> list[IntegrationDef]:
    """Return all registered integration definitions."""
    _ensure_loaded()
    return list(_registry.values())


def _ensure_loaded() -> None:
    """Lazy-load built-in integrations on first access."""
    global _loaded
    if _loaded:
        return
    _loaded = True
    _load_builtins()


def _load_builtins() -> None:
    """Import built-in integration modules (each calls register())."""
    from . import hubspot  # noqa: F401
