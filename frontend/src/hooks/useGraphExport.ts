/**
 * Hook to export React Flow state to the JSON workflow schema.
 */

import { useCallback } from "react";
import { useWorkflow } from "./useWorkflow";
import type { WorkflowGraph, WorkflowNode, WorkflowEdge, EdgeData, NodeType } from "../lib/schema";

export function useGraphExport() {
  const state = useWorkflow();

  const exportGraph = useCallback((): WorkflowGraph => {
    const nodes: WorkflowNode[] = state.nodes.map((rfNode) => ({
      id: rfNode.id,
      type: rfNode.type as NodeType,
      position: { x: rfNode.position.x, y: rfNode.position.y },
      data: rfNode.data as unknown as WorkflowNode["data"],
    }));

    const edges: WorkflowEdge[] = state.edges.map((rfEdge) => ({
      id: rfEdge.id,
      source: rfEdge.source,
      target: rfEdge.target,
      label: (rfEdge.label as string) || "",
      data: (rfEdge.data as unknown as EdgeData) || { condition_type: "ai", ai_condition: "" },
    }));

    return {
      version: "1.0",
      id: state.workflowId,
      name: state.workflowName,
      global_config: state.globalConfig,
      parameters: state.parameters,
      tools: state.tools,
      mcp_servers: state.mcpServers,
      integrations: state.integrations,
      nodes,
      edges,
      entry_node_id: state.entryNodeId,
    };
  }, [state]);

  return exportGraph;
}
