/**
 * Hook to import a JSON workflow schema into React Flow state.
 */

import { useCallback } from "react";
import { useWorkflow } from "./useWorkflow";
import type { WorkflowGraph, EdgeData } from "../lib/schema";
import type { Node as RFNode, Edge as RFEdge } from "@xyflow/react";

export function useGraphImport() {
  const loadWorkflow = useWorkflow((s) => s.loadWorkflow);

  const importGraph = useCallback(
    (graph: WorkflowGraph) => {
      const nodes: RFNode[] = graph.nodes.map((wn) => ({
        id: wn.id,
        type: wn.type,
        position: wn.position,
        data: wn.data as any,
      }));

      const edges: RFEdge[] = graph.edges.map((we) => ({
        id: we.id,
        source: we.source,
        target: we.target,
        type: "conditional",
        label: we.label || (we.data as EdgeData)?.ai_condition || "",
        data: we.data as any,
      }));

      loadWorkflow({
        id: graph.id,
        name: graph.name,
        entry_node_id: graph.entry_node_id,
        global_config: graph.global_config,
        parameters: graph.parameters,
        tools: graph.tools,
        mcp_servers: graph.mcp_servers,
        integrations: graph.integrations || [],
        nodes,
        edges,
      });
    },
    [loadWorkflow]
  );

  return importGraph;
}
