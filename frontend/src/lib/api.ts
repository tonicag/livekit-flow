/**
 * API client for the workflow backend.
 */

const BASE = "/api";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`API error ${res.status}: ${err}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

// --- Workflows ---

export interface WorkflowSummary {
  id: string;
  name: string;
}

export function listWorkflows(): Promise<WorkflowSummary[]> {
  return request("/workflows");
}

export function getWorkflow(id: string): Promise<Record<string, unknown>> {
  return request(`/workflows/${id}`);
}

export function createWorkflow(workflow: Record<string, unknown>): Promise<Record<string, unknown>> {
  return request("/workflows", {
    method: "POST",
    body: JSON.stringify(workflow),
  });
}

export function updateWorkflow(id: string, workflow: Record<string, unknown>): Promise<Record<string, unknown>> {
  return request(`/workflows/${id}`, {
    method: "PUT",
    body: JSON.stringify(workflow),
  });
}

export function deleteWorkflow(id: string): Promise<void> {
  return request(`/workflows/${id}`, { method: "DELETE" });
}

// --- Calls ---

export interface CallResult {
  room_name: string;
  token: string;
  livekit_url: string;
}

export function startCall(params: {
  workflow_id?: string;
  workflow?: Record<string, unknown>;
  initial_parameters?: Record<string, unknown>;
}): Promise<CallResult> {
  return request("/calls", {
    method: "POST",
    body: JSON.stringify(params),
  });
}

export function getCallToken(roomName: string, identity?: string): Promise<{ token: string; livekit_url: string }> {
  const q = identity ? `?identity=${identity}` : "";
  return request(`/calls/${roomName}/token${q}`);
}
