/**
 * LiveKit server SDK wrapper.
 * Handles room creation, agent dispatch, and token generation.
 */

import {
  RoomServiceClient,
  AgentDispatchClient,
  AccessToken,
} from "livekit-server-sdk";

const LIVEKIT_URL = process.env.LIVEKIT_URL || "ws://localhost:7880";
const LIVEKIT_API_KEY = process.env.LIVEKIT_API_KEY || "";
const LIVEKIT_API_SECRET = process.env.LIVEKIT_API_SECRET || "";

// Derive HTTP URL from WebSocket URL
const LIVEKIT_HTTP_URL = LIVEKIT_URL.replace("wss://", "https://").replace("ws://", "http://");

const roomService = new RoomServiceClient(LIVEKIT_HTTP_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET);
const agentDispatch = new AgentDispatchClient(LIVEKIT_HTTP_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET);

export interface CreateCallResult {
  roomName: string;
  token: string;
}

/**
 * Create a LiveKit room, dispatch the workflow agent, and generate
 * a participant token.
 */
export async function createCall(
  workflow: Record<string, unknown>,
  initialParameters: Record<string, unknown> = {}
): Promise<CreateCallResult> {
  const roomName = `call_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  // Job metadata: the workflow JSON + initial parameters for the agent to read
  const jobMetadata = JSON.stringify({
    workflow,
    initial_parameters: initialParameters,
  });

  // Create the room first
  await roomService.createRoom({
    name: roomName,
    emptyTimeout: 300, // 5 min timeout
  });

  // Dispatch the agent via API (token-based dispatch has serialization issues)
  await agentDispatch.createDispatch(roomName, "workflow-agent", {
    metadata: jobMetadata,
  });

  // Generate a plain participant token
  const token = await generateToken(roomName, "user");

  return { roomName, token };
}

/**
 * Generate a plain LiveKit access token for a participant.
 */
export async function generateToken(
  roomName: string,
  participantIdentity: string
): Promise<string> {
  const at = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
    identity: participantIdentity,
  });

  at.addGrant({
    roomJoin: true,
    room: roomName,
    canPublish: true,
    canSubscribe: true,
  });

  return await at.toJwt();
}

export function getLiveKitUrl(): string {
  return LIVEKIT_URL;
}
