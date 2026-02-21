/**
 * HubSpot integration metadata (frontend mirror of backend/agent/integrations/hubspot.py).
 */

import type { IntegrationDef } from "./index";

export const hubspotDef: IntegrationDef = {
  id: "hubspot",
  name: "HubSpot",
  description: "CRM integration for contacts, companies, and deals",
  icon: "hubspot",
  category: "crm",
  credential_fields: [
    {
      name: "api_key",
      label: "Private App Token",
      type: "password",
      required: true,
      description: "HubSpot Private App access token",
    },
  ],
  actions: [
    {
      id: "lookup_contact",
      name: "Lookup Contact",
      description: "Search for a contact by email address",
      params: [
        { name: "email", type: "string", description: "Email address to search for", required: true },
      ],
    },
    {
      id: "create_contact",
      name: "Create Contact",
      description: "Create a new contact in HubSpot",
      params: [
        { name: "email", type: "string", description: "Contact email address", required: true },
        { name: "firstname", type: "string", description: "First name", required: false },
        { name: "lastname", type: "string", description: "Last name", required: false },
        { name: "phone", type: "string", description: "Phone number", required: false },
      ],
    },
  ],
};
