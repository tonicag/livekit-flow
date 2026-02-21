/**
 * Client-side graph validation.
 */

import type { WorkflowGraph } from "./schema";

export interface ValidationError {
  path: string;
  message: string;
}

export function validateWorkflow(graph: WorkflowGraph): ValidationError[] {
  const errors: ValidationError[] = [];

  if (!graph.entry_node_id) {
    errors.push({ path: "entry_node_id", message: "Entry node is required" });
  }

  if (graph.nodes.length === 0) {
    errors.push({ path: "nodes", message: "Workflow must have at least one node" });
  }

  const nodeIds = new Set(graph.nodes.map((n) => n.id));

  // Entry node must exist
  if (graph.entry_node_id && !nodeIds.has(graph.entry_node_id)) {
    errors.push({ path: "entry_node_id", message: `Entry node '${graph.entry_node_id}' not found` });
  }

  // Validate edge references
  for (const edge of graph.edges) {
    if (!nodeIds.has(edge.source)) {
      errors.push({ path: `edges[${edge.id}]`, message: `Source '${edge.source}' not found` });
    }
    if (!nodeIds.has(edge.target)) {
      errors.push({ path: `edges[${edge.id}]`, message: `Target '${edge.target}' not found` });
    }
    // Rule edges must have variable and operator
    if (edge.data?.condition_type === "rule") {
      if (!edge.data.rule_variable) {
        errors.push({ path: `edges[${edge.id}]`, message: "Rule edge must have a variable" });
      }
      if (!edge.data.rule_operator) {
        errors.push({ path: `edges[${edge.id}]`, message: "Rule edge must have an operator" });
      }
    }
  }

  // Validate tool references in conversation nodes
  const toolIds = new Set(graph.tools.map((t) => t.id));
  const mcpIds = new Set(graph.mcp_servers.map((m) => m.id));
  const paramNames = new Set(graph.parameters.map((p) => p.name));
  const integrationIds = new Set((graph.integrations || []).map((i) => i.id));

  for (const node of graph.nodes) {
    if (node.type === "conversation") {
      const data = node.data as { tools: string[]; mcp_servers: string[]; extract_parameters: string[]; integration_tools?: { integration_instance_id: string; action_id: string }[] };
      for (const tid of data.tools) {
        if (!toolIds.has(tid)) {
          errors.push({ path: `nodes[${node.id}].tools`, message: `Tool '${tid}' not defined` });
        }
      }
      for (const mid of data.mcp_servers) {
        if (!mcpIds.has(mid)) {
          errors.push({ path: `nodes[${node.id}].mcp_servers`, message: `MCP server '${mid}' not defined` });
        }
      }
      for (const pn of data.extract_parameters) {
        if (!paramNames.has(pn)) {
          errors.push({ path: `nodes[${node.id}].extract_parameters`, message: `Parameter '${pn}' not defined` });
        }
      }
      for (const intRef of data.integration_tools || []) {
        if (!integrationIds.has(intRef.integration_instance_id)) {
          errors.push({ path: `nodes[${node.id}].integration_tools`, message: `Integration instance '${intRef.integration_instance_id}' not found` });
        }
      }
    }
    if (node.type === "integration") {
      const data = node.data as { integration_instance_id: string; action_id: string };
      if (!data.integration_instance_id) {
        errors.push({ path: `nodes[${node.id}]`, message: "Integration node must reference an integration instance" });
      } else if (!integrationIds.has(data.integration_instance_id)) {
        errors.push({ path: `nodes[${node.id}]`, message: `Integration instance '${data.integration_instance_id}' not found` });
      }
      if (!data.action_id) {
        errors.push({ path: `nodes[${node.id}]`, message: "Integration node must specify an action" });
      }
    }
    if (node.type === "task") {
      const data = node.data as { task_type: string; transfer_phone_number?: string; dtmf_num_digits?: number; tools?: string[]; mcp_servers?: string[] };
      if (!data.task_type) {
        errors.push({ path: `nodes[${node.id}]`, message: "Task node must have a task_type" });
      }
      if (data.task_type === "warm_transfer" && !data.transfer_phone_number) {
        errors.push({ path: `nodes[${node.id}]`, message: "Warm transfer task requires a phone number" });
      }
      if (data.task_type === "get_dtmf" && data.dtmf_num_digits != null && data.dtmf_num_digits < 1) {
        errors.push({ path: `nodes[${node.id}]`, message: "DTMF digits must be at least 1" });
      }
      for (const tid of data.tools || []) {
        if (!toolIds.has(tid)) {
          errors.push({ path: `nodes[${node.id}].tools`, message: `Tool '${tid}' not defined` });
        }
      }
      for (const mid of data.mcp_servers || []) {
        if (!mcpIds.has(mid)) {
          errors.push({ path: `nodes[${node.id}].mcp_servers`, message: `MCP server '${mid}' not defined` });
        }
      }
    }
  }

  return errors;
}
