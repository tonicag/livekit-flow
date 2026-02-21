"""Agent factory: builds LiveKit Agent instances from workflow graph nodes.

Agent types:
- DynamicAgent: Conversation node -> full Agent with tools, instructions, handoffs
- ActionAgent: Executes tool_call or api_request on_enter, stores result, auto-advances
- EndCallAgent: Says closing message, fires webhook, disconnects
"""

from __future__ import annotations

import json
import logging
from typing import Any

import httpx
from livekit.agents import Agent, AgentSession, RunContext, mcp

from .graph import (
    WorkflowGraph,
    Node,
    Edge,
    ConversationNodeData,
    ToolCallNodeData,
    APIRequestNodeData,
    EndCallNodeData,
    GlobalNodeData,
    IntegrationNodeData,
    TaskNodeData,
)
from .session_state import WorkflowSession, resolve_template, resolve_dict_template
from .model_factory import ModelFactory
from .tool_factory import (
    create_webhook_tool,
    create_parameter_extraction_tool,
    create_handoff_tool,
    create_global_escalation_tool,
    create_integration_tool,
)
from .condition_engine import evaluate_edge_rule

logger = logging.getLogger(__name__)


async def _publish_current_node(agent: Agent, node_id: str) -> None:
    """Publish the current node ID as a participant attribute so the frontend can track it."""
    import asyncio

    for attempt in range(3):
        try:
            room = agent.session.room_io.room
            await room.local_participant.set_attributes({
                "workflow.node": node_id,
            })
            return
        except Exception:
            if attempt < 2:
                await asyncio.sleep(0.5)
    logger.debug(f"Could not publish node attribute for {node_id} after retries")


class DynamicAgent(Agent):
    """A conversation node agent with dynamic tools and instructions."""

    def __init__(
        self,
        node: Node,
        session_state: WorkflowSession,
        graph: WorkflowGraph,
        tools: list | None = None,
        mcp_servers: list | None = None,
        chat_ctx=None,
        **kwargs,
    ):
        self._node = node
        self._session_state = session_state
        self._graph = graph
        data: ConversationNodeData = node.data

        # Resolve template variables in instructions
        instructions = resolve_template(data.instructions, session_state)

        super().__init__(
            instructions=instructions,
            tools=tools or [],
            mcp_servers=mcp_servers or [],
            chat_ctx=chat_ctx,
            **kwargs,
        )

    async def on_enter(self) -> None:
        try:
            self._session_state.current_node_id = self._node.id
            await _publish_current_node(self, self._node.id)
            data: ConversationNodeData = self._node.data

            # Re-resolve instructions with latest state
            self._instructions = resolve_template(data.instructions, self._session_state)

            # Re-resolve handoff tool descriptions that have AI context variables
            await self._resolve_handoff_context()

            # Copy context from previous agent if configured
            prev_agent = self._session_state.prev_agent
            if prev_agent is not None and data.context_mode != "none":
                try:
                    copied_ctx = prev_agent.chat_ctx.copy(
                        exclude_instructions=True,
                        exclude_function_call=False,
                        exclude_handoff=True,
                        exclude_config_update=True,
                    )
                    if data.context_mode == "last_n":
                        copied_ctx = copied_ctx.truncate(max_items=data.context_messages)
                    current_ctx = self.chat_ctx.copy()
                    existing_ids = {item.id for item in current_ctx.items}
                    new_items = [item for item in copied_ctx.items if item.id not in existing_ids]
                    current_ctx.items.extend(new_items)
                    await self.update_chat_ctx(current_ctx)
                except Exception as e:
                    logger.warning(f"Failed to copy context from previous agent: {e}")

            # Check outgoing rule edges first — auto-transition if any match
            edges = self._graph.get_edges_from(self._node.id)
            for edge in edges:
                if edge.data.condition_type == "rule":
                    if evaluate_edge_rule(edge.data, self._session_state):
                        target_agent = self._session_state.agents.get(edge.target)
                        if target_agent:
                            logger.info(f"Rule edge matched, advancing from {self._node.id} to {edge.target}")
                            self._session_state.prev_agent = self
                            self.session.update_agent(target_agent)
                            return  # Don't speak greeting, just transition

            # No rule matched — speak greeting and let LLM handle AI edges
            if data.on_enter_message:
                message = resolve_template(data.on_enter_message, self._session_state)
                self.session.generate_reply(instructions=message)
        except Exception as e:
            logger.error(f"Error in DynamicAgent.on_enter for {self._node.id}: {e}")
            import traceback
            logger.error(traceback.format_exc())


    async def _resolve_handoff_context(self) -> None:
        """Re-resolve handoff tool descriptions with actual variable values at runtime."""
        updated = False
        for tool in self._tools:
            edge_data = getattr(tool, "_edge_data", None)
            base_desc = getattr(tool, "_base_description", None)
            if edge_data is None or base_desc is None:
                continue
            context_vars = getattr(edge_data, "ai_context_variables", None)
            if not context_vars:
                continue

            # Build context appendix with actual variable values
            parts = []
            for var_path in context_vars:
                value = None
                if var_path.startswith("parameters."):
                    key = var_path[len("parameters."):]
                    value = self._session_state.parameters.get(key)
                elif var_path.startswith("variables."):
                    key = var_path[len("variables."):]
                    value = self._session_state.variables.get(key)

                if value is not None:
                    if isinstance(value, (dict, list)):
                        value_str = json.dumps(value, default=str)
                    else:
                        value_str = str(value)
                    parts.append(f"{var_path}: {value_str}")

            if parts:
                context_text = "\n".join(parts)
                new_desc = f"{base_desc}\n\nRelevant data:\n{context_text}"
                # Update the tool's raw_schema description via SDK's public info property
                tool_info = getattr(tool, "info", None)
                raw_schema = getattr(tool_info, "raw_schema", None) if tool_info else None
                if isinstance(raw_schema, dict):
                    raw_schema["description"] = new_desc
                    updated = True

        if updated:
            try:
                await self.update_tools(self._tools)
            except Exception as e:
                logger.debug(f"Could not push updated tool descriptions: {e}")


class ActionAgent(Agent):
    """Executes a tool_call or api_request on_enter, stores result, auto-advances."""

    def __init__(self, node: Node, session_state: WorkflowSession, graph: WorkflowGraph):
        self._node = node
        self._session_state = session_state
        self._graph = graph
        super().__init__(instructions="Executing action...")

    async def on_enter(self) -> None:
        self._session_state.current_node_id = self._node.id
        await _publish_current_node(self, self._node.id)

        if self._node.type == "tool_call":
            await self._execute_tool_call()
        elif self._node.type == "api_request":
            await self._execute_api_request()

        # Auto-advance: check rule edges first, then "always" edge
        await self._auto_advance()

    async def _execute_tool_call(self) -> None:
        data: ToolCallNodeData = self._node.data
        tool_def = self._session_state.graph.get_tool_def(data.tool_id)
        if not tool_def:
            logger.error(f"Tool {data.tool_id} not found for tool_call node {self._node.id}")
            return

        # Resolve input mapping
        inputs = {}
        for key, template in data.input_mapping.items():
            inputs[key] = resolve_template(template, self._session_state)

        # Execute webhook
        wh = tool_def.webhook
        url = resolve_template(wh.url, self._session_state)
        for key, val in inputs.items():
            url = url.replace(f"{{{{{key}}}}}", str(val))

        headers = {k: resolve_template(v, self._session_state) for k, v in wh.headers.items()}

        body = None
        if wh.method.upper() in ("POST", "PUT", "PATCH"):
            if wh.body_template:
                body = resolve_dict_template(wh.body_template, self._session_state)
            else:
                body = inputs

        try:
            async with httpx.AsyncClient(timeout=wh.timeout_seconds) as client:
                resp = await client.request(
                    method=wh.method.upper(), url=url, headers=headers, json=body
                )
                try:
                    result = resp.json()
                except Exception:
                    result = resp.text
        except Exception as e:
            logger.error(f"Tool call failed: {e}")
            result = {"error": str(e)}

        if data.output_variable:
            self._session_state.set_variable(data.output_variable, result)
            logger.info(f"Stored result in variable '{data.output_variable}'")

    async def _execute_api_request(self) -> None:
        data: APIRequestNodeData = self._node.data
        url = resolve_template(data.url, self._session_state)
        headers = {k: resolve_template(v, self._session_state) for k, v in data.headers.items()}
        body = resolve_dict_template(data.body_template, self._session_state) if data.body_template else None

        try:
            async with httpx.AsyncClient(timeout=30) as client:
                resp = await client.request(
                    method=data.method.upper(), url=url, headers=headers, json=body
                )
                try:
                    result = resp.json()
                except Exception:
                    result = resp.text
        except Exception as e:
            logger.error(f"API request failed: {e}")
            result = {"error": str(e)}

        if data.output_variable:
            self._session_state.set_variable(data.output_variable, result)
            logger.info(f"Stored API result in variable '{data.output_variable}'")

    async def _auto_advance(self) -> None:
        edges = self._graph.get_edges_from(self._node.id)
        # Check rule edges first
        for edge in edges:
            if edge.data.condition_type == "rule":
                if evaluate_edge_rule(edge.data, self._session_state):
                    target_agent = self._session_state.agents.get(edge.target)
                    if target_agent:
                        logger.info(f"Rule edge matched, auto-advancing from {self._node.id} to {edge.target}")
                        self._session_state.prev_agent = self
                        self.session.update_agent(target_agent)
                        return
        # Fall back to "always" edge
        for edge in edges:
            if edge.data.condition_type == "always":
                target_agent = self._session_state.agents.get(edge.target)
                if target_agent:
                    logger.info(f"Auto-advancing to {edge.target}")
                    self._session_state.prev_agent = self
                    self.session.update_agent(target_agent)
                    return
        logger.warning(f"No matching edge found from node {self._node.id}")


class IntegrationActionAgent(Agent):
    """Executes an integration action on_enter, stores result, auto-advances."""

    def __init__(self, node: Node, session_state: WorkflowSession, graph: WorkflowGraph):
        self._node = node
        self._session_state = session_state
        self._graph = graph
        super().__init__(instructions="Executing integration action...")

    async def on_enter(self) -> None:
        self._session_state.current_node_id = self._node.id
        await _publish_current_node(self, self._node.id)
        data: IntegrationNodeData = self._node.data

        from integrations import get_integration

        instance = self._graph.get_integration(data.integration_instance_id)
        if not instance:
            logger.error(f"Integration instance '{data.integration_instance_id}' not found")
            await self._auto_advance()
            return

        defn = get_integration(instance.integration_id)
        if not defn:
            logger.error(f"Integration '{instance.integration_id}' not found in registry")
            await self._auto_advance()
            return

        action = defn.get_action(data.action_id)
        if not action or not action.execute:
            logger.error(f"Action '{data.action_id}' not found or has no execute function")
            await self._auto_advance()
            return

        # Resolve input mapping
        inputs = {}
        for key, template in data.input_mapping.items():
            inputs[key] = resolve_template(template, self._session_state)

        try:
            result = await action.execute(instance.credentials, inputs, self._session_state)
        except Exception as e:
            logger.error(f"Integration action '{data.action_id}' failed: {e}")
            result = {"error": str(e)}

        if data.output_variable:
            self._session_state.set_variable(data.output_variable, result)
            logger.info(f"Integration result stored in '{data.output_variable}'")

        await self._auto_advance()

    async def _auto_advance(self) -> None:
        edges = self._graph.get_edges_from(self._node.id)
        # Check rule edges first
        for edge in edges:
            if edge.data.condition_type == "rule":
                if evaluate_edge_rule(edge.data, self._session_state):
                    target_agent = self._session_state.agents.get(edge.target)
                    if target_agent:
                        logger.info(f"Rule edge matched, auto-advancing from {self._node.id} to {edge.target}")
                        self._session_state.prev_agent = self
                        self.session.update_agent(target_agent)
                        return
        # Fall back to "always" edge
        for edge in edges:
            if edge.data.condition_type == "always":
                target_agent = self._session_state.agents.get(edge.target)
                if target_agent:
                    logger.info(f"Auto-advancing to {edge.target}")
                    self._session_state.prev_agent = self
                    self.session.update_agent(target_agent)
                    return
        logger.warning(f"No matching edge found from node {self._node.id}")


class EndCallAgent(Agent):
    """Says closing message, fires post-call webhook, and disconnects."""

    def __init__(self, node: Node, session_state: WorkflowSession):
        self._node = node
        self._session_state = session_state
        super().__init__(instructions="Ending call...")

    async def on_enter(self) -> None:
        try:
            self._session_state.current_node_id = self._node.id
            await _publish_current_node(self, self._node.id)
            data: EndCallNodeData = self._node.data

            if data.closing_message:
                message = resolve_template(data.closing_message, self._session_state)
                speech = self.session.generate_reply(instructions=f"Say exactly this: {message}")
                # Wait for the closing message to finish before disconnecting
                await speech

            # Fire post-call webhook
            if data.post_call_webhook and data.post_call_webhook.url:
                await self._fire_webhook(data.post_call_webhook)

            # Disconnect after a brief pause to let TTS finish
            import asyncio
            await asyncio.sleep(2)
            self.session.shutdown()
        except Exception as e:
            logger.error(f"Error in EndCallAgent.on_enter for {self._node.id}: {e}")
            import traceback
            logger.error(traceback.format_exc())

    async def _fire_webhook(self, wh) -> None:
        url = resolve_template(wh.url, self._session_state)
        headers = {k: resolve_template(v, self._session_state) for k, v in wh.headers.items()}
        body = None
        if wh.body_template:
            body = resolve_dict_template(wh.body_template, self._session_state)
        else:
            body = {"parameters": self._session_state.parameters}

        try:
            async with httpx.AsyncClient(timeout=wh.timeout_seconds) as client:
                await client.request(method=wh.method.upper(), url=url, headers=headers, json=body)
            logger.info(f"Post-call webhook fired to {url}")
        except Exception as e:
            logger.error(f"Post-call webhook failed: {e}")


class TaskAgent(Agent):
    """Runs a prebuilt or custom AgentTask on_enter, stores result, auto-advances."""

    def __init__(
        self,
        node: Node,
        session_state: WorkflowSession,
        graph: WorkflowGraph,
        tools: list | None = None,
        mcp_servers: list | None = None,
    ):
        self._node = node
        self._session_state = session_state
        self._graph = graph
        self._has_tools = bool(tools or mcp_servers)
        super().__init__(
            instructions=node.data.instructions or "Executing task...",
            tools=tools or [],
            mcp_servers=mcp_servers or [],
        )

    async def on_enter(self) -> None:
        self._session_state.current_node_id = self._node.id
        await _publish_current_node(self, self._node.id)
        data: TaskNodeData = self._node.data

        # Build chat_ctx from prev agent if available
        chat_ctx_kwargs: dict = {}
        if self._session_state.prev_agent:
            try:
                chat_ctx_kwargs["chat_ctx"] = self._session_state.prev_agent.chat_ctx.copy(
                    exclude_instructions=True,
                    exclude_function_call=True,
                    exclude_handoff=True,
                    exclude_config_update=True,
                )
            except Exception:
                pass

        try:
            if data.task_type == "get_email":
                from livekit.agents.beta.workflows import GetEmailTask
                task = GetEmailTask(extra_instructions=data.instructions, **chat_ctx_kwargs)
                result = await task
            elif data.task_type == "get_address":
                from livekit.agents.beta.workflows import GetAddressTask
                task = GetAddressTask(extra_instructions=data.instructions, **chat_ctx_kwargs)
                result = await task
            elif data.task_type == "get_dtmf":
                from livekit.agents.beta.workflows import GetDtmfTask
                task = GetDtmfTask(
                    num_digits=data.dtmf_num_digits,
                    ask_for_confirmation=data.dtmf_ask_confirmation,
                    **chat_ctx_kwargs,
                )
                result = await task
            elif data.task_type == "warm_transfer":
                from livekit.agents.beta.workflows import WarmTransferTask
                phone = resolve_template(data.transfer_phone_number, self._session_state)
                task = WarmTransferTask(
                    target_phone_number=phone,
                    sip_trunk_id=data.sip_trunk_id or None,
                    **chat_ctx_kwargs,
                )
                result = await task
            else:
                # Custom task with tools: behave like a conversation agent
                if self._has_tools:
                    # Re-resolve instructions with latest state
                    self._instructions = resolve_template(data.instructions, self._session_state)

                    # Check outgoing rule edges first — auto-transition if matched
                    edges = self._graph.get_edges_from(self._node.id)
                    for edge in edges:
                        if edge.data.condition_type == "rule":
                            if evaluate_edge_rule(edge.data, self._session_state):
                                target_agent = self._session_state.agents.get(edge.target)
                                if target_agent:
                                    logger.info(f"Rule edge matched, advancing from task {self._node.id} to {edge.target}")
                                    self._session_state.prev_agent = self
                                    self.session.update_agent(target_agent)
                                    return

                    # No rule matched — speak instructions and let LLM handle AI edges
                    if data.instructions:
                        message = resolve_template(data.instructions, self._session_state)
                        self.session.generate_reply(instructions=message)
                    return  # Stay in this agent — don't auto-advance

                # Custom task without tools — just speak and mark complete
                if data.instructions:
                    message = resolve_template(data.instructions, self._session_state)
                    self.session.generate_reply(instructions=message)
                result = {"status": "completed"}
        except Exception as e:
            logger.error(f"Task '{data.task_type}' failed for node {self._node.id}: {e}")
            result = {"error": str(e)}

        # Store result
        if data.result_variable:
            import dataclasses
            result_dict = dataclasses.asdict(result) if dataclasses.is_dataclass(result) else result
            self._session_state.set_variable(data.result_variable, result_dict)
            logger.info(f"Task result stored in variable '{data.result_variable}'")

        await self._auto_advance()

    async def _auto_advance(self) -> None:
        edges = self._graph.get_edges_from(self._node.id)
        for edge in edges:
            if edge.data.condition_type == "rule":
                if evaluate_edge_rule(edge.data, self._session_state):
                    target_agent = self._session_state.agents.get(edge.target)
                    if target_agent:
                        logger.info(f"Rule edge matched, auto-advancing from {self._node.id} to {edge.target}")
                        self._session_state.prev_agent = self
                        self.session.update_agent(target_agent)
                        return
        for edge in edges:
            if edge.data.condition_type == "always":
                target_agent = self._session_state.agents.get(edge.target)
                if target_agent:
                    logger.info(f"Auto-advancing to {edge.target}")
                    self._session_state.prev_agent = self
                    self.session.update_agent(target_agent)
                    return
        logger.warning(f"No matching edge found from task node {self._node.id}")


class AgentFactory:
    """Builds all Agent instances from a WorkflowGraph."""

    def __init__(self, graph: WorkflowGraph):
        self.graph = graph

    def build_all(self, session_state: WorkflowSession) -> dict[str, Agent]:
        """Build all agents and wire handoff tools.

        Returns a dict of node_id -> Agent.
        """
        agents: dict[str, Agent] = {}

        # First pass: create all agents without handoff tools
        for node in self.graph.nodes:
            if node.type == "conversation":
                agent = self._build_conversation_agent(node, session_state)
                agents[node.id] = agent
            elif node.type in ("tool_call", "api_request"):
                agents[node.id] = ActionAgent(node, session_state, self.graph)
            elif node.type == "integration":
                agents[node.id] = IntegrationActionAgent(node, session_state, self.graph)
            elif node.type == "task":
                agents[node.id] = self._build_task_agent(node, session_state)
            elif node.type == "end_call":
                agents[node.id] = EndCallAgent(node, session_state)
            elif node.type == "global":
                # Global nodes don't get their own agent - they inject tools into others
                pass

        # Store agents in session state for cross-reference
        session_state.agents = agents

        # Second pass: wire handoff tools (edges) onto conversation agents and custom task agents with tools
        for node in self.graph.nodes:
            is_conversation = node.type == "conversation"
            is_tooled_task = (
                node.type == "task"
                and isinstance(node.data, TaskNodeData)
                and node.data.task_type == "custom"
                and (node.data.tools or node.data.mcp_servers)
            )
            if not is_conversation and not is_tooled_task:
                continue
            agent = agents[node.id]
            handoff_tools = self._build_handoff_tools(node, session_state)
            global_tools = self._build_global_tools(session_state)
            if handoff_tools or global_tools:
                # Agent is not yet running, so we can safely modify _tools directly
                # (update_tools is async and requires an active activity)
                agent._tools = [*agent._tools, *handoff_tools, *global_tools]

        return agents

    def _build_conversation_agent(self, node: Node, session_state: WorkflowSession) -> DynamicAgent:
        data: ConversationNodeData = node.data
        tools = []

        # Webhook tools
        for tool_id in data.tools:
            tool_def = self.graph.get_tool_def(tool_id)
            if tool_def:
                tools.append(create_webhook_tool(tool_def))

        # Parameter extraction tools
        for param_name in data.extract_parameters:
            param = self.graph.get_parameter(param_name)
            if param:
                tools.append(create_parameter_extraction_tool(param))

        # Integration tools (LLM-callable)
        for int_ref in data.integration_tools:
            instance = self.graph.get_integration(int_ref.integration_instance_id)
            if instance:
                try:
                    tools.append(create_integration_tool(int_ref, instance))
                except ValueError as e:
                    logger.warning(f"Skipping integration tool: {e}")

        # MCP servers
        mcp_servers = []
        for mcp_id in data.mcp_servers:
            mcp_def = self.graph.get_mcp_server(mcp_id)
            if mcp_def:
                mcp_servers.append(mcp.MCPServerHTTP(mcp_def.url))

        # Model overrides
        kwargs = {}
        if data.overrides:
            tts_str = ModelFactory.create_tts_override(data.overrides)
            if tts_str:
                kwargs["tts"] = tts_str
            llm_str = ModelFactory.create_llm_override(data.overrides)
            if llm_str:
                kwargs["llm"] = llm_str
            stt_str = ModelFactory.create_stt_override(data.overrides)
            if stt_str:
                kwargs["stt"] = stt_str

        return DynamicAgent(
            node=node,
            session_state=session_state,
            graph=self.graph,
            tools=tools,
            mcp_servers=mcp_servers,
            **kwargs,
        )

    def _build_task_agent(self, node: Node, session_state: WorkflowSession) -> TaskAgent:
        """Build a TaskAgent, optionally with webhook tools and MCP servers for custom tasks."""
        data: TaskNodeData = node.data
        tools = []
        mcp_servers = []

        if data.task_type == "custom":
            # Webhook tools
            for tool_id in data.tools:
                tool_def = self.graph.get_tool_def(tool_id)
                if tool_def:
                    tools.append(create_webhook_tool(tool_def))

            # MCP servers
            for mcp_id in data.mcp_servers:
                mcp_def = self.graph.get_mcp_server(mcp_id)
                if mcp_def:
                    mcp_servers.append(mcp.MCPServerHTTP(mcp_def.url))

        return TaskAgent(
            node=node,
            session_state=session_state,
            graph=self.graph,
            tools=tools if tools else None,
            mcp_servers=mcp_servers if mcp_servers else None,
        )

    def _build_handoff_tools(self, node: Node, session_state: WorkflowSession) -> list:
        """Build handoff tools from edges leaving this node."""
        tools = []
        edges = self.graph.get_edges_from(node.id)
        for edge in edges:
            if edge.data.condition_type == "ai":
                target_node = self.graph.get_node(edge.target)
                if target_node:
                    tools.append(create_handoff_tool(edge, target_node, session_state))
        return tools

    def _build_global_tools(self, session_state: WorkflowSession) -> list:
        """Build global escalation tools from global nodes."""
        tools = []
        for node in self.graph.get_global_nodes():
            tools.append(create_global_escalation_tool(node, session_state))
        return tools
