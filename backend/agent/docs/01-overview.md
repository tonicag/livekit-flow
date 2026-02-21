# Python Agent - Overview

## What Does This Code Do?

This Python codebase is a **voice AI agent runtime**. It receives a workflow definition (JSON) and dynamically creates live voice agents that talk to callers over the phone or browser.

Think of it like this:

```
Workflow JSON (designed in the frontend canvas)
        |
        v
Python Agent Runtime (this code)
        |
        v
A live voice agent that talks, listens, routes calls, and calls APIs
```

## How It Works (Simple Version)

1. A user designs a workflow in the React frontend (drag-and-drop nodes and edges)
2. When they click "Test Call", the frontend sends the workflow JSON to the Node.js API
3. The API creates a LiveKit room and **dispatches** this Python agent
4. This Python code receives the workflow JSON, builds voice agents from it, and starts talking

## Key Concepts

### LiveKit Agents SDK

LiveKit is a real-time communication platform. Their **Agents SDK** lets you build voice AI agents that can:
- Listen to speech (STT - Speech to Text)
- Think with an LLM (like GPT-4)
- Speak back (TTS - Text to Speech)
- Use tools (call APIs, store data)
- Hand off to other agents

### Workflows as Graphs

A workflow is a **directed graph** — a set of nodes connected by edges:

```
[Host Agent] --"party > 6"--> [Private Dining Agent] --> [Confirmation] --> [End Call]
      |                                                        ^
      +----------"party <= 6"---> [Standard Booking Agent] ----+
```

- **Nodes** = agents or actions (each node becomes an Agent instance)
- **Edges** = routing conditions (when to move from one agent to another)

### Agent Types

| Node Type | What It Does | Example |
|-----------|-------------|---------|
| `conversation` | Talks to the caller, uses tools | "Welcome! What's your name?" |
| `tool_call` | Executes a webhook silently | Look up account in CRM |
| `api_request` | Makes an HTTP request silently | POST to booking API |
| `end_call` | Says goodbye and hangs up | "Thanks for calling!" |
| `global` | Reachable from ANY agent | "Transfer to human" escalation |
| `task` | Built-in tasks (email, DTMF) | Collect caller's email |

### Edge Types (Routing)

| Condition Type | How It Works | Example |
|---------------|-------------|---------|
| `ai` | LLM decides when to transition | "User wants to cancel" |
| `rule` | Deterministic check on a value | `party_size > 6` |
| `always` | Auto-advance after action | After API call, go to next node |

## File Structure

```
backend/agent/
  entrypoint.py              # Starts everything - receives workflow, builds agents
  core/
    graph.py                 # Data models for the workflow JSON
    graph_validator.py       # Validates the workflow before running
    session_state.py         # Shared state + template resolution ({{name}})
    agent_factory.py         # Builds Agent instances from nodes
    model_factory.py         # Creates STT/LLM/TTS config strings
    tool_factory.py          # Creates tools (webhooks, parameter capture, handoffs)
    condition_engine.py      # Evaluates rule conditions (equals, gt, lt, etc.)
    __init__.py              # Module exports
  integrations/
    base.py                  # Base classes for integrations
    __init__.py              # Integration registry
    hubspot.py               # Example HubSpot CRM integration
  tests/
    test_graph_parser.py     # Tests for JSON parsing
    test_condition_engine.py # Tests for rule evaluation
    test_template_resolution.py # Tests for {{template}} resolution
```

## The Big Picture

```
                    +-----------------+
                    |  entrypoint.py  |  Receives job, orchestrates everything
                    +--------+--------+
                             |
              +--------------+--------------+
              |              |              |
     +--------v---+  +------v------+  +----v--------+
     | graph.py   |  | validator   |  | model_      |
     | (parse     |  | (validate   |  | factory.py  |
     |  JSON)     |  |  structure) |  | (STT/LLM/   |
     +--------+---+  +-------------+  |  TTS config)|
              |                        +-------------+
              v
     +--------+--------+
     | agent_factory.py |  Builds all agents
     +--------+---------+
              |
    +---------+---------+-----------+
    |         |         |           |
    v         v         v           v
 Dynamic   Action    EndCall     Task
 Agent     Agent     Agent       Agent
 (talks)   (HTTP)    (goodbye)   (built-in)
    |
    +--- tools from tool_factory.py
    |     (webhooks, param extraction, handoffs)
    |
    +--- conditions from condition_engine.py
          (rule-based routing)
```
