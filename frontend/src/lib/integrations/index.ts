/**
 * Frontend integration registry.
 *
 * Metadata-only mirrors of the Python integration definitions.
 * Used for rendering config UI (credential fields, action picker, input params).
 */

export interface CredentialFieldDef {
  name: string;
  label: string;
  type: "password" | "text";
  required: boolean;
  description: string;
}

export interface ActionParamDef {
  name: string;
  type: "string" | "number" | "boolean";
  description: string;
  required: boolean;
}

export interface ActionDef {
  id: string;
  name: string;
  description: string;
  params: ActionParamDef[];
}

export interface IntegrationDef {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: string;
  credential_fields: CredentialFieldDef[];
  actions: ActionDef[];
}

const registry: Map<string, IntegrationDef> = new Map();

export function registerIntegration(def: IntegrationDef): void {
  registry.set(def.id, def);
}

export function getIntegration(id: string): IntegrationDef | undefined {
  return registry.get(id);
}

export function allIntegrations(): IntegrationDef[] {
  return Array.from(registry.values());
}

// Load built-in integrations
import { hubspotDef } from "./hubspot";
registerIntegration(hubspotDef);
