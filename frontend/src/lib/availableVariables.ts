/**
 * Computes which variables are available at each node/edge based on upstream producers.
 *
 * Uses forward BFS from entry_node_id. Parameters are always available (global declarations).
 * Variables are topology-dependent — only shown when an upstream node produces them.
 */

import type { Node as RFNode, Edge as RFEdge } from "@xyflow/react";
import type { Parameter } from "./schema";

export interface AvailableVariable {
  /** Full path, e.g. "parameters.customer_name" or "variables.api_result" */
  path: string;
  /** Display name, e.g. "customer_name" or "api_result" */
  name: string;
  /** "parameter" or "variable" */
  kind: "parameter" | "variable";
  /** Node that produces this variable (only for variables) */
  sourceNodeId?: string;
  /** Display name of the source node */
  sourceNodeName?: string;
  /** Type of the source node */
  sourceNodeType?: string;
}

export interface AvailableVariablesMap {
  /** Variables available at each node (by node ID) */
  nodes: Record<string, AvailableVariable[]>;
  /** Variables available at each edge (by edge ID) — union of source node's available + source node's produced */
  edges: Record<string, AvailableVariable[]>;
}

/**
 * Extracts the output variable a node produces, if any.
 */
function getProducedVariable(node: RFNode): AvailableVariable | null {
  const data = node.data as Record<string, unknown>;
  const name = (data.name as string) || node.id;

  if (node.type === "tool_call" || node.type === "api_request" || node.type === "integration") {
    const outputVar = data.output_variable as string;
    if (outputVar) {
      return {
        path: `variables.${outputVar}`,
        name: outputVar,
        kind: "variable",
        sourceNodeId: node.id,
        sourceNodeName: name,
        sourceNodeType: node.type,
      };
    }
  }

  if (node.type === "task") {
    const resultVar = data.result_variable as string;
    if (resultVar) {
      return {
        path: `variables.${resultVar}`,
        name: resultVar,
        kind: "variable",
        sourceNodeId: node.id,
        sourceNodeName: name,
        sourceNodeType: node.type,
      };
    }
  }

  return null;
}

/**
 * Compute available variables for all nodes and edges via forward BFS.
 */
export function computeAvailableVariables(
  nodes: RFNode[],
  edges: RFEdge[],
  parameters: Parameter[],
  entryNodeId: string,
): AvailableVariablesMap {
  const result: AvailableVariablesMap = { nodes: {}, edges: {} };

  if (!entryNodeId) return result;

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  // Build adjacency list: nodeId -> outgoing edges
  const outgoing = new Map<string, RFEdge[]>();
  for (const edge of edges) {
    const list = outgoing.get(edge.source) || [];
    list.push(edge);
    outgoing.set(edge.source, list);
  }

  // Parameters are always available (global)
  const paramVars: AvailableVariable[] = parameters.map((p) => ({
    path: `parameters.${p.name}`,
    name: p.name,
    kind: "parameter" as const,
  }));

  // BFS state: nodeId -> set of variable paths available at that node
  const nodeVarPaths = new Map<string, Set<string>>();
  // nodeId -> full AvailableVariable[] (variables only, parameters added at the end)
  const nodeVarMap = new Map<string, Map<string, AvailableVariable>>();

  const queue: string[] = [entryNodeId];
  nodeVarPaths.set(entryNodeId, new Set());
  nodeVarMap.set(entryNodeId, new Map());

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    const currentNode = nodeMap.get(currentId);
    if (!currentNode) continue;

    const currentPaths = nodeVarPaths.get(currentId)!;
    const currentVars = nodeVarMap.get(currentId)!;

    // Compute what this node produces
    const produced = getProducedVariable(currentNode);

    // Variables available after this node = current + produced
    const afterPaths = new Set(currentPaths);
    const afterVars = new Map(currentVars);
    if (produced) {
      afterPaths.add(produced.path);
      afterVars.set(produced.path, produced);
    }

    // Propagate to outgoing edges and their targets
    for (const edge of outgoing.get(currentId) || []) {
      // Edge has access to everything available after the source node
      const edgeVarList = [...paramVars, ...afterVars.values()];
      result.edges[edge.id] = edgeVarList;

      // Target node: merge (union) with what it already has
      const targetPaths = nodeVarPaths.get(edge.target);
      if (!targetPaths) {
        // First time visiting this target
        nodeVarPaths.set(edge.target, new Set(afterPaths));
        nodeVarMap.set(edge.target, new Map(afterVars));
        queue.push(edge.target);
      } else {
        // Merge: add any new variables (union at merge points)
        let changed = false;
        for (const path of afterPaths) {
          if (!targetPaths.has(path)) {
            targetPaths.add(path);
            nodeVarMap.get(edge.target)!.set(path, afterVars.get(path)!);
            changed = true;
          }
        }
        if (changed) {
          queue.push(edge.target);
        }
      }
    }
  }

  // Build final result: nodes get parameters + their upstream variables
  for (const [nodeId, varMap] of nodeVarMap) {
    result.nodes[nodeId] = [...paramVars, ...varMap.values()];
  }

  return result;
}
