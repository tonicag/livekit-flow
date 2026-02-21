/**
 * TypeScript types mirroring the JSON workflow graph schema.
 */

// --- Config types ---

export interface STTConfig {
  provider: string;
  model: string;
  language: string;
}

export interface LLMConfig {
  provider: string;
  model: string;
  temperature: number;
}

export interface TTSConfig {
  provider: string;
  model: string;
  voice_id: string;
}

export interface GlobalConfig {
  stt: STTConfig;
  llm: LLMConfig;
  tts: TTSConfig;
  allow_interruptions: boolean;
}

// --- Parameter ---

export interface Parameter {
  name: string;
  type: "string" | "number" | "boolean" | "enum";
  description: string;
  required: boolean;
  enum_values?: string[];
}

// --- Webhook tool ---

export interface WebhookConfig {
  url: string;
  method: string;
  headers: Record<string, string>;
  timeout_seconds: number;
  body_template?: Record<string, unknown>;
}

export interface ToolDef {
  id: string;
  name: string;
  type: "webhook";
  description: string;
  parameters: Record<string, unknown>;
  webhook: WebhookConfig;
}

// --- Integration ---

export interface IntegrationInstance {
  id: string;
  integration_id: string;
  name: string;
  credentials: Record<string, string>;
}

export interface IntegrationActionRef {
  integration_instance_id: string;
  action_id: string;
  input_mapping: Record<string, string>;
  output_variable: string;
}

// --- MCP server ---

export interface MCPServerDef {
  id: string;
  name: string;
  type: "http" | "stdio";
  url: string;
  allowed_tools: string[];
}

// --- Node data types ---

export interface ConversationNodeData {
  name: string;
  instructions: string;
  on_enter_message: string;
  tools: string[];
  mcp_servers: string[];
  extract_parameters: string[];
  overrides: Record<string, unknown>;
  integration_tools: IntegrationActionRef[];
  context_mode: "none" | "full" | "last_n";
  context_messages: number;
}

export interface ToolCallNodeData {
  name: string;
  tool_id: string;
  input_mapping: Record<string, string>;
  output_variable: string;
}

export interface APIRequestNodeData {
  name: string;
  url: string;
  method: string;
  headers: Record<string, string>;
  body_template: Record<string, unknown>;
  output_variable: string;
}

export interface EndCallNodeData {
  name: string;
  closing_message: string;
  post_call_webhook?: WebhookConfig;
}

export interface IntegrationNodeData {
  name: string;
  integration_instance_id: string;
  action_id: string;
  input_mapping: Record<string, string>;
  output_variable: string;
}

export interface GlobalNodeData {
  name: string;
  trigger_description: string;
  target_node_id: string;
}

export interface TaskNodeData {
  name: string;
  task_type: "get_email" | "get_address" | "get_dtmf" | "warm_transfer" | "custom";
  instructions: string;
  result_variable: string;
  dtmf_num_digits: number;
  dtmf_ask_confirmation: boolean;
  transfer_phone_number: string;
  sip_trunk_id: string;
  tools: string[];
  mcp_servers: string[];
}

export type NodeData =
  | ConversationNodeData
  | ToolCallNodeData
  | APIRequestNodeData
  | EndCallNodeData
  | IntegrationNodeData
  | GlobalNodeData
  | TaskNodeData;

// --- Node ---

export type NodeType = "conversation" | "tool_call" | "api_request" | "end_call" | "integration" | "global" | "task";

export interface WorkflowNode {
  id: string;
  type: NodeType;
  position: { x: number; y: number };
  data: NodeData;
}

// --- Edge ---

export interface EdgeData {
  condition_type: "ai" | "rule" | "always";
  ai_condition: string;
  ai_context_variables?: string[];
  rule_variable?: string;
  rule_operator?: "equals" | "not_equals" | "contains" | "gt" | "lt" | "exists" | "not_exists";
  rule_value?: unknown;
}

export interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
  label: string;
  data: EdgeData;
}

// --- Top-level graph ---

export interface WorkflowGraph {
  version: string;
  id: string;
  name: string;
  global_config: GlobalConfig;
  parameters: Parameter[];
  tools: ToolDef[];
  mcp_servers: MCPServerDef[];
  integrations: IntegrationInstance[];
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  entry_node_id: string;
}

// --- Defaults ---

export const DEFAULT_GLOBAL_CONFIG: GlobalConfig = {
  stt: { provider: "deepgram", model: "nova-3", language: "en" },
  llm: { provider: "openai", model: "gpt-4.1-mini", temperature: 0.7 },
  tts: { provider: "cartesia", model: "sonic-3", voice_id: "" },
  allow_interruptions: true,
};

export function createDefaultWorkflow(): WorkflowGraph {
  return {
    version: "1.0",
    id: "",
    name: "New Workflow",
    global_config: { ...DEFAULT_GLOBAL_CONFIG },
    parameters: [],
    tools: [],
    mcp_servers: [],
    integrations: [],
    nodes: [],
    edges: [],
    entry_node_id: "",
  };
}
