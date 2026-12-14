import React from "react";

// STORES
import {
  EMPTY_AGENT_CONFIG,
  useWorkflowStore,
} from "@/features/chat/stores/workflow.store";

// TYPES
import { USER_ID } from "@/features/chat/types/agents.types";

// UTILS
import { getFaviconUrl } from "@/features/chat/utils/chat_header.util";

const AGENT_CARD_CSS = `
.ag-card { display: flex; flex-direction: column; gap: 4px; min-width: 0; padding: 8px 10px; border-radius: var(--border-radius, 6px); border: 1px solid var(--vscode-widget-border, rgba(255,255,255,0.08)); background: var(--input-bg, transparent); }
.ag-card.dim { opacity: .55; }
.ag-top { display: flex; align-items: center; gap: 8px; min-width: 0; }
.ag-dir { flex-shrink: 0; font-size: 12px; color: var(--vscode-descriptionForeground); }
.ag-name { font-size: 12px; font-weight: 600; color: var(--primary-text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.ag-name.strike { text-decoration: line-through; }
.ag-type { flex-shrink: 0; padding: 0 6px; border-radius: 4px; font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: .06em; color: var(--vscode-descriptionForeground); background: color-mix(in srgb, var(--vscode-foreground) 10%, transparent); }
.ag-badge { margin-left: auto; flex-shrink: 0; padding: 0 6px; border-radius: 4px; font-size: 10px; font-weight: 600; }
.ag-badge.danger { color: var(--vscode-errorForeground, #f14c4c); background: color-mix(in srgb, var(--vscode-errorForeground, #f14c4c) 14%, transparent); }
.ag-badge.success { color: var(--vscode-gitDecoration-addedResourceForeground, #3fb950); background: color-mix(in srgb, var(--vscode-gitDecoration-addedResourceForeground, #3fb950) 14%, transparent); }
.ag-badge.muted { color: var(--vscode-descriptionForeground); background: color-mix(in srgb, var(--vscode-foreground) 8%, transparent); }
.ag-meta { display: flex; flex-wrap: wrap; align-items: center; column-gap: 12px; row-gap: 2px; min-width: 0; font-size: 11px; color: var(--vscode-descriptionForeground); }
.ag-meta > span { display: inline-flex; align-items: center; gap: 5px; max-width: 100%; min-width: 0; }
.ag-meta > span > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ag-meta img { width: 12px; height: 12px; border-radius: 2px; flex-shrink: 0; }
.ag-meta .mono { font-family: var(--vscode-editor-font-family, monospace); font-size: 10.5px; }
.ag-body { margin-top: 4px; padding-top: 6px; border-top: 1px solid var(--vscode-widget-border, rgba(255,255,255,0.08)); max-height: 240px; overflow-y: auto; font-size: 12px; line-height: 1.55; color: var(--primary-text); white-space: pre-wrap; word-break: break-word; }
.ag-error { font-size: 12px; color: var(--vscode-errorForeground, #f14c4c); white-space: pre-wrap; word-break: break-word; }
`;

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
      <style>{AGENT_CARD_CSS}</style>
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
                src={getFaviconUrl(providerId)}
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