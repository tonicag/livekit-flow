/**
 * Zustand store for the workflow builder state.
 */

import { create } from "zustand";
import {
  type Node as RFNode,
  type Edge as RFEdge,
  applyNodeChanges,
  applyEdgeChanges,
  type NodeChange,
  type EdgeChange,
  type Connection,
} from "@xyflow/react";
import type {
  GlobalConfig,
  Parameter,
  ToolDef,
  MCPServerDef,
  IntegrationInstance,
  NodeType,
  NodeData,
  ConversationNodeData,
  ToolCallNodeData,
  APIRequestNodeData,
  EndCallNodeData,
  IntegrationNodeData,
  GlobalNodeData,
  TaskNodeData,
  EdgeData,
} from "../lib/schema";
import { DEFAULT_GLOBAL_CONFIG } from "../lib/schema";

export interface WorkflowState {
  // Metadata
  workflowId: string;
  workflowName: string;
  entryNodeId: string;

  // Global config
  globalConfig: GlobalConfig;

  // Collections
  parameters: Parameter[];
  tools: ToolDef[];
  mcpServers: MCPServerDef[];
  integrations: IntegrationInstance[];

  // React Flow state
  nodes: RFNode[];
  edges: RFEdge[];

  // Selection
  selectedNodeId: string | null;
  selectedEdgeId: string | null;

  // Test call state
  testCallActive: boolean;
  activeNodeId: string | null;
  activeEdgeId: string | null;

  // Actions - metadata
  setWorkflowId: (id: string) => void;
  setWorkflowName: (name: string) => void;
  setEntryNodeId: (id: string) => void;

  // Actions - global config
  setGlobalConfig: (config: GlobalConfig) => void;

  // Actions - collections
  setParameters: (params: Parameter[]) => void;
  addParameter: (param: Parameter) => void;
  removeParameter: (name: string) => void;
  setTools: (tools: ToolDef[]) => void;
  addTool: (tool: ToolDef) => void;
  removeTool: (id: string) => void;
  setMcpServers: (servers: MCPServerDef[]) => void;
  addMcpServer: (server: MCPServerDef) => void;
  removeMcpServer: (id: string) => void;
  setIntegrations: (integrations: IntegrationInstance[]) => void;
  addIntegration: (integration: IntegrationInstance) => void;
  updateIntegration: (id: string, updates: Partial<IntegrationInstance>) => void;
  removeIntegration: (id: string) => void;

  // Actions - React Flow
  onNodesChange: (changes: NodeChange[]) => void;
  onEdgesChange: (changes: EdgeChange[]) => void;
  onConnect: (connection: Connection) => void;
  addNode: (type: NodeType, position: { x: number; y: number }) => void;
  updateNodeData: (nodeId: string, data: Partial<NodeData>) => void;
  updateEdgeData: (edgeId: string, data: Partial<EdgeData>) => void;

  // Actions - selection
  setSelectedNodeId: (id: string | null) => void;
  setSelectedEdgeId: (id: string | null) => void;

  // Actions - test call
  setTestCallActive: (active: boolean) => void;
  setActiveNodeId: (id: string | null) => void;
  setActiveEdgeId: (id: string | null) => void;

  // Actions - bulk
  loadWorkflow: (data: {
    id: string;
    name: string;
    entry_node_id: string;
    global_config: GlobalConfig;
    parameters: Parameter[];
    tools: ToolDef[];
    mcp_servers: MCPServerDef[];
    integrations: IntegrationInstance[];
    nodes: RFNode[];
    edges: RFEdge[];
  }) => void;
  reset: () => void;
}

let nodeCounter = 0;
let edgeCounter = 0;

function genNodeId(): string {
  return `node_${++nodeCounter}_${Date.now().toString(36)}`;
}

function genEdgeId(): string {
  return `edge_${++edgeCounter}_${Date.now().toString(36)}`;
}

function defaultNodeData(type: NodeType): NodeData {
  switch (type) {
    case "conversation":
      return {
        name: "New Agent",
        instructions: "",
        on_enter_message: "",
        tools: [],
        mcp_servers: [],
        extract_parameters: [],
        overrides: {},
        integration_tools: [],
        context_mode: "none",
        context_messages: 10,
      } satisfies ConversationNodeData;
    case "tool_call":
      return {
        name: "Tool Call",
        tool_id: "",
        input_mapping: {},
        output_variable: "",
      } satisfies ToolCallNodeData;
    case "api_request":
      return {
        name: "API Request",
        url: "",
        method: "GET",
        headers: {},
        body_template: {},
        output_variable: "",
      } satisfies APIRequestNodeData;
    case "end_call":
      return {
        name: "End Call",
        closing_message: "",
      } satisfies EndCallNodeData;
    case "integration":
      return {
        name: "Integration",
        integration_instance_id: "",
        action_id: "",
        input_mapping: {},
        output_variable: "",
      } satisfies IntegrationNodeData;
    case "global":
      return {
        name: "Global Handler",
        trigger_description: "",
        target_node_id: "",
      } satisfies GlobalNodeData;
    case "task":
      return {
        name: "Task",
        task_type: "get_email",
        instructions: "",
        result_variable: "",
        dtmf_num_digits: 4,
        dtmf_ask_confirmation: false,
        transfer_phone_number: "",
        sip_trunk_id: "",
        tools: [],
        mcp_servers: [],
      } satisfies TaskNodeData;
  }
}

export const useWorkflow = create<WorkflowState>((set, get) => ({
  workflowId: "",
  workflowName: "New Workflow",
  entryNodeId: "",
  globalConfig: { ...DEFAULT_GLOBAL_CONFIG },
  parameters: [],
  tools: [],
  mcpServers: [],
  integrations: [],
  nodes: [],
  edges: [],
  selectedNodeId: null,
  selectedEdgeId: null,
  testCallActive: false,
  activeNodeId: null,
  activeEdgeId: null,

  setWorkflowId: (id) => set({ workflowId: id }),
  setWorkflowName: (name) => set({ workflowName: name }),
  setEntryNodeId: (id) => set({ entryNodeId: id }),
  setGlobalConfig: (config) => set({ globalConfig: config }),

  setParameters: (params) => set({ parameters: params }),
  addParameter: (param) => set((s) => ({ parameters: [...s.parameters, param] })),
  removeParameter: (name) => set((s) => ({ parameters: s.parameters.filter((p) => p.name !== name) })),

  setTools: (tools) => set({ tools }),
  addTool: (tool) => set((s) => ({ tools: [...s.tools, tool] })),
  removeTool: (id) => set((s) => ({ tools: s.tools.filter((t) => t.id !== id) })),

  setMcpServers: (servers) => set({ mcpServers: servers }),
  addMcpServer: (server) => set((s) => ({ mcpServers: [...s.mcpServers, server] })),
  removeMcpServer: (id) => set((s) => ({ mcpServers: s.mcpServers.filter((m) => m.id !== id) })),

  setIntegrations: (integrations) => set({ integrations }),
  addIntegration: (integration) => set((s) => ({ integrations: [...s.integrations, integration] })),
  updateIntegration: (id, updates) =>
    set((s) => ({
      integrations: s.integrations.map((i) =>
        i.id === id ? { ...i, ...updates } : i
      ),
    })),
  removeIntegration: (id) => set((s) => ({ integrations: s.integrations.filter((i) => i.id !== id) })),

  onNodesChange: (changes) =>
    set((s) => ({ nodes: applyNodeChanges(changes, s.nodes) })),

  onEdgesChange: (changes) =>
    set((s) => ({ edges: applyEdgeChanges(changes, s.edges) })),

  onConnect: (connection) => {
    const edgeId = genEdgeId();
    const newEdge: RFEdge = {
      id: edgeId,
      source: connection.source,
      target: connection.target,
      sourceHandle: connection.sourceHandle ?? undefined,
      targetHandle: connection.targetHandle ?? undefined,
      type: "conditional",
      label: "",
      data: {
        condition_type: "ai",
        ai_condition: "",
        ai_context_variables: [],
      } satisfies EdgeData,
    };
    set((s) => ({ edges: [...s.edges, newEdge] }));
  },

  addNode: (type, position) => {
    const id = genNodeId();
    const data = defaultNodeData(type);
    const newNode: RFNode = {
      id,
      type,
      position,
      data: data as any,
    };
    set((s) => {
      const newState: Partial<WorkflowState> = { nodes: [...s.nodes, newNode] };
      // Auto-set entry node if this is the first node
      if (s.nodes.length === 0 && type === "conversation") {
        newState.entryNodeId = id;
      }
      return newState;
    });
  },

  updateNodeData: (nodeId, data) =>
    set((s) => ({
      nodes: s.nodes.map((n) =>
        n.id === nodeId ? { ...n, data: { ...n.data, ...data } } : n
      ),
    })),

  updateEdgeData: (edgeId, data) =>
    set((s) => ({
      edges: s.edges.map((e) => {
        if (e.id !== edgeId) return e;
        const merged = { ...e.data, ...data };
        let label: string = (e.label as string) || "";
        if (merged.condition_type === "ai") {
          label = merged.ai_condition || "";
        } else if (merged.condition_type === "rule" && merged.rule_variable) {
          const varName = merged.rule_variable.replace("parameters.", "").replace("variables.", "");
          const opMap: Record<string, string> = { equals: "=", not_equals: "\u2260", contains: "\u2283", gt: ">", lt: "<", exists: "exists", not_exists: "!exists" };
          const op = opMap[merged.rule_operator || "equals"] || merged.rule_operator || "=";
          label = `${varName} ${op} ${merged.rule_value ?? ""}`;
        } else if (merged.condition_type === "always") {
          label = "always";
        }
        return { ...e, data: merged as any, label };
      }),
    })),

  setSelectedNodeId: (id) => set({ selectedNodeId: id, selectedEdgeId: null }),
  setSelectedEdgeId: (id) => set({ selectedEdgeId: id, selectedNodeId: null }),

  setTestCallActive: (active) => set({ testCallActive: active }),
  setActiveNodeId: (id) => set({ activeNodeId: id }),
  setActiveEdgeId: (id) => set({ activeEdgeId: id }),

  loadWorkflow: (data) =>
    set({
      workflowId: data.id,
      workflowName: data.name,
      entryNodeId: data.entry_node_id,
      globalConfig: data.global_config,
      parameters: data.parameters,
      tools: data.tools,
      mcpServers: data.mcp_servers,
      integrations: data.integrations,
      nodes: data.nodes,
      edges: data.edges,
      selectedNodeId: null,
      selectedEdgeId: null,
      testCallActive: false,
      activeNodeId: null,
      activeEdgeId: null,
    }),

  reset: () =>
    set({
      workflowId: "",
      workflowName: "New Workflow",
      entryNodeId: "",
      globalConfig: { ...DEFAULT_GLOBAL_CONFIG },
      parameters: [],
      tools: [],
      mcpServers: [],
      integrations: [],
      nodes: [],
      edges: [],
      selectedNodeId: null,
      selectedEdgeId: null,
      testCallActive: false,
      activeNodeId: null,
      activeEdgeId: null,
    }),
}));
