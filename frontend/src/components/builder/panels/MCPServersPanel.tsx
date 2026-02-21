import { useState } from "react";
import { useWorkflow } from "../../../hooks/useWorkflow";
import { FormField, FormSelect } from "../form";
import { Button } from "@/components/ui/button";

export default function MCPServersPanel() {
  const servers = useWorkflow((s) => s.mcpServers);
  const addServer = useWorkflow((s) => s.addMcpServer);
  const removeServer = useWorkflow((s) => s.removeMcpServer);
  const setServers = useWorkflow((s) => s.setMcpServers);

  const [editingId, setEditingId] = useState<string | null>(null);

  const handleAdd = () => {
    const id = `mcp_${Date.now().toString(36)}`;
    addServer({ id, name: "New MCP Server", type: "http", url: "", allowed_tools: [] });
    setEditingId(id);
  };

  const updateServer = (id: string, field: string, value: string) => {
    setServers(servers.map((s) => (s.id === id ? { ...s, [field]: value } : s)));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">MCP Servers</h3>
        <Button variant="secondary" size="sm" onClick={handleAdd} className="h-6 text-[10px] px-2">
          + Add
        </Button>
      </div>

      {servers.map((server) => (
        <div key={server.id} className="bg-slate-800 border border-slate-700 rounded p-2 space-y-1">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setEditingId(editingId === server.id ? null : server.id)}
              className="text-xs text-indigo-400 font-medium hover:text-indigo-300"
            >
              {server.name}
            </button>
            <button onClick={() => removeServer(server.id)} className="text-xs text-red-400 hover:text-red-300">
              Remove
            </button>
          </div>

          {editingId === server.id && (
            <div className="space-y-2 pt-1">
              <FormField label="Name" value={server.name} onChange={(v) => updateServer(server.id, "name", v)} placeholder="Server name" />
              <FormField label="URL" value={server.url} onChange={(v) => updateServer(server.id, "url", v)} placeholder="https://mcp-server.example.com/sse" />
              <FormSelect
                label="Transport"
                value={server.type}
                onChange={(v) => updateServer(server.id, "type", v)}
                options={[
                  { value: "http", label: "HTTP" },
                  { value: "stdio", label: "Stdio" },
                ]}
              />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
