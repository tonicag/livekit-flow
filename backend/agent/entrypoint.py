"""LiveKit agent entrypoint.

Receives workflow JSON via job metadata (from explicit dispatch),
builds all agents from the graph, and starts the session with the entry node agent.
"""

from __future__ import annotations

import json
import logging
import traceback

from dotenv import load_dotenv
from livekit import agents
from livekit.agents import AgentServer, AgentSession
from livekit.plugins import silero

from core.graph import GraphLoader
from core.graph_validator import validate_graph
from core.session_state import WorkflowSession
from core.agent_factory import AgentFactory
from core.model_factory import ModelFactory

load_dotenv(".env.local")

logger = logging.getLogger(__name__)
logging.basicConfig(level=logging.DEBUG)

server = AgentServer()


@server.rtc_session(agent_name="workflow-agent")
async def entrypoint(ctx: agents.JobContext):
    """Main entrypoint for workflow-driven agent sessions."""
    try:
        await _run_workflow(ctx)
    except Exception as e:
        logger.error(f"Fatal error in workflow entrypoint: {e}")
        logger.error(traceback.format_exc())


async def _run_workflow(ctx: agents.JobContext):
    # 1. Load workflow JSON from job metadata (set during dispatch)
    metadata_str = ctx.job.metadata
    logger.info(f"Job metadata length: {len(metadata_str) if metadata_str else 0}")
    if not metadata_str:
        logger.error("No job metadata found - cannot load workflow")
        return

    try:
        metadata = json.loads(metadata_str)
    except json.JSONDecodeError as e:
        logger.error(f"Failed to parse job metadata JSON: {e}")
        return

    workflow_data = metadata.get("workflow")
    if not workflow_data:
        logger.error("No 'workflow' key in job metadata")
        return

    logger.info(f"Loaded workflow: {workflow_data.get('name', 'unknown')}")

    # 2. Parse and validate the graph
    try:
        graph = GraphLoader.parse(workflow_data)
    except Exception as e:
        logger.error(f"Failed to parse graph: {e}")
        logger.error(traceback.format_exc())
        return

    validation = validate_graph(graph)
    if not validation.is_valid:
        for err in validation.errors:
            logger.error(f"Validation error at {err.path}: {err.message}")
        return

    logger.info(f"Graph validated: {len(graph.nodes)} nodes, {len(graph.edges)} edges")

    # 3. Create shared session state
    ws = WorkflowSession(graph=graph)

    # Pre-populate parameters from call metadata
    initial_params = metadata.get("initial_parameters", {})
    ws.parameters.update(initial_params)

    # 4. Build all agents from graph
    try:
        factory = AgentFactory(graph)
        all_agents = factory.build_all(ws)
        logger.info(f"Built {len(all_agents)} agents: {list(all_agents.keys())}")
    except Exception as e:
        logger.error(f"Failed to build agents: {e}")
        logger.error(traceback.format_exc())
        return

    # 5. Verify entry node agent exists
    entry_agent = all_agents.get(graph.entry_node_id)
    if entry_agent is None:
        logger.error(f"Entry node agent '{graph.entry_node_id}' was not built")
        return

    # 6. Create AgentSession with global defaults
    gc = graph.global_config
    stt_str = ModelFactory.create_stt(gc.stt)
    llm_str = ModelFactory.create_llm(gc.llm)
    tts_str = ModelFactory.create_tts(gc.tts)
    logger.info(f"Models - STT: {stt_str}, LLM: {llm_str}, TTS: {tts_str}")

    try:
        session = AgentSession[WorkflowSession](
            userdata=ws,
            stt=stt_str,
            llm=llm_str,
            tts=tts_str,
            vad=silero.VAD.load(),
        )
    except Exception as e:
        logger.error(f"Failed to create AgentSession: {e}")
        logger.error(traceback.format_exc())
        return

    # 7. Connect to the room and start with entry node agent
    logger.info(f"Starting workflow '{graph.name}' with entry node '{graph.entry_node_id}'")
    try:
        await ctx.connect()
        await session.start(agent=entry_agent, room=ctx.room)
    except Exception as e:
        logger.error(f"Failed to start session: {e}")
        logger.error(traceback.format_exc())


if __name__ == "__main__":
    agents.cli.run_app(server)
