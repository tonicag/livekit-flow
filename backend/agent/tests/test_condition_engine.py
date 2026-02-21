"""Tests for condition engine."""

import pytest
from core.graph import WorkflowGraph, EdgeData
from core.session_state import WorkflowSession
from core.condition_engine import evaluate_edge_rule, _resolve_variable


@pytest.fixture
def session():
    ws = WorkflowSession(graph=WorkflowGraph())
    ws.parameters = {"issue_type": "billing", "priority": "5", "name": "Alice"}
    ws.variables = {
        "status": "active",
        "crm_contact": {"plan": "enterprise", "status": "active", "address": {"city": "NYC"}},
        "api_result": {"code": 200, "data": {"items": "found"}},
    }
    return ws


# --- Operator tests ---

class TestEquals:
    def test_match(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="parameters.issue_type", rule_operator="equals", rule_value="billing")
        assert evaluate_edge_rule(ed, session) is True

    def test_no_match(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="parameters.issue_type", rule_operator="equals", rule_value="tech")
        assert evaluate_edge_rule(ed, session) is False

    def test_case_insensitive(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="parameters.issue_type", rule_operator="equals", rule_value="BILLING")
        assert evaluate_edge_rule(ed, session) is True

    def test_numeric_string(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="parameters.priority", rule_operator="equals", rule_value="5")
        assert evaluate_edge_rule(ed, session) is True


class TestNotEquals:
    def test_match(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="parameters.issue_type", rule_operator="not_equals", rule_value="tech")
        assert evaluate_edge_rule(ed, session) is True

    def test_no_match(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="parameters.issue_type", rule_operator="not_equals", rule_value="billing")
        assert evaluate_edge_rule(ed, session) is False


class TestContains:
    def test_match(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="parameters.name", rule_operator="contains", rule_value="lic")
        assert evaluate_edge_rule(ed, session) is True

    def test_no_match(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="parameters.name", rule_operator="contains", rule_value="Bob")
        assert evaluate_edge_rule(ed, session) is False

    def test_case_insensitive(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="parameters.name", rule_operator="contains", rule_value="ALICE")
        assert evaluate_edge_rule(ed, session) is True


class TestGt:
    def test_greater(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="parameters.priority", rule_operator="gt", rule_value="3")
        assert evaluate_edge_rule(ed, session) is True

    def test_not_greater(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="parameters.priority", rule_operator="gt", rule_value="10")
        assert evaluate_edge_rule(ed, session) is False

    def test_equal_not_greater(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="parameters.priority", rule_operator="gt", rule_value="5")
        assert evaluate_edge_rule(ed, session) is False

    def test_non_numeric_returns_false(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="parameters.name", rule_operator="gt", rule_value="3")
        assert evaluate_edge_rule(ed, session) is False


class TestLt:
    def test_less(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="parameters.priority", rule_operator="lt", rule_value="10")
        assert evaluate_edge_rule(ed, session) is True

    def test_not_less(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="parameters.priority", rule_operator="lt", rule_value="3")
        assert evaluate_edge_rule(ed, session) is False

    def test_equal_not_less(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="parameters.priority", rule_operator="lt", rule_value="5")
        assert evaluate_edge_rule(ed, session) is False

    def test_non_numeric_returns_false(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="parameters.name", rule_operator="lt", rule_value="3")
        assert evaluate_edge_rule(ed, session) is False


class TestExists:
    def test_exists(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="parameters.name", rule_operator="exists")
        assert evaluate_edge_rule(ed, session) is True

    def test_not_present(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="parameters.nonexistent", rule_operator="exists")
        assert evaluate_edge_rule(ed, session) is False

    def test_empty_string_not_exists(self, session):
        session.parameters["empty_param"] = ""
        ed = EdgeData(condition_type="rule", rule_variable="parameters.empty_param", rule_operator="exists")
        assert evaluate_edge_rule(ed, session) is False


class TestNotExists:
    def test_missing(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="parameters.nonexistent", rule_operator="not_exists")
        assert evaluate_edge_rule(ed, session) is True

    def test_present(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="parameters.name", rule_operator="not_exists")
        assert evaluate_edge_rule(ed, session) is False

    def test_empty_string_counts_as_not_exists(self, session):
        session.parameters["empty_param"] = ""
        ed = EdgeData(condition_type="rule", rule_variable="parameters.empty_param", rule_operator="not_exists")
        assert evaluate_edge_rule(ed, session) is True


class TestUnsetVariableGuard:
    """Regression tests: unset (None / '') variables must return False for all
    comparison operators. This prevents rule edges from firing before a
    conversation agent has extracted the parameter.

    Bug scenario (lead_qualification workflow):
      Qualification Agent has edge ``budget != under_10k`` to Warm Lead.
      ``budget`` hasn't been extracted yet (None). Old engine compared
      ``str(None) != "under_10k"`` → True, skipping the agent entirely.
    """

    def test_not_equals_none_returns_false(self, session):
        """The exact bug: not_equals must not match when variable is None."""
        ed = EdgeData(condition_type="rule", rule_variable="parameters.budget", rule_operator="not_equals", rule_value="under_10k")
        assert evaluate_edge_rule(ed, session) is False

    def test_not_equals_empty_string_returns_false(self, session):
        session.parameters["budget"] = ""
        ed = EdgeData(condition_type="rule", rule_variable="parameters.budget", rule_operator="not_equals", rule_value="under_10k")
        assert evaluate_edge_rule(ed, session) is False

    def test_equals_none_returns_false(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="parameters.budget", rule_operator="equals", rule_value="enterprise")
        assert evaluate_edge_rule(ed, session) is False

    def test_equals_empty_string_returns_false(self, session):
        session.parameters["budget"] = ""
        ed = EdgeData(condition_type="rule", rule_variable="parameters.budget", rule_operator="equals", rule_value="enterprise")
        assert evaluate_edge_rule(ed, session) is False

    def test_contains_none_returns_false(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="parameters.budget", rule_operator="contains", rule_value="10k")
        assert evaluate_edge_rule(ed, session) is False

    def test_gt_none_returns_false(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="parameters.budget", rule_operator="gt", rule_value="5")
        assert evaluate_edge_rule(ed, session) is False

    def test_lt_none_returns_false(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="parameters.budget", rule_operator="lt", rule_value="5")
        assert evaluate_edge_rule(ed, session) is False

    def test_exists_none_returns_false(self, session):
        """exists correctly returns False for None — this was already working."""
        ed = EdgeData(condition_type="rule", rule_variable="parameters.budget", rule_operator="exists")
        assert evaluate_edge_rule(ed, session) is False

    def test_not_exists_none_returns_true(self, session):
        """not_exists correctly returns True for None — this was already working."""
        ed = EdgeData(condition_type="rule", rule_variable="parameters.budget", rule_operator="not_exists")
        assert evaluate_edge_rule(ed, session) is True

    def test_not_equals_works_when_variable_is_set(self, session):
        """When the variable IS set, not_equals should still work normally."""
        session.parameters["budget"] = "50k_100k"
        ed = EdgeData(condition_type="rule", rule_variable="parameters.budget", rule_operator="not_equals", rule_value="under_10k")
        assert evaluate_edge_rule(ed, session) is True

    def test_not_equals_same_value_returns_false(self, session):
        session.parameters["budget"] = "under_10k"
        ed = EdgeData(condition_type="rule", rule_variable="parameters.budget", rule_operator="not_equals", rule_value="under_10k")
        assert evaluate_edge_rule(ed, session) is False


class TestUnknownOperator:
    def test_returns_false(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="parameters.name", rule_operator="fancy_op", rule_value="x")
        assert evaluate_edge_rule(ed, session) is False


# --- Variable resolution tests ---

class TestVariablePath:
    def test_parameter_dotted(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="parameters.issue_type", rule_operator="equals", rule_value="billing")
        assert evaluate_edge_rule(ed, session) is True

    def test_variable_dotted(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="variables.status", rule_operator="equals", rule_value="active")
        assert evaluate_edge_rule(ed, session) is True

    def test_shorthand_parameter(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="issue_type", rule_operator="equals", rule_value="billing")
        assert evaluate_edge_rule(ed, session) is True

    def test_shorthand_variable(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="status", rule_operator="equals", rule_value="active")
        assert evaluate_edge_rule(ed, session) is True

    def test_shorthand_prefers_parameter(self, session):
        """When both parameters and variables have the same key, parameters win."""
        session.parameters["status"] = "param_status"
        ed = EdgeData(condition_type="rule", rule_variable="status", rule_operator="equals", rule_value="param_status")
        assert evaluate_edge_rule(ed, session) is True


# --- Nested variable resolution ---

class TestNestedVariables:
    def test_one_level(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="variables.crm_contact.plan", rule_operator="equals", rule_value="enterprise")
        assert evaluate_edge_rule(ed, session) is True

    def test_two_levels(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="variables.crm_contact.address.city", rule_operator="equals", rule_value="NYC")
        assert evaluate_edge_rule(ed, session) is True

    def test_nonexistent_nested_key(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="variables.crm_contact.nonexistent", rule_operator="exists")
        assert evaluate_edge_rule(ed, session) is False

    def test_traversal_through_non_dict(self, session):
        """Traversing past a scalar returns None."""
        ed = EdgeData(condition_type="rule", rule_variable="variables.crm_contact.plan.deep.path", rule_operator="exists")
        assert evaluate_edge_rule(ed, session) is False

    def test_nested_numeric_value(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="variables.api_result.code", rule_operator="equals", rule_value="200")
        assert evaluate_edge_rule(ed, session) is True

    def test_nested_gt(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="variables.api_result.code", rule_operator="gt", rule_value="100")
        assert evaluate_edge_rule(ed, session) is True

    def test_nested_contains(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="variables.api_result.data.items", rule_operator="contains", rule_value="found")
        assert evaluate_edge_rule(ed, session) is True

    def test_shorthand_nested(self, session):
        """Shorthand path like 'crm_contact.plan' resolves through variables."""
        ed = EdgeData(condition_type="rule", rule_variable="crm_contact.plan", rule_operator="equals", rule_value="enterprise")
        assert evaluate_edge_rule(ed, session) is True

    def test_variable_that_is_a_list(self, session):
        session.variables["tags"] = ["vip", "enterprise"]
        ed = EdgeData(condition_type="rule", rule_variable="variables.tags", rule_operator="contains", rule_value="vip")
        assert evaluate_edge_rule(ed, session) is True

    def test_nonexistent_top_level_variable(self, session):
        ed = EdgeData(condition_type="rule", rule_variable="variables.does_not_exist.sub", rule_operator="exists")
        assert evaluate_edge_rule(ed, session) is False


# --- Direct _resolve_variable tests ---

class TestResolveVariable:
    def test_parameter_path(self, session):
        assert _resolve_variable("parameters.name", session) == "Alice"

    def test_variable_path(self, session):
        assert _resolve_variable("variables.status", session) == "active"

    def test_nested_variable(self, session):
        assert _resolve_variable("variables.crm_contact.plan", session) == "enterprise"

    def test_deeply_nested(self, session):
        assert _resolve_variable("variables.crm_contact.address.city", session) == "NYC"

    def test_none_for_missing(self, session):
        assert _resolve_variable("parameters.missing", session) is None

    def test_none_for_bad_nested(self, session):
        assert _resolve_variable("variables.status.sub", session) is None

    def test_shorthand(self, session):
        assert _resolve_variable("issue_type", session) == "billing"

    def test_shorthand_nested(self, session):
        assert _resolve_variable("crm_contact.address.city", session) == "NYC"

    def test_empty_path_segment(self, session):
        """A path like 'variables.' with trailing dot returns the variable '' key or None."""
        result = _resolve_variable("variables.", session)
        assert result is None

    def test_dict_value_returned_as_dict(self, session):
        """Resolving to a dict returns the dict, not a string."""
        result = _resolve_variable("variables.crm_contact.address", session)
        assert isinstance(result, dict)
        assert result == {"city": "NYC"}

    def test_integer_value(self, session):
        result = _resolve_variable("variables.api_result.code", session)
        assert result == 200
