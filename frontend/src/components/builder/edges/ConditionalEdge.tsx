import { useState } from "react";
import {
  BaseEdge,
  EdgeLabelRenderer,
  type EdgeProps,
  getBezierPath,
} from "@xyflow/react";
import type { EdgeData } from "../../../lib/schema";
import { useWorkflow } from "../../../hooks/useWorkflow";

function getEdgeLabel(edgeData: EdgeData | undefined): string {
  if (!edgeData) return "";
  if (edgeData.condition_type === "ai") {
    return edgeData.ai_condition || "";
  }
  if (edgeData.condition_type === "rule" && edgeData.rule_variable) {
    const varName = edgeData.rule_variable.replace("parameters.", "").replace("variables.", "");
    const opMap: Record<string, string> = {
      equals: "=",
      not_equals: "\u2260",
      contains: "\u2283",
      gt: ">",
      lt: "<",
      exists: "exists",
      not_exists: "!exists",
    };
    const op = opMap[edgeData.rule_operator || "equals"] || edgeData.rule_operator || "=";
    return `${varName} ${op} ${edgeData.rule_value ?? ""}`;
  }
  return "";
}

export default function ConditionalEdge(props: EdgeProps) {
  const {
    id,
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    data,
    selected,
  } = props;

  const edgeData = data as EdgeData | undefined;
  const activeEdgeId = useWorkflow((s) => s.activeEdgeId);
  const setSelectedEdgeId = useWorkflow((s) => s.setSelectedEdgeId);
  const isActive = id === activeEdgeId;
  const [hovered, setHovered] = useState(false);

  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
  });

  const isAI = edgeData?.condition_type === "ai";
  const isRule = edgeData?.condition_type === "rule";
  const isAlways = edgeData?.condition_type === "always";
  const label = getEdgeLabel(edgeData);
  const isEmpty = !label && !isAlways;
  const isTruncated = label.length > 20;
  const emphasized = hovered || selected;

  // Edge stroke colors
  const strokeColor = isActive
    ? "#34d399"
    : isAI
      ? emphasized ? "#4ade80" : "#22543d"
      : isRule
        ? emphasized ? "#fbbf24" : "#78350f"
        : selected ? "#94a3b8" : "#334155";
  const strokeWidth = isActive ? 2.5 : emphasized ? 2 : 1.5;

  // Label colors — AI = green theme, Rule = amber theme
  const getLabelStyles = () => {
    if (isActive) {
      return {
        bg: "rgba(6, 78, 59, 0.9)",
        color: "#6ee7b7",
        border: "rgba(52, 211, 153, 0.4)",
        shadow: "0 0 10px 2px rgba(52, 211, 153, 0.15)",
      };
    }
    if (isRule) {
      return emphasized
        ? { bg: "rgba(120, 53, 15, 0.85)", color: "#fbbf24", border: "rgba(251, 191, 36, 0.35)", shadow: "0 0 10px 2px rgba(251, 191, 36, 0.12)" }
        : { bg: "rgba(120, 53, 15, 0.2)", color: "rgba(251, 191, 36, 0.6)", border: "rgba(120, 53, 15, 0.3)", shadow: "none" };
    }
    // AI edges — green theme
    return emphasized
      ? { bg: "rgba(6, 78, 59, 0.85)", color: "#86efac", border: "rgba(74, 222, 128, 0.3)", shadow: "0 0 10px 2px rgba(74, 222, 128, 0.12)" }
      : { bg: "rgba(6, 78, 59, 0.2)", color: "rgba(74, 222, 128, 0.45)", border: "rgba(22, 101, 52, 0.35)", shadow: "none" };
  };

  const ls = getLabelStyles();

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke: strokeColor,
          strokeWidth,
          strokeDasharray: isAI ? "5 3" : undefined,
          transition: "stroke 0.3s ease, stroke-width 0.3s ease",
        }}
      />
      {label && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: "all",
            }}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
          >
            <div
              className={`text-[9px] px-1.5 py-0.5 rounded border ${
                hovered && isTruncated
                  ? "max-w-[260px] whitespace-pre-wrap"
                  : "max-w-[140px] truncate"
              }`}
              style={{
                backgroundColor: ls.bg,
                color: ls.color,
                borderColor: ls.border,
                boxShadow: ls.shadow,
                transition: "all 0.3s ease-out",
              }}
            >
              {label}
            </div>
          </div>
        </EdgeLabelRenderer>
      )}
      {isEmpty && !isActive && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: "all",
            }}
            className="w-5 h-5 rounded-full bg-slate-700 border border-slate-600 flex items-center justify-center text-slate-400 text-xs cursor-pointer hover:bg-slate-600 hover:text-slate-200 transition-colors"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedEdgeId(id);
            }}
          >
            +
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}
