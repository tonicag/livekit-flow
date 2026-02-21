import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import * as api from "../lib/api";

export default function WorkflowListPage() {
  const [workflows, setWorkflows] = useState<api.WorkflowSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    api.listWorkflows().then(setWorkflows).catch(console.error).finally(() => setLoading(false));
  }, []);

  const handleCreate = async () => {
    navigate("/builder");
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this workflow?")) return;
    await api.deleteWorkflow(id);
    setWorkflows((ws) => ws.filter((w) => w.id !== id));
  };

  return (
    <div className="min-h-screen bg-slate-900 p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">Voice AI Workflows</h1>
            <p className="text-sm text-slate-400 mt-1">Design and test voice agent call flows</p>
          </div>
          <button
            onClick={handleCreate}
            className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg font-medium transition-colors"
          >
            + New Workflow
          </button>
        </div>

        {loading ? (
          <p className="text-slate-400">Loading...</p>
        ) : workflows.length === 0 ? (
          <div className="text-center py-16 bg-slate-800/50 rounded-xl border border-slate-700">
            <p className="text-slate-400 mb-4">No workflows yet</p>
            <button
              onClick={handleCreate}
              className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg font-medium transition-colors"
            >
              Create your first workflow
            </button>
          </div>
        ) : (
          <div className="grid gap-4">
            {workflows.map((w) => (
              <div
                key={w.id}
                className="bg-slate-800 border border-slate-700 rounded-xl p-4 flex items-center justify-between hover:border-slate-600 transition-colors"
              >
                <Link to={`/builder/${w.id}`} className="flex-1">
                  <h2 className="text-white font-medium">{w.name}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">{w.id}</p>
                </Link>
                <div className="flex gap-2">
                  <Link
                    to={`/builder/${w.id}`}
                    className="text-xs bg-slate-700 hover:bg-slate-600 text-white px-3 py-1.5 rounded transition-colors"
                  >
                    Edit
                  </Link>
                  <button
                    onClick={() => handleDelete(w.id)}
                    className="text-xs bg-red-900/50 hover:bg-red-800 text-red-300 px-3 py-1.5 rounded transition-colors"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
