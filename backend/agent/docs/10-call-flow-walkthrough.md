# End-to-End Call Flow Walkthrough

## Restaurant Reservation Example

Let's trace what happens from the moment a user clicks "Test Call" to the agent saying goodbye.

### The Workflow

```
[Host] --rule: party_size > 6--> [Private Dining] --> [Confirmation] --> [End Call]
  |                                                         ^
  +--ai: "details collected, party <= 6"--> [Standard] -----+
```

### Step 1: Frontend Starts the Call

```
User clicks "Test Call" in the frontend
  → POST /api/calls { workflow: {...workflow JSON...} }
  → Node.js API creates a LiveKit room
  → API dispatches agent: AgentDispatchClient.createDispatch(
      roomName, "workflow-agent", { metadata: JSON.stringify({workflow: ...}) }
    )
  → API returns { token, livekit_url } to frontend
  → Frontend connects to room with LiveKitRoom component
```

### Step 2: Python Agent Receives the Job

```
LiveKit sends job to Python agent process
  → entrypoint.py: @server.rtc_session(agent_name="workflow-agent")
  → Reads workflow from ctx.job.metadata
  → GraphLoader.parse(workflow_data) → WorkflowGraph with 5 nodes, 5 edges
  → validate_graph(graph) → OK
```

### Step 3: Build Agents

```
AgentFactory.build_all(session_state):

Pass 1 — Create agents:
  node_host         → DynamicAgent (instructions: "You are the host at La Maison...")
  node_large_party  → DynamicAgent (instructions: "{{guest_name}}'s party of {{party_size}}...")
  node_standard     → DynamicAgent (instructions: "Confirm details for {{guest_name}}...")
  node_confirm      → DynamicAgent (instructions: "Summarize the reservation...")
  node_end          → EndCallAgent (closing_message: "Bon appetit!")

Pass 2 — Wire handoff tools:
  node_host gets:
    - set_guest_name(), set_party_size(), set_date(), set_time(), set_special_occasion()
    - transfer_to_node_standard()  (AI edge tool)
    - (rule edge party_size > 6 is NOT a tool — it's checked automatically)
  node_large_party gets:
    - set_dietary_restrictions()
    - transfer_to_node_confirm()  (AI edge tool)
  node_standard gets:
    - set_dietary_restrictions()
    - transfer_to_node_confirm()  (AI edge tool)
  node_confirm gets:
    - transfer_to_node_end()  (AI edge tool)
```

### Step 4: Start the Session

```
AgentSession created with:
  STT: "deepgram/nova-3:en"
  LLM: "openai/gpt-4.1-mini"
  TTS: "cartesia/sonic-3"
  VAD: silero (detects speech)

session.start(agent=host_agent, room=ctx.room)
```

### Step 5: Host Agent Speaks

```
DynamicAgent(node_host).on_enter():
  1. Set current_node_id = "node_host"
  2. Publish {"workflow.node": "node_host"} to room
  3. Check rule edges:
     - "party_size > 6" → party_size is None → False (skip)
  4. Speak on_enter_message:
     session.generate_reply(instructions="Welcome the caller to La Maison...")
  5. TTS says: "Good evening, thank you for calling La Maison! How may I help you today?"
```

### Step 6: Conversation with Parameter Extraction

```
Caller: "Hi, I'd like to make a reservation for 8 people"

LLM processes speech, decides to call tools:
  → set_guest_name(value="[not provided yet]") — skipped, not enough info
  → set_party_size(value=8)
    Handler runs:
      1. session.parameters["party_size"] = 8
      2. Check rule edges from node_host...
      3. Edge: party_size(8) > 6 → TRUE!
      4. Return (private_dining_agent, "Routing based on party_size")
  → LiveKit SDK sees (Agent, str) return → switches agent
```

### Step 7: Private Dining Agent

```
DynamicAgent(node_large_party).on_enter():
  1. Set current_node_id = "node_large_party"
  2. Re-resolve instructions: "{{guest_name}}'s party of {{party_size}}..."
     → "{{guest_name}}'s party of 8..." (guest_name not yet set)
  3. Check rule edges → none
  4. Speak on_enter_message
  5. TTS says: "For a party of 8, we have some wonderful private dining options..."

Caller: "My name is John, and the Private Room sounds great"

LLM calls:
  → set_guest_name(value="John")  → stored
  → set_dietary_restrictions(value="none")  → stored

Caller: "No allergies"

LLM decides condition met:
  → transfer_to_node_confirm()
  → Returns (confirm_agent, "Transferring to Confirmation")
```

### Step 8: Confirmation Agent

```
DynamicAgent(node_confirm).on_enter():
  1. Re-resolve: "Summarize reservation for {{guest_name}}: date, time..."
     → "Summarize reservation for John: date, time..."
  2. Copy chat context from previous agent (conversation history carries over)
  3. Speak: "Let me confirm your reservation, John. Party of 8 in the Private Room..."

Caller: "That's correct, thank you"

LLM calls:
  → transfer_to_node_end()
```

### Step 9: End Call

```
EndCallAgent(node_end).on_enter():
  1. Resolve closing_message: "We look forward to welcoming you to La Maison, {{guest_name}}!"
     → "We look forward to welcoming you to La Maison, John. Bon appetit!"
  2. Speak message (await — wait for TTS to finish)
  3. Fire post_call_webhook (if configured)
  4. Wait 2 seconds
  5. session.shutdown() → call disconnected
```

### Timeline Summary

```
0s   Host agent speaks greeting
3s   Caller: "Reservation for 8 people"
4s   set_party_size(8) → rule matched → switch to Private Dining
5s   Private Dining agent speaks about options
15s  Caller gives details → parameters extracted
25s  AI condition met → switch to Confirmation
26s  Confirmation agent summarizes
35s  Caller confirms → switch to End Call
36s  Goodbye message plays
39s  Call disconnected
```

## What If party_size Was 4?

The only difference:

```
Step 6: set_party_size(value=4)
  1. session.parameters["party_size"] = 4
  2. Check rule edges: party_size(4) > 6 → FALSE
  3. Return "Recorded party_size: 4" (no handoff)
  4. Conversation continues with Host agent...
  5. Eventually LLM collects all info (name, date, time)
  6. LLM calls transfer_to_node_standard() (AI edge)
  → Standard Booking Agent takes over
```

## Key Takeaways

1. **Rule edges are checked in two places**: on_enter and after parameter extraction
2. **AI edges become tools** — the LLM decides when to call them
3. **Templates resolve at runtime** — instructions update as parameters are collected
4. **Context carries over** — conversation history flows between agents
5. **The frontend tracks progress** via room participant attributes (`workflow.node`)
