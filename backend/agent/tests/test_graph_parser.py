"""Tests for graph parsing."""

import copy
import pytest
from core.graph import (
    GraphLoader,
    ConversationNodeData,
    EndCallNodeData,
    TaskNodeData,
    EdgeData,
)


SAMPLE_WORKFLOW = {
    "version": "1.0",
    "id": "workflow_test",
    "name": "Test Workflow",
    "global_config": {
        "stt": {"provider": "deepgram", "model": "nova-3", "language": "en"},
        "llm": {"provider": "openai", "model": "gpt-4.1-mini", "temperature": 0.7},
        "tts": {"provider": "cartesia", "model": "sonic-3", "voice_id": "test-voice"},
        "allow_interruptions": True,
    },
    "parameters": [
        {"name": "customer_name", "type": "string", "description": "Customer name", "required": True},
        {"name": "issue_type", "type": "enum", "enum_values": ["billing", "tech", "general"], "required": True},
    ],
    "tools": [
        {
            "id": "tool_1",
            "name": "lookup_account",
            "type": "webhook",
            "description": "Look up account",
            "parameters": {"type": "object", "properties": {"account_id": {"type": "string"}}, "required": ["account_id"]},
            "webhook": {"url": "https://api.example.com/accounts/{{account_id}}", "method": "GET", "headers": {}, "timeout_seconds": 10},
        }
    ],
    "mcp_servers": [
        {"id": "mcp_1", "name": "CRM", "type": "http", "url": "https://mcp.example.com/sse", "allowed_tools": []},
    ],
    "nodes": [
        {
            "id": "node_greeting",
            "type": "conversation",
            "position": {"x": 0, "y": 0},
            "data": {
                "name": "Greeting Agent",
                "instructions": "You are a friendly agent. Greet {{customer_name}}.",
                "on_enter_message": "Greet the customer warmly.",
                "tools": ["tool_1"],
                "mcp_servers": ["mcp_1"],
                "extract_parameters": ["customer_name", "issue_type"],
                "overrides": {},
            },
        },
        {
            "id": "node_billing",
            "type": "conversation",
            "position": {"x": 0, "y": 200},
            "data": {
                "name": "Billing Agent",
                "instructions": "Help with billing.",
                "on_enter_message": "",
                "tools": [],
                "mcp_servers": [],
                "extract_parameters": [],
                "overrides": {},
            },
        },
        {
            "id": "node_end",
            "type": "end_call",
            "position": {"x": 0, "y": 400},
            "data": {"name": "Goodbye", "closing_message": "Thanks {{customer_name}}! Goodbye."},
        },
    ],
    "edges": [
        {
            "id": "edge_1",
            "source": "node_greeting",
            "target": "node_billing",
            "label": "issue_type = billing",
            "data": {
                "condition_type": "rule",
                "ai_condition": "",
                "rule_variable": "parameters.issue_type",
                "rule_operator": "equals",
                "rule_value": "billing",
            },
        },
        {
            "id": "edge_2",
            "source": "node_billing",
            "target": "node_end",
            "label": "done",
            "data": {"condition_type": "ai", "ai_condition": "Issue resolved"},
        },
    ],
    "entry_node_id": "node_greeting",
}


def _parse():
    """Parse a deep-copy of SAMPLE_WORKFLOW to avoid mutation from .pop()."""
    return GraphLoader.parse(copy.deepcopy(SAMPLE_WORKFLOW))


# --- Original tests (fixed to use deepcopy) ---

def test_parse_basic_structure():
    graph = _parse()
    assert graph.version == "1.0"
    assert graph.id == "workflow_test"
    assert graph.name == "Test Workflow"
    assert graph.entry_node_id == "node_greeting"


def test_parse_global_config():
    graph = _parse()
    assert graph.global_config.stt.provider == "deepgram"
    assert graph.global_config.llm.model == "gpt-4.1-mini"
    assert graph.global_config.tts.voice_id == "test-voice"
    assert graph.global_config.allow_interruptions is True


def test_parse_parameters():
    graph = _parse()
    assert len(graph.parameters) == 2
    assert graph.parameters[0].name == "customer_name"
    assert graph.parameters[1].type == "enum"
    assert graph.parameters[1].enum_values == ["billing", "tech", "general"]


def test_parse_tools():
    graph = _parse()
    assert len(graph.tools) == 1
    assert graph.tools[0].name == "lookup_account"
    assert graph.tools[0].webhook.url == "https://api.example.com/accounts/{{account_id}}"


def test_parse_conversation_node():
    graph = _parse()
    node = graph.get_node("node_greeting")
    assert node is not None
    assert node.type == "conversation"
    assert isinstance(node.data, ConversationNodeData)
    assert node.data.name == "Greeting Agent"
    assert "{{customer_name}}" in node.data.instructions
    assert node.data.tools == ["tool_1"]
    assert node.data.extract_parameters == ["customer_name", "issue_type"]


def test_parse_rule_edge():
    graph = _parse()
    edge = graph.edges[0]
    assert edge.data.condition_type == "rule"
    assert edge.data.rule_variable == "parameters.issue_type"
    assert edge.data.rule_operator == "equals"
    assert edge.data.rule_value == "billing"


def test_parse_end_call_node():
    graph = _parse()
    node = graph.get_node("node_end")
    assert node is not None
    assert isinstance(node.data, EndCallNodeData)
    assert "{{customer_name}}" in node.data.closing_message


def test_parse_edges():
    graph = _parse()
    assert len(graph.edges) == 2
    assert graph.edges[0].source == "node_greeting"
    assert graph.edges[0].data.condition_type == "rule"
    assert graph.edges[1].data.condition_type == "ai"


def test_get_edges_from():
    graph = _parse()
    edges = graph.get_edges_from("node_greeting")
    assert len(edges) == 1
    assert edges[0].target == "node_billing"


def test_get_tool_def():
    graph = _parse()
    tool = graph.get_tool_def("tool_1")
    assert tool is not None
    assert tool.name == "lookup_account"
    assert graph.get_tool_def("nonexistent") is None


# --- New tests: ai_context_variables on edges ---

def test_parse_edge_ai_context_variables():
    """ai_context_variables is parsed from edge data."""
    data = copy.deepcopy(SAMPLE_WORKFLOW)
    data["edges"][1]["data"]["ai_context_variables"] = ["variables.crm_contact", "parameters.customer_name"]
    graph = GraphLoader.parse(data)
    edge = graph.edges[1]
    assert edge.data.ai_context_variables == ["variables.crm_contact", "parameters.customer_name"]


def test_parse_edge_ai_context_variables_default():
    """ai_context_variables defaults to empty list when not present."""
    graph = _parse()
    for edge in graph.edges:
        assert edge.data.ai_context_variables == []


# --- New tests: task node with tools/mcp_servers ---

def test_parse_task_node():
    """Basic task node parsing."""
    data = copy.deepcopy(SAMPLE_WORKFLOW)
    data["nodes"].append({
        "id": "node_task",
        "type": "task",
        "position": {"x": 100, "y": 100},
        "data": {
            "name": "Get Email",
            "task_type": "get_email",
            "instructions": "Ask for email",
            "result_variable": "email_result",
        },
    })
    graph = GraphLoader.parse(data)
    node = graph.get_node("node_task")
    assert node is not None
    assert isinstance(node.data, TaskNodeData)
    assert node.data.task_type == "get_email"
    assert node.data.result_variable == "email_result"
    assert node.data.tools == []
    assert node.data.mcp_servers == []


def test_parse_task_node_with_tools():
    """Task node with tools and mcp_servers fields."""
    data = copy.deepcopy(SAMPLE_WORKFLOW)
    data["nodes"].append({
        "id": "node_custom_task",
        "type": "task",
        "position": {"x": 100, "y": 100},
        "data": {
            "name": "Custom Task",
            "task_type": "custom",
            "instructions": "Do something",
            "result_variable": "task_result",
            "tools": ["tool_1"],
            "mcp_servers": ["mcp_1"],
        },
    })
    graph = GraphLoader.parse(data)
    node = graph.get_node("node_custom_task")
    assert node is not None
    assert isinstance(node.data, TaskNodeData)
    assert node.data.tools == ["tool_1"]
    assert node.data.mcp_servers == ["mcp_1"]


# --- New tests: helper methods on WorkflowGraph ---

def test_get_node_not_found():
    graph = _parse()
    assert graph.get_node("nonexistent") is None


def test_get_mcp_server():
    graph = _parse()
    mcp = graph.get_mcp_server("mcp_1")
    assert mcp is not None
    assert mcp.name == "CRM"
    assert graph.get_mcp_server("nonexistent") is None


def test_get_parameter():
    graph = _parse()
    param = graph.get_parameter("customer_name")
    assert param is not None
    assert param.type == "string"
    assert graph.get_parameter("nonexistent") is None


def test_get_global_nodes():
    graph = _parse()
    assert graph.get_global_nodes() == []  # none in sample


def test_parse_from_json_string():
    """GraphLoader.parse accepts a JSON string."""
    import json
    graph = GraphLoader.parse(json.dumps(copy.deepcopy(SAMPLE_WORKFLOW)))
    assert graph.id == "workflow_test"
    assert len(graph.nodes) == 3


# --- New tests: edge cases in parsing ---

def test_parse_empty_workflow():
    """Minimal empty-ish workflow parses without error."""
    graph = GraphLoader.parse({"entry_node_id": "x"})
    assert graph.entry_node_id == "x"
    assert graph.nodes == []
    assert graph.edges == []
    assert graph.version == "1.0"


def test_parse_node_with_missing_optional_fields():
    """Conversation node data with only required fields still parses."""
    data = {
        "nodes": [{
            "id": "n1",
            "type": "conversation",
            "position": {"x": 0, "y": 0},
            "data": {"name": "Agent"},
        }],
        "entry_node_id": "n1",
    }
    graph = GraphLoader.parse(data)
    node = graph.get_node("n1")
    assert isinstance(node.data, ConversationNodeData)
    assert node.data.tools == []
    assert node.data.context_mode == "none"
