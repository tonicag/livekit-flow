import { useCallback } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  type OnSelectionChangeParams,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import { nodeTypes } from "./nodes";
import { edgeTypes } from "./edges";
import { useWorkflow } from "../../hooks/useWorkflow";

export default function ReactFlowCanvas() {
  const nodes = useWorkflow((s) => s.nodes);
  const edges = useWorkflow((s) => s.edges);
  const onNodesChange = useWorkflow((s) => s.onNodesChange);
  const onEdgesChange = useWorkflow((s) => s.onEdgesChange);
  const onConnect = useWorkflow((s) => s.onConnect);
  const setSelectedNodeId = useWorkflow((s) => s.setSelectedNodeId);
  const setSelectedEdgeId = useWorkflow((s) => s.setSelectedEdgeId);

  const onSelectionChange = useCallback(
    ({ nodes: selNodes, edges: selEdges }: OnSelectionChangeParams) => {
      if (selNodes.length > 0) {
        setSelectedNodeId(selNodes[0].id);
      } else if (selEdges.length > 0) {
        setSelectedEdgeId(selEdges[0].id);
      } else {
        setSelectedNodeId(null);
      }
    },
    [setSelectedNodeId, setSelectedEdgeId]
  );

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onConnect={onConnect}
      onSelectionChange={onSelectionChange}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      defaultEdgeOptions={{ type: "conditional" }}
      fitView
      className="bg-slate-900"
      deleteKeyCode={["Backspace", "Delete"]}
    >
      <Background color="#334155" gap={20} />
      <Controls className="!bg-slate-800 !border-slate-600 !text-slate-300 [&>button]:!bg-slate-700 [&>button]:!border-slate-600 [&>button]:!text-slate-300" />
      <MiniMap
        nodeStrokeColor="#475569"
        nodeColor="#1e293b"
        maskColor="rgba(15, 23, 42, 0.7)"
        className="!bg-slate-800 !border-slate-600"
      />
    </ReactFlow>
  );
}
