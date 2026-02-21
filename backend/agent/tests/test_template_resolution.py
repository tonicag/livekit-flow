"""Tests for template resolution."""

import json
import pytest
from core.graph import WorkflowGraph
from core.session_state import WorkflowSession, resolve_template, resolve_dict_template


@pytest.fixture
def session():
    ws = WorkflowSession(graph=WorkflowGraph())
    ws.parameters = {"customer_name": "Alice", "issue_type": "billing", "age": 30}
    ws.variables = {"account_info": {"id": "123", "balance": 50.0}, "status": "active"}
    return ws


# --- Basic parameter resolution ---

def test_simple_parameter(session):
    assert resolve_template("Hello {{customer_name}}", session) == "Hello Alice"


def test_dotted_parameter(session):
    assert resolve_template("Type: {{parameters.issue_type}}", session) == "Type: billing"


def test_dotted_variable(session):
    assert resolve_template("Status: {{variables.status}}", session) == "Status: active"


def test_parameters_json(session):
    result = resolve_template("Params: {{parameters_json}}", session)
    assert '"customer_name": "Alice"' in result


def test_multiple_templates(session):
    result = resolve_template("{{customer_name}} has issue {{issue_type}}", session)
    assert result == "Alice has issue billing"


def test_unresolved_template(session):
    result = resolve_template("Hello {{unknown_param}}", session)
    assert result == "Hello {{unknown_param}}"


def test_no_template():
    ws = WorkflowSession(graph=WorkflowGraph())
    assert resolve_template("plain text", ws) == "plain text"


def test_empty_string():
    ws = WorkflowSession(graph=WorkflowGraph())
    assert resolve_template("", ws) == ""


def test_dict_template(session):
    data = {
        "name": "{{customer_name}}",
        "nested": {"type": "{{issue_type}}"},
        "list": ["{{customer_name}}", "literal"],
    }
    result = resolve_dict_template(data, session)
    assert result["name"] == "Alice"
    assert result["nested"]["type"] == "billing"
    assert result["list"] == ["Alice", "literal"]


def test_variable_dict_serialized(session):
    result = resolve_template("Info: {{variables.account_info}}", session)
    assert '"id": "123"' in result


def test_number_parameter(session):
    result = resolve_template("Age: {{age}}", session)
    assert result == "Age: 30"


# --- New tests: edge cases ---

class TestWhitespaceInTemplates:
    def test_spaces_around_key(self, session):
        """Templates with spaces like {{ customer_name }} are stripped."""
        result = resolve_template("Hello {{ customer_name }}", session)
        assert result == "Hello Alice"

    def test_spaces_around_dotted(self, session):
        result = resolve_template("{{ parameters.issue_type }}", session)
        assert result == "billing"


class TestVariableTypes:
    def test_boolean_parameter(self):
        ws = WorkflowSession(graph=WorkflowGraph())
        ws.parameters = {"active": True}
        result = resolve_template("Active: {{active}}", ws)
        assert result == "Active: True"

    def test_none_parameter_via_shorthand(self):
        ws = WorkflowSession(graph=WorkflowGraph())
        ws.parameters = {"val": None}
        # Shorthand checks `if key in session.parameters` (True), then str(None) -> "None"
        result = resolve_template("Val: {{val}}", ws)
        assert result == "Val: None"

    def test_none_parameter_via_dotted_path_unresolved(self):
        ws = WorkflowSession(graph=WorkflowGraph())
        ws.parameters = {"val": None}
        # Dotted path checks `if val is not None` -> False, so unresolved
        result = resolve_template("Val: {{parameters.val}}", ws)
        assert "{{parameters.val}}" in result

    def test_zero_parameter(self):
        ws = WorkflowSession(graph=WorkflowGraph())
        ws.parameters = {"count": 0}
        result = resolve_template("Count: {{count}}", ws)
        assert result == "Count: 0"

    def test_empty_string_parameter(self):
        ws = WorkflowSession(graph=WorkflowGraph())
        ws.parameters = {"name": ""}
        result = resolve_template("Name: {{name}}", ws)
        assert result == "Name: "

    def test_list_variable(self):
        ws = WorkflowSession(graph=WorkflowGraph())
        ws.variables = {"tags": ["vip", "enterprise"]}
        result = resolve_template("Tags: {{variables.tags}}", ws)
        parsed = json.loads(result.replace("Tags: ", ""))
        assert parsed == ["vip", "enterprise"]

    def test_nested_dict_variable(self, session):
        result = resolve_template("Info: {{variables.account_info}}", session)
        assert '"id": "123"' in result
        assert '"balance": 50.0' in result


class TestMultipleTemplatesInOneString:
    def test_three_params(self, session):
        tpl = "{{customer_name}} ({{age}}) - {{issue_type}}"
        result = resolve_template(tpl, session)
        assert result == "Alice (30) - billing"

    def test_mixed_param_and_variable(self, session):
        result = resolve_template("{{customer_name}}: {{variables.status}}", session)
        assert result == "Alice: active"

    def test_mixed_resolved_and_unresolved(self, session):
        result = resolve_template("{{customer_name}} and {{unknown}}", session)
        assert result == "Alice and {{unknown}}"


class TestParametersJson:
    def test_parameters_json_is_valid_json(self, session):
        result = resolve_template("{{parameters_json}}", session)
        parsed = json.loads(result)
        assert parsed["customer_name"] == "Alice"
        assert parsed["issue_type"] == "billing"
        assert parsed["age"] == 30

    def test_parameters_json_empty(self):
        ws = WorkflowSession(graph=WorkflowGraph())
        result = resolve_template("{{parameters_json}}", ws)
        assert json.loads(result) == {}


class TestShorthandResolution:
    def test_shorthand_finds_parameter_first(self):
        ws = WorkflowSession(graph=WorkflowGraph())
        ws.parameters = {"name": "param_val"}
        ws.variables = {"name": "var_val"}
        result = resolve_template("{{name}}", ws)
        assert result == "param_val"

    def test_shorthand_falls_back_to_variable(self):
        ws = WorkflowSession(graph=WorkflowGraph())
        ws.variables = {"api_status": "success"}
        result = resolve_template("{{api_status}}", ws)
        assert result == "success"


# --- resolve_dict_template edge cases ---

class TestDictTemplate:
    def test_non_string_values_preserved(self, session):
        data = {"count": 42, "active": True, "name": "{{customer_name}}"}
        result = resolve_dict_template(data, session)
        assert result["count"] == 42
        assert result["active"] is True
        assert result["name"] == "Alice"

    def test_deeply_nested_dict(self, session):
        data = {
            "level1": {
                "level2": {
                    "level3": "{{customer_name}}"
                }
            }
        }
        result = resolve_dict_template(data, session)
        assert result["level1"]["level2"]["level3"] == "Alice"

    def test_list_with_mixed_types(self, session):
        data = {"items": ["{{customer_name}}", 42, {"key": "{{issue_type}}"}]}
        result = resolve_dict_template(data, session)
        assert result["items"] == ["Alice", 42, {"key": "billing"}]

    def test_empty_dict(self, session):
        result = resolve_dict_template({}, session)
        assert result == {}

    def test_original_dict_not_mutated(self, session):
        data = {"name": "{{customer_name}}"}
        original_value = data["name"]
        resolve_dict_template(data, session)
        assert data["name"] == original_value


# --- WorkflowSession methods ---

class TestWorkflowSession:
    def test_set_and_get_parameter(self):
        ws = WorkflowSession(graph=WorkflowGraph())
        ws.set_parameter("foo", "bar")
        assert ws.get_parameter("foo") == "bar"

    def test_get_parameter_default(self):
        ws = WorkflowSession(graph=WorkflowGraph())
        assert ws.get_parameter("missing", "default_val") == "default_val"

    def test_set_and_get_variable(self):
        ws = WorkflowSession(graph=WorkflowGraph())
        ws.set_variable("result", {"ok": True})
        assert ws.get_variable("result") == {"ok": True}

    def test_get_variable_default(self):
        ws = WorkflowSession(graph=WorkflowGraph())
        assert ws.get_variable("missing", []) == []

    def test_parameters_json_property(self):
        ws = WorkflowSession(graph=WorkflowGraph())
        ws.parameters = {"a": 1, "b": "two"}
        parsed = json.loads(ws.parameters_json)
        assert parsed == {"a": 1, "b": "two"}

    def test_overwrite_parameter(self):
        ws = WorkflowSession(graph=WorkflowGraph())
        ws.set_parameter("x", "old")
        ws.set_parameter("x", "new")
        assert ws.get_parameter("x") == "new"

    def test_overwrite_variable(self):
        ws = WorkflowSession(graph=WorkflowGraph())
        ws.set_variable("x", "old")
        ws.set_variable("x", "new")
        assert ws.get_variable("x") == "new"
