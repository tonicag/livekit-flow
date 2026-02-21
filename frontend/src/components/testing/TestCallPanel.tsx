import { useState, useCallback, useRef, useEffect } from "react";
import {
  LiveKitRoom,
  useVoiceAssistant,
  BarVisualizer,
  RoomAudioRenderer,
  DisconnectButton,
  useTranscriptions,
  useLocalParticipant,
  useRoomContext,
} from "@livekit/components-react";
import { RoomEvent } from "livekit-client";
import "@livekit/components-styles";

import * as api from "../../lib/api";
import type { WorkflowGraph } from "../../lib/schema";
import { useWorkflow } from "../../hooks/useWorkflow";
import { Button } from "@/components/ui/button";

interface TestCallPanelProps {
  getWorkflow: () => WorkflowGraph;
}

export default function TestCallPanel({ getWorkflow }: TestCallPanelProps) {
  const [token, setToken] = useState<string | null>(null);
  const [livekitUrl, setLivekitUrl] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const setTestCallActive = useWorkflow((s) => s.setTestCallActive);
  const setActiveNodeId = useWorkflow((s) => s.setActiveNodeId);
  const setActiveEdgeId = useWorkflow((s) => s.setActiveEdgeId);

  const startCall = useCallback(async () => {
    setConnecting(true);
    setError(null);
    try {
      const workflow = getWorkflow();
      const result = await api.startCall({
        workflow: workflow as unknown as Record<string, unknown>,
      });
      setToken(result.token);
      setLivekitUrl(result.livekit_url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start call");
    } finally {
      setConnecting(false);
    }
  }, [getWorkflow]);

  const handleDisconnect = useCallback(() => {
    setToken(null);
    setLivekitUrl("");
    setActiveNodeId(null);
    setActiveEdgeId(null);
    setTestCallActive(false);
  }, [setActiveNodeId, setActiveEdgeId, setTestCallActive]);

  return (
    <div className="flex flex-col h-full">
      {!token ? (
        <div className="text-center py-8">
          <p className="text-slate-400 text-sm mb-4">
            Start a test call to speak with your workflow agent
          </p>
          {error && (
            <p className="text-red-400 text-sm mb-4">{error}</p>
          )}
          <Button
            onClick={startCall}
            disabled={connecting}
            className="bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-600 text-white px-6 py-2.5 rounded-lg font-medium text-sm"
          >
            {connecting ? "Connecting..." : "Start Call"}
          </Button>
        </div>
      ) : (
        <LiveKitRoom
          serverUrl={livekitUrl}
          token={token}
          connect={true}
          audio={true}
          onDisconnected={handleDisconnect}
          className="flex flex-col gap-3 flex-1 min-h-0"
        >
          <RoomAudioRenderer />
          <ActiveCall />
          <div className="flex justify-center pb-1">
            <DisconnectButton className="bg-red-600 hover:bg-red-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
              End Call
            </DisconnectButton>
          </div>
        </LiveKitRoom>
      )}
    </div>
  );
}

function ActiveCall() {
  const { state, audioTrack } = useVoiceAssistant();
  const transcriptions = useTranscriptions();
  const { localParticipant } = useLocalParticipant();
  const scrollRef = useRef<HTMLDivElement>(null);

  const room = useRoomContext();
  const setActiveNodeId = useWorkflow((s) => s.setActiveNodeId);
  const setActiveEdgeId = useWorkflow((s) => s.setActiveEdgeId);

  // Listen for participant attribute changes to track current workflow node
  const prevNodeRef = useRef<string | null>(null);
  useEffect(() => {
    const handleAttributes = (
      _changed: Record<string, string>,
      participant: any
    ) => {
      const nodeId = participant?.attributes?.["workflow.node"];
      if (!nodeId) return;

      const edgesSnapshot = useWorkflow.getState().edges;
      setActiveNodeId(nodeId);

      if (prevNodeRef.current && prevNodeRef.current !== nodeId) {
        const edge = edgesSnapshot.find(
          (e) => e.source === prevNodeRef.current && e.target === nodeId
        );
        if (edge) setActiveEdgeId(edge.id);
      }
      prevNodeRef.current = nodeId;
    };

    room.on(RoomEvent.ParticipantAttributesChanged, handleAttributes);

    // Check if the agent already has the attribute set (catch initial value)
    for (const p of room.remoteParticipants.values()) {
      const nodeId = p.attributes?.["workflow.node"];
      if (nodeId && nodeId !== prevNodeRef.current) {
        handleAttributes({}, p);
      }
    }

    return () => {
      room.off(RoomEvent.ParticipantAttributesChanged, handleAttributes);
    };
  }, [room, setActiveNodeId, setActiveEdgeId]);

  // Auto-scroll to bottom when new transcriptions arrive
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [transcriptions]);

  return (
    <div className="flex flex-col gap-3 flex-1 min-h-0">
      {/* Agent state + visualizer */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 shrink-0">
          <div
            className={`w-2 h-2 rounded-full ${
              state === "listening"
                ? "bg-green-400 animate-pulse"
                : state === "thinking"
                ? "bg-yellow-400 animate-pulse"
                : state === "speaking"
                ? "bg-blue-400 animate-pulse"
                : "bg-slate-500"
            }`}
          />
          <span className="text-xs text-slate-400 capitalize">{state}</span>
        </div>
        <div className="flex-1 h-12 bg-slate-900 rounded-lg overflow-hidden">
          {audioTrack && (
            <BarVisualizer
              state={state}
              trackRef={audioTrack}
              barCount={20}
              className="h-full"
            />
          )}
        </div>
      </div>

      {/* Transcript */}
      <div
        ref={scrollRef}
        className="flex-1 min-h-0 overflow-y-auto bg-slate-900/50 border border-slate-700/50 rounded-lg p-3 space-y-2"
      >
        {transcriptions.length === 0 && (
          <p className="text-xs text-slate-600 italic text-center pt-4">
            Conversation will appear here...
          </p>
        )}
        {transcriptions.map((t) => {
          const isUser =
            t.participantInfo.identity === localParticipant.identity;
          return (
            <div
              key={t.streamInfo.id}
              className={`flex ${isUser ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-lg px-3 py-1.5 text-xs leading-relaxed ${
                  isUser
                    ? "bg-indigo-600/30 text-indigo-200 border border-indigo-500/20"
                    : "bg-slate-800 text-slate-300 border border-slate-700/50"
                }`}
              >
                <span className="block text-[9px] font-medium mb-0.5 opacity-60">
                  {isUser ? "You" : "Agent"}
                </span>
                {t.text}
              </div>
            </div>
          );
        })}
        {state === "thinking" && (
          <div className="flex justify-start">
            <div className="bg-slate-800 border border-slate-700/50 rounded-lg px-3 py-1.5">
              <span className="text-[9px] font-medium text-slate-500 block mb-0.5">Agent</span>
              <span className="text-xs text-slate-500 animate-pulse">Thinking...</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
