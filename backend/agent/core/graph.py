"""Workflow graph dataclasses and JSON parser."""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from typing import Any


# --- Config types ---

@dataclass
class STTConfig:
    provider: str = "deepgram"
    model: str = "nova-3"
    language: str = "en"


@dataclass
class LLMConfig:
    provider: str = "openai"
    model: str = "gpt-4.1-mini"
    temperature: float = 0.7


@dataclass
class TTSConfig:
    provider: str = "cartesia"
    model: str = "sonic-3"
    voice_id: str = ""


@dataclass
class GlobalConfig:
    stt: STTConfig = field(default_factory=STTConfig)
    llm: LLMConfig = field(default_factory=LLMConfig)
    tts: TTSConfig = field(default_factory=TTSConfig)
    allow_interruptions: bool = True


# --- Parameter ---

@dataclass
class Parameter:
    name: str
    type: str  # "string", "number", "boolean", "enum"
    description: str = ""
    required: bool = False
    enum_values: list[str] = field(default_factory=list)


# --- Webhook tool ---

@dataclass
class WebhookConfig:
    url: str = ""
    method: str = "GET"
    headers: dict[str, str] = field(default_factory=dict)
    timeout_seconds: int = 10
    body_template: dict[str, Any] | None = None


@dataclass
class ToolDef:
    id: str
    name: str
    type: str  # "webhook"
    description: str = ""
    parameters: dict[str, Any] = field(default_factory=dict)
    webhook: WebhookConfig = field(default_factory=WebhookConfig)


# --- Integration ---

@dataclass
class IntegrationInstance:
    """A configured integration instance within a workflow."""
    id: str
    integration_id: str  # references an IntegrationDef.id (e.g. "hubspot")
    name: str = ""
    credentials: dict[str, str] = field(default_factory=dict)


@dataclass
class IntegrationActionRef:
    """A reference to an integration action, used on integration nodes and conversation tools."""
    integration_instance_id: str
    action_id: str
    input_mapping: dict[str, str] = field(default_factory=dict)
    output_variable: str = ""


# --- MCP server ---

@dataclass
class MCPServerDef:
    id: str
    name: str
    type: str = "http"  # "http" or "stdio"
    url: str = ""
    allowed_tools: list[str] = field(default_factory=list)


# --- Node data types ---

@dataclass
class ConversationNodeData:
    name: str = ""
    instructions: str = ""
    on_enter_message: str = ""
    tools: list[str] = field(default_factory=list)
    mcp_servers: list[str] = field(default_factory=list)
    extract_parameters: list[str] = field(default_factory=list)
    overrides: dict[str, Any] = field(default_factory=dict)
    integration_tools: list[IntegrationActionRef] = field(default_factory=list)
    context_mode: str = "none"    # "none" | "full" | "last_n"
    context_messages: int = 10


@dataclass
class ToolCallNodeData:
    name: str = ""
    tool_id: str = ""
    input_mapping: dict[str, str] = field(default_factory=dict)
    output_variable: str = ""


@dataclass
class APIRequestNodeData:
    name: str = ""
    url: str = ""
    method: str = "GET"
    headers: dict[str, str] = field(default_factory=dict)
    body_template: dict[str, Any] = field(default_factory=dict)
    output_variable: str = ""


@dataclass
class EndCallNodeData:
    name: str = ""
    closing_message: str = ""
    post_call_webhook: WebhookConfig | None = None


@dataclass
class IntegrationNodeData:
    """Data for an integration node (auto-executes an integration action on enter)."""
    name: str = ""
    integration_instance_id: str = ""
    action_id: str = ""
    input_mapping: dict[str, str] = field(default_factory=dict)
    output_variable: str = ""


@dataclass
class GlobalNodeData:
    name: str = ""
    trigger_description: str = ""
    target_node_id: str = ""


@dataclass
class TaskNodeData:
    name: str = ""
    task_type: str = "get_email"  # "get_email", "get_address", "get_dtmf", "warm_transfer", "custom"
    instructions: str = ""
    result_variable: str = ""
    dtmf_num_digits: int = 4
    dtmf_ask_confirmation: bool = False
    transfer_phone_number: str = ""
    sip_trunk_id: str = ""
    tools: list[str] = field(default_factory=list)  # webhook tool IDs (custom tasks)
    mcp_servers: list[str] = field(default_factory=list)  # MCP server IDs (custom tasks)


# --- Node ---

@dataclass
class Position:
    x: float = 0
    y: float = 0


@dataclass
class Node:
    id: str
    type: str  # "conversation", "tool_call", "api_request", "end_call", "integration", "global"
    position: Position = field(default_factory=Position)
    data: Any = None  # One of the *NodeData types


# --- Edge ---

@dataclass
class EdgeData:
    condition_type: str = "ai"  # "ai", "rule", "always"
    ai_condition: str = ""
    ai_context_variables: list[str] = field(default_factory=list)  # variables to include in AI context at runtime
    rule_variable: str = ""       # e.g. "parameters.issue_type"
    rule_operator: str = "equals" # equals, not_equals, contains, gt, lt, exists, not_exists
    rule_value: Any = None        # comparison value


@dataclass
class Edge:
    id: str
    source: str
    target: str
    label: str = ""
    data: EdgeData = field(default_factory=EdgeData)


# --- Top-level graph ---

@dataclass
class WorkflowGraph:
    version: str = "1.0"
    id: str = ""
    name: str = ""
    global_config: GlobalConfig = field(default_factory=GlobalConfig)
    parameters: list[Parameter] = field(default_factory=list)
    tools: list[ToolDef] = field(default_factory=list)
    mcp_servers: list[MCPServerDef] = field(default_factory=list)
    integrations: list[IntegrationInstance] = field(default_factory=list)
    nodes: list[Node] = field(default_factory=list)
    edges: list[Edge] = field(default_factory=list)
    entry_node_id: str = ""

    def get_node(self, node_id: str) -> Node | None:
        for n in self.nodes:
            if n.id == node_id:
                return n
        return None

    def get_edges_from(self, node_id: str) -> list[Edge]:
        return [e for e in self.edges if e.source == node_id]

    def get_tool_def(self, tool_id: str) -> ToolDef | None:
        for t in self.tools:
            if t.id == tool_id:
                return t
        return None

    def get_mcp_server(self, mcp_id: str) -> MCPServerDef | None:
        for m in self.mcp_servers:
            if m.id == mcp_id:
                return m
        return None

    def get_integration(self, instance_id: str) -> IntegrationInstance | None:
        for i in self.integrations:
            if i.id == instance_id:
                return i
        return None

    def get_global_nodes(self) -> list[Node]:
        return [n for n in self.nodes if n.type == "global"]

    def get_parameter(self, name: str) -> Parameter | None:
        for p in self.parameters:
            if p.name == name:
                return p
        return None


# --- JSON Parser ---

class GraphLoader:
    """Parses a JSON dict into a WorkflowGraph."""

    @staticmethod
    def parse(data: dict[str, Any]) -> WorkflowGraph:
        if isinstance(data, str):
            data = json.loads(data)

        gc_raw = data.get("global_config", {})
        global_config = GlobalConfig(
            stt=STTConfig(**gc_raw.get("stt", {})),
            llm=LLMConfig(**gc_raw.get("llm", {})),
            tts=TTSConfig(**gc_raw.get("tts", {})),
            allow_interruptions=gc_raw.get("allow_interruptions", True),
        )

        parameters = [
            Parameter(**p) for p in data.get("parameters", [])
        ]

        tools = []
        for t in data.get("tools", []):
            wh_raw = t.pop("webhook", {})
            tool = ToolDef(**t, webhook=WebhookConfig(**wh_raw))
            tools.append(tool)

        mcp_servers = [
            MCPServerDef(**m) for m in data.get("mcp_servers", [])
        ]

        integrations = [
            IntegrationInstance(**i) for i in data.get("integrations", [])
        ]

        nodes = [GraphLoader._parse_node(n) for n in data.get("nodes", [])]

        edges = []
        for e in data.get("edges", []):
            ed_raw = e.pop("data", {})
            edges.append(Edge(**e, data=EdgeData(**ed_raw)))

        return WorkflowGraph(
            version=data.get("version", "1.0"),
            id=data.get("id", ""),
            name=data.get("name", ""),
            global_config=global_config,
            parameters=parameters,
            tools=tools,
            mcp_servers=mcp_servers,
            integrations=integrations,
            nodes=nodes,
            edges=edges,
            entry_node_id=data.get("entry_node_id", ""),
        )

    @staticmethod
    def _parse_node(n: dict[str, Any]) -> Node:
        node_type = n.get("type", "")
        raw_data = n.get("data", {})
        pos = Position(**n.get("position", {}))

        if node_type == "conversation":
            int_tools_raw = raw_data.pop("integration_tools", [])
            int_tools = [IntegrationActionRef(**it) for it in int_tools_raw]
            data = ConversationNodeData(**raw_data, integration_tools=int_tools)
        elif node_type == "integration":
            data = IntegrationNodeData(**raw_data)
        elif node_type == "tool_call":
            data = ToolCallNodeData(**raw_data)
        elif node_type == "api_request":
            data = APIRequestNodeData(**raw_data)
        elif node_type == "end_call":
            wh_raw = raw_data.pop("post_call_webhook", None)
            wh = WebhookConfig(**wh_raw) if wh_raw else None
            data = EndCallNodeData(**raw_data, post_call_webhook=wh)
        elif node_type == "global":
            data = GlobalNodeData(**raw_data)
        elif node_type == "task":
            data = TaskNodeData(**raw_data)
        else:
            data = raw_data

        return Node(id=n["id"], type=node_type, position=pos, data=data)
