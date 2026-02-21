"""HubSpot CRM integration.

Actions:
- lookup_contact: Search for a contact by email address
- create_contact: Create a new contact
"""

from __future__ import annotations

import logging
from typing import Any

import httpx

from core.session_state import WorkflowSession
from .base import IntegrationDef, ActionDef, ActionParam, CredentialField
from . import register

logger = logging.getLogger(__name__)

HUBSPOT_API_BASE = "https://api.hubapi.com"


async def _lookup_contact(
    credentials: dict[str, str],
    inputs: dict[str, Any],
    session: WorkflowSession,
) -> Any:
    """Search for a HubSpot contact by email."""
    api_key = credentials.get("api_key", "")
    email = inputs.get("email", "")

    if not api_key:
        return {"error": "HubSpot API key not configured"}
    if not email:
        return {"error": "Email is required"}

    url = f"{HUBSPOT_API_BASE}/crm/v3/objects/contacts/search"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    body = {
        "filterGroups": [
            {
                "filters": [
                    {
                        "propertyName": "email",
                        "operator": "EQ",
                        "value": email,
                    }
                ]
            }
        ],
        "properties": ["firstname", "lastname", "email", "phone", "company"],
    }

    try:
        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.post(url, headers=headers, json=body)
            data = resp.json()

            if resp.status_code != 200:
                return {"error": f"HubSpot API error: {data.get('message', resp.status_code)}"}

            results = data.get("results", [])
            if not results:
                return {"found": False, "message": f"No contact found with email {email}"}

            contact = results[0].get("properties", {})
            return {
                "found": True,
                "contact": {
                    "id": results[0].get("id"),
                    "firstname": contact.get("firstname", ""),
                    "lastname": contact.get("lastname", ""),
                    "email": contact.get("email", ""),
                    "phone": contact.get("phone", ""),
                    "company": contact.get("company", ""),
                },
            }
    except Exception as e:
        logger.error(f"HubSpot lookup_contact failed: {e}")
        return {"error": str(e)}


async def _create_contact(
    credentials: dict[str, str],
    inputs: dict[str, Any],
    session: WorkflowSession,
) -> Any:
    """Create a new HubSpot contact."""
    api_key = credentials.get("api_key", "")
    if not api_key:
        return {"error": "HubSpot API key not configured"}

    email = inputs.get("email", "")
    if not email:
        return {"error": "Email is required"}

    url = f"{HUBSPOT_API_BASE}/crm/v3/objects/contacts"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    properties = {"email": email}
    if inputs.get("firstname"):
        properties["firstname"] = inputs["firstname"]
    if inputs.get("lastname"):
        properties["lastname"] = inputs["lastname"]
    if inputs.get("phone"):
        properties["phone"] = inputs["phone"]

    try:
        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.post(url, headers=headers, json={"properties": properties})
            data = resp.json()

            if resp.status_code not in (200, 201):
                return {"error": f"HubSpot API error: {data.get('message', resp.status_code)}"}

            return {
                "created": True,
                "contact_id": data.get("id"),
                "properties": data.get("properties", {}),
            }
    except Exception as e:
        logger.error(f"HubSpot create_contact failed: {e}")
        return {"error": str(e)}


hubspot_def = IntegrationDef(
    id="hubspot",
    name="HubSpot",
    description="CRM integration for contacts, companies, and deals",
    icon="hubspot",
    category="crm",
    credential_fields=[
        CredentialField(
            name="api_key",
            label="Private App Token",
            type="password",
            description="HubSpot Private App access token",
        ),
    ],
    actions=[
        ActionDef(
            id="lookup_contact",
            name="Lookup Contact",
            description="Search for a contact by email address",
            params=[
                ActionParam(name="email", type="string", description="Email address to search for"),
            ],
            execute=_lookup_contact,
        ),
        ActionDef(
            id="create_contact",
            name="Create Contact",
            description="Create a new contact in HubSpot",
            params=[
                ActionParam(name="email", type="string", description="Contact email address"),
                ActionParam(name="firstname", type="string", description="First name", required=False),
                ActionParam(name="lastname", type="string", description="Last name", required=False),
                ActionParam(name="phone", type="string", description="Phone number", required=False),
            ],
            execute=_create_contact,
        ),
    ],
)

register(hubspot_def)
