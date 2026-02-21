"""Tests for graph validator."""

import pytest
from core.graph import (
    WorkflowGraph,
    Node,
    Edge,
    EdgeData,
    Position,
    ConversationNodeData,
    EndCallNodeData,
    GlobalNodeData,
    TaskNodeData,
    ToolCallNodeData,
    APIRequestNodeData,
    IntegrationNodeData,
    ToolDef,
    WebhookConfig,
    MCPServerDef,
    Parameter,
    IntegrationInstance,
    IntegrationActionRef,
)
from core.graph_validator import validate_graph


def _make_graph(**overrides) -> WorkflowGraph:
    """Helper to build a minimal valid graph with overrides."""
    defaults = dict(
        entry_node_id="node_1",
        nodes=[
            Node(id="node_1", type="conversation", data=ConversationNodeData(name="Start")),
        ],
        edges=[],
    )
    defaults.update(overrides)
    return WorkflowGraph(**defaults)


class TestEntryNode:
    def test_missing_entry_node_id(self):
        g = _make_graph(entry_node_id="")
        r = validate_graph(g)
        assert not r.is_valid
        assert any("Entry node ID is required" in e.message for e in r.errors)

    def test_entry_node_not_found(self):
        g = _make_graph(entry_node_id="nonexistent")
        r = validate_graph(g)
        assert not r.is_valid
        assert any("not found in nodes" in e.message for e in r.errors)

    def test_valid_entry_node(self):
        g = _make_graph()
        r = validate_graph(g)
        assert r.is_valid


class TestEmptyGraph:
    def test_no_nodes(self):
        g = _make_graph(nodes=[], entry_node_id="")
        r = validate_graph(g)
        assert not r.is_valid
        assert any("at least one node" in e.message for e in r.errors)


class TestConversationNodeValidation:
    def test_valid_tool_reference(self):
        g = _make_graph(
            tools=[ToolDef(id="t1", name="tool1", type="webhook")],
            nodes=[
                Node(id="node_1", type="conversation", data=ConversationNodeData(
                    name="Agent", tools=["t1"],
                )),
            ],
        )
        r = validate_graph(g)
        assert r.is_valid

    def test_invalid_tool_reference(self):
        g = _make_graph(
            nodes=[
                Node(id="node_1", type="conversation", data=ConversationNodeData(
                    name="Agent", tools=["nonexistent_tool"],
                )),
            ],
        )
        r = validate_graph(g)
        assert not r.is_valid
        assert any("nonexistent_tool" in e.message for e in r.errors)

    def test_invalid_mcp_reference(self):
        g = _make_graph(
            nodes=[
                Node(id="node_1", type="conversation", data=ConversationNodeData(
                    name="Agent", mcp_servers=["bad_mcp"],
                )),
            ],
        )
        r = validate_graph(g)
        assert not r.is_valid
        assert any("bad_mcp" in e.message for e in r.errors)

    def test_invalid_extract_parameter(self):
        g = _make_graph(
            nodes=[
                Node(id="node_1", type="conversation", data=ConversationNodeData(
                    name="Agent", extract_parameters=["undefined_param"],
                )),
            ],
        )
        r = validate_graph(g)
        assert not r.is_valid
        assert any("undefined_param" in e.message for e in r.errors)

    def test_valid_extract_parameter(self):
        g = _make_graph(
            parameters=[Parameter(name="email", type="string")],
            nodes=[
                Node(id="node_1", type="conversation", data=ConversationNodeData(
                    name="Agent", extract_parameters=["email"],
                )),
            ],
        )
        r = validate_graph(g)
        assert r.is_valid

    def test_invalid_integration_tool_reference(self):
        g = _make_graph(
            nodes=[
                Node(id="node_1", type="conversation", data=ConversationNodeData(
                    name="Agent",
                    integration_tools=[IntegrationActionRef(
                        integration_instance_id="bad_inst",
                        action_id="action1",
                    )],
                )),
            ],
        )
        r = validate_graph(g)
        assert not r.is_valid
        assert any("bad_inst" in e.message for e in r.errors)


class TestEdgeValidation:
    def test_valid_edges(self):
        g = _make_graph(
            nodes=[
                Node(id="node_1", type="conversation", data=ConversationNodeData(name="A")),
                Node(id="node_2", type="end_call", data=EndCallNodeData(name="End")),
            ],
            edges=[
                Edge(id="e1", source="node_1", target="node_2", data=EdgeData(
                    condition_type="ai", ai_condition="done",
                )),
            ],
        )
        r = validate_graph(g)
        assert r.is_valid

    def test_edge_source_not_found(self):
        g = _make_graph(
            nodes=[
                Node(id="node_1", type="conversation", data=ConversationNodeData(name="A")),
            ],
            edges=[
                Edge(id="e1", source="ghost", target="node_1"),
            ],
        )
        r = validate_graph(g)
        assert not r.is_valid
        assert any("ghost" in e.message and "source" in e.message.lower() for e in r.errors)

    def test_edge_target_not_found(self):
        g = _make_graph(
            edges=[
                Edge(id="e1", source="node_1", target="ghost"),
            ],
        )
        r = validate_graph(g)
        assert not r.is_valid
        assert any("ghost" in e.message for e in r.errors)

    def test_rule_edge_missing_variable(self):
        g = _make_graph(
            nodes=[
                Node(id="node_1", type="conversation", data=ConversationNodeData(name="A")),
                Node(id="node_2", type="end_call", data=EndCallNodeData(name="End")),
            ],
            edges=[
                Edge(id="e1", source="node_1", target="node_2", data=EdgeData(
                    condition_type="rule", rule_variable="", rule_operator="equals",
                )),
            ],
        )
        r = validate_graph(g)
        assert not r.is_valid
        assert any("rule_variable" in e.message for e in r.errors)

    def test_rule_edge_missing_operator(self):
        g = _make_graph(
            nodes=[
                Node(id="node_1", type="conversation", data=ConversationNodeData(name="A")),
                Node(id="node_2", type="end_call", data=EndCallNodeData(name="End")),
            ],
            edges=[
                Edge(id="e1", source="node_1", target="node_2", data=EdgeData(
                    condition_type="rule", rule_variable="parameters.x", rule_operator="",
                )),
            ],
        )
        r = validate_graph(g)
        assert not r.is_valid
        assert any("rule_operator" in e.message for e in r.errors)

    def test_valid_rule_edge(self):
        g = _make_graph(
            nodes=[
                Node(id="node_1", type="conversation", data=ConversationNodeData(name="A")),
                Node(id="node_2", type="end_call", data=EndCallNodeData(name="End")),
            ],
            edges=[
                Edge(id="e1", source="node_1", target="node_2", data=EdgeData(
                    condition_type="rule",
                    rule_variable="parameters.issue_type",
                    rule_operator="equals",
                    rule_value="billing",
                )),
            ],
        )
        r = validate_graph(g)
        assert r.is_valid


class TestTaskNodeValidation:
    def test_missing_task_type(self):
        g = _make_graph(
            nodes=[
                Node(id="node_1", type="task", data=TaskNodeData(name="Task", task_type="")),
            ],
        )
        r = validate_graph(g)
        assert not r.is_valid
        assert any("task_type" in e.message for e in r.errors)

    def test_warm_transfer_missing_phone(self):
        g = _make_graph(
            nodes=[
                Node(id="node_1", type="task", data=TaskNodeData(
                    name="Transfer", task_type="warm_transfer", transfer_phone_number="",
                )),
            ],
        )
        r = validate_graph(g)
        assert not r.is_valid
        assert any("phone number" in e.message for e in r.errors)

    def test_warm_transfer_with_phone(self):
        g = _make_graph(
            nodes=[
                Node(id="node_1", type="task", data=TaskNodeData(
                    name="Transfer", task_type="warm_transfer", transfer_phone_number="+15551234567",
                )),
            ],
        )
        r = validate_graph(g)
        assert r.is_valid

    def test_dtmf_zero_digits(self):
        g = _make_graph(
            nodes=[
                Node(id="node_1", type="task", data=TaskNodeData(
                    name="DTMF", task_type="get_dtmf", dtmf_num_digits=0,
                )),
            ],
        )
        r = validate_graph(g)
        assert not r.is_valid
        assert any("digits" in e.message.lower() for e in r.errors)

    def test_task_invalid_tool_reference(self):
        g = _make_graph(
            nodes=[
                Node(id="node_1", type="task", data=TaskNodeData(
                    name="Custom", task_type="custom", tools=["nonexistent_tool"],
                )),
            ],
        )
        r = validate_graph(g)
        assert not r.is_valid
        assert any("nonexistent_tool" in e.message for e in r.errors)

    def test_task_valid_tool_reference(self):
        g = _make_graph(
            tools=[ToolDef(id="t1", name="tool1", type="webhook")],
            nodes=[
                Node(id="node_1", type="task", data=TaskNodeData(
                    name="Custom", task_type="custom", tools=["t1"],
                )),
            ],
        )
        r = validate_graph(g)
        assert r.is_valid

    def test_task_invalid_mcp_reference(self):
        g = _make_graph(
            nodes=[
                Node(id="node_1", type="task", data=TaskNodeData(
                    name="Custom", task_type="custom", mcp_servers=["bad_mcp"],
                )),
            ],
        )
        r = validate_graph(g)
        assert not r.is_valid
        assert any("bad_mcp" in e.message for e in r.errors)

    def test_task_valid_mcp_reference(self):
        g = _make_graph(
            mcp_servers=[MCPServerDef(id="mcp1", name="CRM", url="http://localhost")],
            nodes=[
                Node(id="node_1", type="task", data=TaskNodeData(
                    name="Custom", task_type="custom", mcp_servers=["mcp1"],
                )),
            ],
        )
        r = validate_graph(g)
        assert r.is_valid

    def test_task_empty_tools_valid(self):
        """Custom task with no tools is fine."""
        g = _make_graph(
            nodes=[
                Node(id="node_1", type="task", data=TaskNodeData(
                    name="Custom", task_type="custom",
                )),
            ],
        )
        r = validate_graph(g)
        assert r.is_valid


class TestGlobalNodeValidation:
    def test_missing_trigger_description(self):
        g = _make_graph(
            nodes=[
                Node(id="node_1", type="conversation", data=ConversationNodeData(name="A")),
                Node(id="node_g", type="global", data=GlobalNodeData(
                    name="Escalate", trigger_description="", target_node_id="node_1",
                )),
            ],
        )
        r = validate_graph(g)
        assert not r.is_valid
        assert any("trigger_description" in e.message for e in r.errors)

    def test_invalid_target_node(self):
        g = _make_graph(
            nodes=[
                Node(id="node_1", type="conversation", data=ConversationNodeData(name="A")),
                Node(id="node_g", type="global", data=GlobalNodeData(
                    name="Escalate", trigger_description="Escalate", target_node_id="ghost",
                )),
            ],
        )
        r = validate_graph(g)
        assert not r.is_valid
        assert any("ghost" in e.message for e in r.errors)


class TestOrphanedNodes:
    def test_orphaned_node_detected(self):
        g = _make_graph(
            nodes=[
                Node(id="node_1", type="conversation", data=ConversationNodeData(name="A")),
                Node(id="node_orphan", type="conversation", data=ConversationNodeData(name="Orphan")),
            ],
        )
        r = validate_graph(g)
        assert not r.is_valid
        assert any("unreachable" in e.message.lower() for e in r.errors)

    def test_node_reachable_via_edge(self):
        g = _make_graph(
            nodes=[
                Node(id="node_1", type="conversation", data=ConversationNodeData(name="A")),
                Node(id="node_2", type="end_call", data=EndCallNodeData(name="End")),
            ],
            edges=[
                Edge(id="e1", source="node_1", target="node_2", data=EdgeData(
                    condition_type="always",
                )),
            ],
        )
        r = validate_graph(g)
        assert r.is_valid

    def test_node_reachable_via_global_target(self):
        g = _make_graph(
            nodes=[
                Node(id="node_1", type="conversation", data=ConversationNodeData(name="A")),
                Node(id="node_esc", type="conversation", data=ConversationNodeData(name="Escalation")),
                Node(id="node_g", type="global", data=GlobalNodeData(
                    name="Escalate", trigger_description="Escalate", target_node_id="node_esc",
                )),
            ],
        )
        r = validate_graph(g)
        assert r.is_valid


class TestIntegrationNodeValidation:
    def test_missing_integration_instance(self):
        g = _make_graph(
            nodes=[
                Node(id="node_1", type="integration", data=IntegrationNodeData(
                    name="CRM", integration_instance_id="", action_id="lookup",
                )),
            ],
        )
        r = validate_graph(g)
        assert not r.is_valid

    def test_integration_instance_not_found(self):
        g = _make_graph(
            nodes=[
                Node(id="node_1", type="integration", data=IntegrationNodeData(
                    name="CRM", integration_instance_id="bad_id", action_id="lookup",
                )),
            ],
        )
        r = validate_graph(g)
        assert not r.is_valid
        assert any("bad_id" in e.message for e in r.errors)

    def test_missing_action_id(self):
        g = _make_graph(
            integrations=[IntegrationInstance(id="inst1", integration_id="hubspot", name="CRM")],
            nodes=[
                Node(id="node_1", type="integration", data=IntegrationNodeData(
                    name="CRM", integration_instance_id="inst1", action_id="",
                )),
            ],
        )
        r = validate_graph(g)
        assert not r.is_valid
        assert any("action" in e.message.lower() for e in r.errors)
