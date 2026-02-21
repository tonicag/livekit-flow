import { useCallback, useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ReactFlowProvider } from "@xyflow/react";

import ReactFlowCanvas from "../components/builder/ReactFlowCanvas";
import Toolbar from "../components/builder/Toolbar";
import ConfigSidebar from "../components/builder/ConfigSidebar";
import { useWorkflow } from "../hooks/useWorkflow";
import { useGraphExport } from "../hooks/useGraphExport";
import { useGraphImport } from "../hooks/useGraphImport";
import * as api from "../lib/api";
import type { WorkflowGraph } from "../lib/schema";

export default function WorkflowBuilderPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const reset = useWorkflow((s) => s.reset);
  const setWorkflowId = useWorkflow((s) => s.setWorkflowId);
  const exportGraph = useGraphExport();
  const importGraph = useGraphImport();
  const [loading, setLoading] = useState(!!id);

  // Load existing workflow
  useEffect(() => {
    if (id) {
      setLoading(true);
      api
        .getWorkflow(id)
        .then((data) => importGraph(data as unknown as WorkflowGraph))
        .catch((err) => {
          console.error("Failed to load workflow:", err);
          reset();
        })
        .finally(() => setLoading(false));
    } else {
      reset();
    }
  }, [id, importGraph, reset]);

  const handleSave = useCallback(async () => {
    const graph = exportGraph();
    try {
      if (graph.id) {
        await api.updateWorkflow(graph.id, graph as unknown as Record<string, unknown>);
      } else {
        const saved = await api.createWorkflow(graph as unknown as Record<string, unknown>);
        const newId = (saved as any).id;
        setWorkflowId(newId);
        navigate(`/builder/${newId}`, { replace: true });
      }
      alert("Saved!");
    } catch (err) {
      console.error("Save failed:", err);
      alert("Save failed. Check console.");
    }
  }, [exportGraph, setWorkflowId, navigate]);

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-900 text-slate-400">
        Loading workflow...
      </div>
    );
  }

  return (
    <ReactFlowProvider>
      <div className="h-screen flex flex-col bg-slate-900">
        <Toolbar onSave={handleSave} />

        <div className="flex flex-1 overflow-hidden">
          <div className="flex-1">
            <ReactFlowCanvas />
          </div>
          <ConfigSidebar getWorkflow={exportGraph} />
        </div>
      </div>
    </ReactFlowProvider>
  );
}
