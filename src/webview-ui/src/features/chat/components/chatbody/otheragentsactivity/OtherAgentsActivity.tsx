import React, { memo, useEffect, useMemo, useRef, useState } from "react";
import {
  isAgentInCurrentWorkflow,
  useWorkflowStore,
  type AgentActivity,
} from "../../../stores/workflow.store";
import { AGENT_REGISTRY } from "../../../agents/agent.registry";
import {
  ORCHESTRATOR_AGENT,
  isOrchestratorAgent,
} from "../../../agents/agent.registry";
import { FOCUS_AGENT_PANEL_EVENT } from "../../../constants/agents.constants";

const MAX_VISIBLE = 4;

const STATE_COLOR: Record<string, string> = {
  waiting: "var(--vscode-editorWarning-foreground, #f97316)",
  generating: "var(--vscode-charts-blue, #3b82f6)",
  tool: "var(--vscode-charts-purple, #a855f7)",
  approval: "var(--vscode-editorWarning-foreground, #f97316)",
};

const CSS = `
@keyframes oa-ping { 0% { transform: scale(1); opacity: .55; } 80%, 100% { transform: scale(2.6); opacity: 0; } }
@keyframes oa-in { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
@keyframes oa-sweep { to { background-position: 200% center; } }
.oa-row { animation: oa-in .22s ease-out both; }
.oa-ping { animation: oa-ping 1.6s ease-out infinite; }
.oa-sweep {
  background: linear-gradient(90deg, var(--vscode-descriptionForeground) 0%, var(--vscode-editor-foreground) 50%, var(--vscode-descriptionForeground) 100%);
  background-size: 200% auto;
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  animation: oa-sweep 2s linear infinite;
}
@media (prefers-reduced-motion: reduce) {
  .oa-row, .oa-ping { animation: none; }
  .oa-sweep { animation: none; background: none; -webkit-text-fill-color: currentColor; }
}
`;

const formatElapsed = (secs: number): string =>
  secs < 60
    ? `${secs}s`
    : `${Math.floor(secs / 60)}m ${String(secs % 60).padStart(2, "0")}s`;

interface RowData {
  id: string;
  name: string;
  type: string;
  act: AgentActivity;
}

const ActivityRow = memo(({ row, now }: { row: RowData; now: number }) => {
  const sinceRef = useRef({ state: row.act.state, at: Date.now() });
  if (sinceRef.current.state !== row.act.state) {
    sinceRef.current = { state: row.act.state, at: Date.now() };
  }
  const secs = Math.max(0, Math.floor((now - sinceRef.current.at) / 1000));
  const typeColor =
    (AGENT_REGISTRY as Record<string, { color: string }>)[row.type]?.color ??
    "var(--secondary-text)";
  const stateColor = STATE_COLOR[row.act.state] ?? "var(--secondary-text)";
  const sweeping =
    row.act.state === "waiting" || row.act.state === "generating";
  const focusTab = () => {
    const typeName = `${row.type.charAt(0).toUpperCase()}${row.type.slice(1)}`;
    const title = isOrchestratorAgent(row.id)
      ? row.name
      : `${typeName} - ${row.name}`;
    window.dispatchEvent(
      new CustomEvent(FOCUS_AGENT_PANEL_EVENT, {
        detail: { agentId: row.id, title },
      }),
    );
  };

  return (
    <div
      className="oa-row"
      title={`${row.name} · ${row.act.label}`}
      role="button"
      tabIndex={0}
      onClick={focusTab}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          focusTab();
        }
      }}
      style={{
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        gap: "10px",
        minWidth: 0,
        padding: "6px 10px",
        fontSize: "12px",
        borderRadius: "0 6px 6px 0",
        borderLeft: `2px solid ${typeColor}`,
        background: `color-mix(in srgb, ${typeColor} 7%, transparent)`,
      }}
    >
      <span
        style={{
          position: "relative",
          width: "6px",
          height: "6px",
          flexShrink: 0,
        }}
      >
        <span
          className="oa-ping"
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "50%",
            background: stateColor,
          }}
        />
        <span
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "50%",
            background: stateColor,
          }}
        />
      </span>
      <span
        style={{
          flexShrink: 0,
          maxWidth: "45%",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          fontWeight: 600,
          color: typeColor,
        }}
      >
        {row.name}
      </span>
      <span
        className={sweeping ? "oa-sweep" : undefined}
        style={{
          flex: 1,
          minWidth: 0,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          color: "var(--vscode-descriptionForeground)",
          fontFamily:
            row.act.state === "tool"
              ? "var(--vscode-editor-font-family, monospace)"
              : undefined,
        }}
      >
        {row.act.label}
      </span>
      <span
        style={{
          flexShrink: 0,
          fontSize: "11px",
          fontVariantNumeric: "tabular-nums",
          color: "var(--secondary-text)",
          opacity: 0.8,
        }}
      >
        {formatElapsed(secs)}
      </span>
    </div>
  );
});

interface OtherAgentsActivityProps {
  currentAgentId?: string | null;
}

const OtherAgentsActivity: React.FC<OtherAgentsActivityProps> = ({
  currentAgentId,
}) => {
  const agents = useWorkflowStore((s) => s.agents);
  const openAgentIds = useWorkflowStore((s) => s.openAgentIds);
  const activity = useWorkflowStore((s) => s.activity);
  const orchestratorConversationId = useWorkflowStore(
    (s) => s.orchestratorConversationId,
  );
  const [now, setNow] = useState(() => Date.now());

  const rows = useMemo<RowData[]>(() => {
    if (!currentAgentId) return [];
    const subs = agents.filter(
      (a) =>
        !isOrchestratorAgent(a.id) &&
        openAgentIds.includes(a.id) &&
        isAgentInCurrentWorkflow(a),
    );
    if (subs.length === 0) return [];
    const all = [
      ORCHESTRATOR_AGENT,
      ...subs.map((a) => ({
        id: a.id as string,
        name: a.name,
        type: a.type as string,
      })),
    ];
    return all.flatMap((r) => {
      const act = activity[r.id];
      return r.id !== currentAgentId && act && act.state !== "idle"
        ? [{ ...r, act }]
        : [];
    });
  }, [
    agents,
    openAgentIds,
    activity,
    currentAgentId,
    orchestratorConversationId,
  ]);

  const hasRows = rows.length > 0;
  useEffect(() => {
    if (!hasRows) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [hasRows]);

  if (!hasRows) return null;

  const visible = rows.slice(0, MAX_VISIBLE);
  const hidden = rows.length - visible.length;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "4px",
        padding: "8px 0",
      }}
    >
      <style>{CSS}</style>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "6px",
          padding: "0 2px",
          fontSize: "10px",
          fontWeight: 600,
          textTransform: "uppercase",
          letterSpacing: ".08em",
          color: "var(--secondary-text)",
          opacity: 0.75,
        }}
      >
        <span>Other agents running</span>
        <span style={{ fontVariantNumeric: "tabular-nums" }}>
          {rows.length}
        </span>
      </div>
      {visible.map((r) => (
        <ActivityRow key={r.id} row={r} now={now} />
      ))}
      {hidden > 0 && (
        <span
          style={{
            padding: "0 2px",
            fontSize: "11px",
            color: "var(--secondary-text)",
            opacity: 0.7,
          }}
        >
          +{hidden} more
        </span>
      )}
    </div>
  );
};

export default memo(OtherAgentsActivity);
