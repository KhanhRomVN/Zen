/**
 * ------------------------------------------------------------------
 * Agent Card
 * ------------------------------------------------------------------
 * Thẻ hiển thị thông tin agent và hook lấy cấu hình model/account của agent, dùng chung cho các renderer agent.
 *
 * Main features:
 * - humanizeAgentId()    : Đổi agent id thành tên dễ đọc
 * - useAgentConfigInfo() : Lấy thông tin provider/model/account của agent
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import "./agent-card.css";
import React from "react";

// ── Stores ──
import {
  EMPTY_AGENT_CONFIG,
  useWorkflowStore,
} from "@/features/chat/stores/workflow.store";

// ── Types ──
import { USER_ID } from "@/features/chat/types/agent/agents.types";

// ── Utils ──
import { getFaviconUrl } from '@/shared/utils/favicon.util';
import { ProviderConnectionTypeStore } from '@/features/chat/stores/provider_connection_type.store';

export const humanizeAgentId = (id: string): string =>
  id
    .split("_")
    .filter(Boolean)
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(" ");

export interface AgentCardProps {
  name: string;
  type?: string;
  direction?: "to" | "from";
  badge?: { label: string; tone: "danger" | "success" | "muted" };
  providerId?: string | null;
  modelId?: string | null;
  email?: string | null;
  showNoModel?: boolean;
  onNoModelClick?: () => void;
  body?: string;
  error?: string;
  dim?: boolean;
  strike?: boolean;
}

/** Card dùng chung cho các tool/tin nhắn của multi-agent. */
export const AgentCard: React.FC<AgentCardProps> = ({
  name,
  type,
  direction,
  badge,
  providerId,
  modelId,
  email,
  showNoModel,
  onNoModelClick,
  body,
  error,
  dim,
  strike,
}) => {
  const hasMeta =
    !!providerId || !!modelId || !!email || (!!showNoModel && !providerId && !modelId);

  return (
    <div className={`ag-card${dim ? " dim" : ""}`}>
      <div className="ag-top">
        {direction && (
          <span className="ag-dir">{direction === "to" ? "→" : "←"}</span>
        )}
        <span className={`ag-name${strike ? " strike" : ""}`}>{name}</span>
        {type && <span className="ag-type">{type}</span>}
        {badge && <span className={`ag-badge ${badge.tone}`}>{badge.label}</span>}
      </div>

      {hasMeta && (
        <div className="ag-meta">
          {providerId && (
            <span>
              <img
                src={getFaviconUrl(ProviderConnectionTypeStore.getWebsite(providerId), 64)}
                alt=""
                draggable={false}
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
              />
              <span>{providerId}</span>
            </span>
          )}
          {modelId && (
            <span className="mono">
              <span>{modelId}</span>
            </span>
          )}
          {!providerId && !modelId && showNoModel && (
            <span
              style={{
                fontStyle: "italic",
                opacity: onNoModelClick ? 1 : 0.7,
                cursor: onNoModelClick ? "pointer" : undefined,
                textDecoration: onNoModelClick ? "underline" : undefined,
              }}
              onClick={onNoModelClick}
            >
              <span>{onNoModelClick ? "no model — pick one" : "no model"}</span>
            </span>
          )}
          {email && (
            <span>
              <span>{email}</span>
            </span>
          )}
        </div>
      )}

      {error && <div className="ag-error">{error}</div>}
      {body && <div className="ag-body">{body}</div>}
    </div>
  );
};

/** Lấy provider/model/email đã cấu hình của một agent từ workflow store. */
export const useAgentConfigInfo = (agentId: string) => {
  const config = useWorkflowStore((s) => s.configs[agentId] ?? EMPTY_AGENT_CONFIG);
  return {
    providerId: (config.model?.providerId ?? config.model?.provider_id ?? null) as
      | string
      | null,
    modelId: (config.model?.modelId ?? config.model?.id ?? null) as string | null,
    email: (config.account?.email ?? null) as string | null,
  };
};

/** Tin nhắn nhận được từ agent khác (hoặc user) trong workflow. */
export const AgentMessageReceived: React.FC<{
  from: string;
  body: string;
  dim?: boolean;
}> = ({ from, body, dim }) => {
  const sender = useWorkflowStore((s) => s.agents.find((a) => a.id === from));
  const info = useAgentConfigInfo(from);
  const isUser = from === USER_ID;

  return (
    <div style={{ marginBottom: "var(--spacing-md)" }}>
      <AgentCard
        direction="from"
        name={isUser ? "You" : (sender?.name ?? humanizeAgentId(from))}
        type={sender?.type}
        providerId={info.providerId}
        modelId={info.modelId}
        email={info.email}
        body={body}
        dim={dim}
      />
    </div>
  );
};