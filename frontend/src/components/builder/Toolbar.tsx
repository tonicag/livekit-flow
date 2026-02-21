import { useCallback, useState } from "react";
import {
  MessageSquare,
  Wrench,
  Globe,
  PhoneOff,
  Plug,
  Zap,
  ClipboardCheck,
  Plus,
  Download,
  Save,
  Phone,
} from "lucide-react";
import { useWorkflow } from "../../hooks/useWorkflow";
import { useGraphExport } from "../../hooks/useGraphExport";
import { validateWorkflow } from "../../lib/validation";
import type { NodeType } from "../../lib/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface ToolbarProps {
  onSave: () => void;
}

const NODE_TYPES: { type: NodeType; label: string; icon: typeof MessageSquare; color: string }[] = [
  { type: "conversation", label: "Agent", icon: MessageSquare, color: "text-blue-400" },
  { type: "tool_call", label: "Tool Call", icon: Wrench, color: "text-green-400" },
  { type: "api_request", label: "API Request", icon: Globe, color: "text-violet-400" },
  { type: "end_call", label: "End Call", icon: PhoneOff, color: "text-red-400" },
  { type: "integration", label: "Integration", icon: Plug, color: "text-teal-400" },
  { type: "global", label: "Global", icon: Zap, color: "text-orange-400" },
  { type: "task", label: "Task", icon: ClipboardCheck, color: "text-amber-400" },
];

export default function Toolbar({ onSave }: ToolbarProps) {
  const addNode = useWorkflow((s) => s.addNode);
  const workflowName = useWorkflow((s) => s.workflowName);
  const setWorkflowName = useWorkflow((s) => s.setWorkflowName);
  const setTestCallActive = useWorkflow((s) => s.setTestCallActive);
  const exportGraph = useGraphExport();
  const [showExport, setShowExport] = useState(false);

  const handleAddNode = useCallback(
    (type: NodeType) => {
      const x = 200 + Math.random() * 200;
      const y = 100 + Math.random() * 200;
      addNode(type, { x, y });
    },
    [addNode]
  );

  const handleExport = useCallback(() => {
    const graph = exportGraph();
    const errors = validateWorkflow(graph);
    if (errors.length > 0) {
      alert("Validation errors:\n" + errors.map((e) => `${e.path}: ${e.message}`).join("\n"));
      return;
    }
    navigator.clipboard.writeText(JSON.stringify(graph, null, 2));
    setShowExport(true);
    setTimeout(() => setShowExport(false), 2000);
  }, [exportGraph]);

  return (
    <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 border-b border-slate-800">
      {/* Workflow name */}
      <Input
        type="text"
        value={workflowName}
        onChange={(e) => setWorkflowName(e.target.value)}
        className="h-7 w-44 text-sm bg-slate-800 border-slate-700 text-slate-200 placeholder:text-slate-600"
        placeholder="Workflow name"
      />

      <div className="w-px h-5 bg-slate-800 mx-1" />

      {/* Add node buttons */}
      {NODE_TYPES.map(({ type, label, icon: Icon, color }) => (
        <button
          key={type}
          onClick={() => handleAddNode(type)}
          className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs px-2.5 py-1.5 rounded transition-colors border border-transparent hover:border-slate-600"
          title={`Add ${label} node`}
        >
          <Plus size={10} className="text-slate-500" />
          <Icon size={12} className={color} />
          <span className="hidden xl:inline">{label}</span>
        </button>
      ))}

      <div className="flex-1" />

      {/* Actions */}
      <Button variant="ghost" size="sm" onClick={handleExport} className="text-slate-400 text-xs h-7">
        <Download size={12} />
        {showExport ? "Copied!" : "Export"}
      </Button>

      <Button variant="outline" size="sm" onClick={onSave} className="text-slate-300 text-xs h-7 border-slate-700">
        <Save size={12} />
        Save
      </Button>

      <Button size="sm" onClick={() => setTestCallActive(true)} className="bg-blue-600 hover:bg-blue-500 text-white text-xs h-7 font-medium">
        <Phone size={12} />
        Test Call
      </Button>
    </div>
  );
}
