/**
 * Call dispatch and token generation routes.
 */

import { Router, type Request, type Response } from "express";
import { getWorkflow } from "../lib/storage.js";
import { createCall, generateToken, getLiveKitUrl } from "../lib/livekit.js";

export const callsRouter = Router();

/**
 * POST /api/calls
 * Start a test call: creates a LiveKit room with workflow metadata,
 * returns room name and participant token.
 *
 * Body: { workflow_id: string, initial_parameters?: Record<string, unknown> }
 * Or:   { workflow: object, initial_parameters?: Record<string, unknown> }
 */
callsRouter.post("/", async (req: Request, res: Response) => {
  const { workflow_id, workflow: inlineWorkflow, initial_parameters = {} } = req.body;

  let workflow: Record<string, unknown> | null = null;

  if (inlineWorkflow) {
    // Workflow passed inline (from frontend "Test Call" before saving)
    workflow = inlineWorkflow;
  } else if (workflow_id) {
    // Load from storage
    workflow = await getWorkflow(workflow_id);
    if (!workflow) {
      res.status(404).json({ error: "Workflow not found" });
      return;
    }
  } else {
    res.status(400).json({ error: "Either workflow_id or workflow is required" });
    return;
  }

  try {
    const result = await createCall(workflow!, initial_parameters);
    res.json({
      room_name: result.roomName,
      token: result.token,
      livekit_url: getLiveKitUrl(),
    });
  } catch (err) {
    console.error("Failed to create call:", err);
    res.status(500).json({ error: "Failed to create call" });
  }
});

/**
 * GET /api/calls/:roomName/token
 * Get a LiveKit access token for a participant to join an existing call.
 *
 * Query: ?identity=<participant_identity>
 */
callsRouter.get("/:roomName/token", async (req: Request, res: Response) => {
  const roomName = req.params.roomName as string;
  const identity = (req.query.identity as string) || "user";

  try {
    const token = await generateToken(roomName, identity);
    res.json({
      token,
      livekit_url: getLiveKitUrl(),
    });
  } catch (err) {
    console.error("Failed to generate token:", err);
    res.status(500).json({ error: "Failed to generate token" });
  }
});
