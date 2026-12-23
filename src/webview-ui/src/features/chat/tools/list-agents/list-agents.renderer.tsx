/**
 * ------------------------------------------------------------------
 * List Agents Renderer
 * ------------------------------------------------------------------
 * Render tool list_agents: hiển thị danh sách agent trong workflow.
 *
 * Main features:
 * - ListAgentsRenderer : Render tool list_agents
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import "./list-agents.css";
import React from "react";

// ── Constants ──
import { getToolLabel } from "@/features/chat/tools/tool-tag.registry";
import { TOOL_IDS } from "../tool-ids";

// ── Types ──
import { BaseRendererProps } from "@/features/chat/types/tool/renderer.types";
import type { AgentType } from "@/features/chat/types/agent/agents.types";
import { AGENT_TYPE_COLORS } from "@/features/chat/constants/agents.constants";

// ── Utils ──
import { getNextUserMessage } from "@/features/chat/utils/renderer.util";
import { getFaviconUrl } from '@/shared/utils/favicon.util';
import { ProviderConnectionTypeStore } from '@/features/chat/stores/provider_connection_type.store';

// ── Stores ──
import {
  isAgentInCurrentWorkflow,
  useWorkflowStore,
} from "@/features/chat/stores/workflow.store";

// ── Components ──
import { ToolRow } from "../shared/tool-row";
import { Reveal } from "../shared/reveal";
import { FOCUS_AGENT_PANEL_EVENT } from '@/features/chat/constants/agents.constants';

// ─── Interfaces ──────────────────────────────────────────────────────────────

interface AgentItem {
  id: string;
  name: string;
  type: string;
  color?: string;
  provider_id?: string | null;
  model_id?: string | null;
  account_id?: string | null;
  account_email?: string | null;
}

// ─── Component ───────────────────────────────────────────────────────────────

const capitalize = (value: string): string =>
  value ? `${value.charAt(0).toUpperCase()}${value.slice(1)}` : value;

const extractJson = (text: string): string | null => {
  const start = text.indexOf("{");
  if (start < 0) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === "{") depth++;
    else if (ch === "}" && --depth === 0) return text.slice(start, i + 1);
  }
  return null;
};

const parseAgents = (output: string): AgentItem[] | null => {
  const json = extractJson(output);
  if (!json) return null;
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed?.agents) ? parsed.agents : null;
  } catch {
    return null;
  }
};

const AgentCard: React.FC<{ agent: AgentItem; removed: boolean }> = ({
  agent,
  removed,
}) => {
  const live = !removed;

  const focusAgent = () => {
    if (!live) return;
    window.dispatchEvent(
      new CustomEvent(FOCUS_AGENT_PANEL_EVENT, {
        detail: {
          agentId: agent.id,
          title: `${capitalize(agent.type)} - ${agent.name}`,
        },
      }),
    );
  };

  return (
    <div
      className={`la-card ${live ? "live" : "gone"}`}
      role={live ? "button" : undefined}
      tabIndex={live ? 0 : undefined}
      title={live ? "Switch to agent tab" : "Agent was removed from workflow"}
      onClick={focusAgent}
      onKeyDown={(e) => {
        if (live && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          focusAgent();
        }
      }}
    >
      <div className="la-body">
        <div className="la-top">
          <span className="la-name">{agent.name}</span>
          <span
            className="la-type"
            style={
              {
                "--la-c":
                  AGENT_TYPE_COLORS[agent.type as AgentType] ??
                  agent.color ??
                  "var(--vscode-descriptionForeground)",
              } as React.CSSProperties
            }
          >
            {agent.type}
          </span>
          {removed && <span className="la-gone-badge">Removed</span>}
        </div>
        <div className="la-meta">
          {agent.provider_id && (
            <span>
              <img
                src={getFaviconUrl(ProviderConnectionTypeStore.getWebsite(agent.provider_id), 64)}
                alt=""
                draggable={false}
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
              />
              <span>{agent.provider_id}</span>
            </span>
          )}
          {agent.model_id && (
            <span className="mono">
              <span>{agent.model_id}</span>
            </span>
          )}
          {!agent.provider_id && !agent.model_id && (
            <span style={{ fontStyle: "italic", opacity: 0.7 }}>
              <span>no model</span>
            </span>
          )}
          {agent.account_email && (
            <span>
              <span>{agent.account_email}</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

/**
 * Renderer cho tool list_agents.
 * Dòng 1: badge + tool label + số agent. Dòng 2: trạng thái. Danh sách agent bên dưới.
 */
export const ListAgentsRenderer: React.FC<BaseRendererProps> = ({
  action,
  actionIndex,
  messageId,
  isActionClicked,
  isLastItemInList,
  toolOutputs,
  allMessages,
}) => {
  const storeAgents = useWorkflowStore((s) => s.agents);

  const actionId = `${messageId}-action-${actionIndex}`;
  const outputEntry = toolOutputs?.[actionId];
  const output = outputEntry?.output || "";
  const validationError = action.params?._validationError;
  const isError =
    !!outputEntry?.isError || !!validationError;
  const nextUserMessage = getNextUserMessage(allMessages || [], messageId);
  const isCompleted =
    !!outputEntry || isActionClicked || isError || !!nextUserMessage;
  const fallbackOutput = React.useMemo(() => {
    if (output || !nextUserMessage) return "";
    const content = nextUserMessage.content || "";
    const idx = content.indexOf("[list_agents] Result:");
    return idx >= 0 ? content.slice(idx) : "";
  }, [output, nextUserMessage]);
  const agents = React.useMemo(
    () => parseAgents(output || fallbackOutput),
    [output, fallbackOutput],
  );

  const isRemoved = (agentId: string): boolean => {
    const live = storeAgents.find((a) => a.id === agentId);
    return !live || !isAgentInCurrentWorkflow(live);
  };

  const tone = isError ? "error" : isCompleted ? "success" : "pending";
  const subText = isError
    ? "List agents failed"
    : isCompleted
      ? undefined
      : "Pending approval";
  const [isCollapsed, setIsCollapsed] = React.useState(true);
  const hasList = isCompleted && !isError && !!agents && agents.length > 0;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "6px",
        paddingBottom: "4px",
        marginBottom: isLastItemInList ? "0" : "2px",
      }}
    >
      <ToolRow
        toolIcon="agents"
        name={getToolLabel(TOOL_IDS.LIST_AGENTS)}
        value={
          isCompleted && agents
            ? `${agents.length} ${agents.length === 1 ? "agent" : "agents"}`
            : undefined
        }
        subText={subText}
        tone={tone}
        onClick={hasList ? () => setIsCollapsed((v) => !v) : undefined}
        trailing={
          hasList ? (
            <span
              className={`codicon codicon-chevron-${isCollapsed ? "right" : "down"}`}
              style={{ fontSize: "10px", opacity: 0.5 }}
            />
          ) : undefined
        }
      >
        {isCompleted && isError && (
          <div
            style={{
              padding: "8px 12px",
              fontSize: "12px",
              color: "var(--vscode-errorForeground)",
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
            }}
          >
            {output || validationError || "List agents failed"}
          </div>
        )}

        {hasList && (
          <Reveal open={!isCollapsed}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "6px",
              maxHeight: "280px",
              overflowY: "auto",
            }}
          >
            {(agents ?? []).map((agent) => (
              <AgentCard
                key={agent.id}
                agent={agent}
                removed={isRemoved(agent.id)}
              />
            ))}
          </div>
          </Reveal>
        )}
      </ToolRow>
    </div>
  );
};