# Integrations System

## What This Does

The integrations system lets workflows use external services (like HubSpot CRM) without writing custom code. Integrations are registered as plugins with defined actions, credentials, and parameters.

## Architecture

```
integrations/
  __init__.py      # Registry — register, get, list integrations
  base.py          # Base classes (IntegrationDef, ActionDef, etc.)
  hubspot.py       # Example integration
```

## How It Works

### 1. Define an Integration (e.g., hubspot.py)

```python
from .base import IntegrationDef, ActionDef, ActionParam, CredentialField

hubspot_integration = IntegrationDef(
    id="hubspot",
    name="HubSpot",
    description="HubSpot CRM integration",
    icon="hubspot",
    category="crm",
    credential_fields=[
        CredentialField(
            name="api_key",
            label="Private App Token",
            type="password",
            required=True,
        )
    ],
    actions=[
        ActionDef(
            id="lookup_contact",
            name="Lookup Contact",
            description="Search for a contact by email in HubSpot",
            params=[
                ActionParam(name="email", type="string", description="Email to search", required=True)
            ],
            execute=_lookup_contact,  # async function that does the actual work
        ),
    ],
)
```

### 2. Register It

In `integrations/__init__.py`:

```python
def _load_builtins():
    from .hubspot import hubspot_integration
    register(hubspot_integration)
```

### 3. Use in Workflow JSON

Two ways to use integrations:

**As a standalone node** (IntegrationNodeData):
```json
{
  "type": "integration",
  "data": {
    "integration_instance_id": "hubspot_1",
    "action_id": "lookup_contact",
    "input_mapping": {"email": "{{customer_email}}"},
    "output_variable": "contact_data"
  }
}
```

**As a tool on a conversation node** (integration_tools):
```json
{
  "type": "conversation",
  "data": {
    "integration_tools": [
      {
        "integration_instance_id": "hubspot_1",
        "action_id": "lookup_contact",
        "input_mapping": {"email": "{{customer_email}}"}
      }
    ]
  }
}
```

The difference: as a node, it executes automatically. As a tool, the LLM decides when to call it.

### 4. At Runtime

The `action.execute` function receives:
- `credentials` — the configured API keys (from the integration instance)
- `inputs` — resolved input values
- `session` — the WorkflowSession for access to parameters/variables

```python
async def _lookup_contact(credentials: dict, inputs: dict, session) -> dict:
    api_key = credentials["api_key"]
    email = inputs["email"]
    # Make API call to HubSpot...
    return {"found": True, "contact": {...}}
```

## Base Classes

### IntegrationDef
Top-level integration definition with:
- `id`, `name`, `description`, `icon`, `category`
- `credential_fields` — what API keys are needed
- `actions` — list of things this integration can do

### ActionDef
A single action within an integration:
- `id`, `name`, `description`
- `params` — what inputs the action needs
- `execute` — the async function that does the work

### CredentialField
Describes a credential input:
- `name`, `label`, `type` (password/text), `required`, `description`

### ActionParam
Describes an action parameter:
- `name`, `type` (string/number/boolean), `description`, `required`

## Adding a New Integration

1. Create `integrations/my_service.py`
2. Define async handler functions
3. Create an `IntegrationDef` with actions
4. Import and register in `integrations/__init__.py`'s `_load_builtins()`
