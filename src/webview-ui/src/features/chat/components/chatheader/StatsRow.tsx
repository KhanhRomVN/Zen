import React from "react";
import { create } from "zustand";
import { formatCompactCount } from "@/shared/utils/tokenizer.util";
import { Trash2, X } from "lucide-react";
import DeleteAgentConfirmDrawer from "../DeleteAgentConfirmDrawer";
import {
  isAgentInCurrentWorkflow,
  useWorkflowStore,
} from "../../stores/workflow.store";
import { AGENT_REGISTRY } from "../../agents/agent.registry";
import { ORCHESTRATOR_AGENT, isOrchestratorAgent } from "../../agents/agent.registry";
import { FOCUS_AGENT_PANEL_EVENT } from "../../constants/agents.constants";
import { CLOSE_AGENT_PANEL_EVENT } from "../../constants/agents.constants";
import { getFaviconUrl } from "@/shared/utils/favicon.util";
import { ProviderConnectionTypeStore } from "../../stores/provider_connection_type.store";
import {
  UsageCircle,
  StatsBadgeProps,
  StatsBadge,
  BadgeIcon,
} from "./StatsBadge";

// ── Stats Row (stats | Sub-agent badge + list) ──
const SUB_AGENT_ROW_HEIGHT = 40;
const SUB_AGENT_MAX_VISIBLE = 5;
const SECTION_BORDER_TOP =
  "1px dashed color-mix(in srgb, var(--vscode-icon-foreground, var(--secondary-text)) 40%, transparent)";
const FOCUS_OUTLINE =
  "1px dashed var(--vscode-button-background, var(--vscode-textLink-foreground))";

// mỗi agent panel có StatsRow riêng nên trạng thái mở phải dùng chung
const useAgentListOpen = create(() => ({ open: false }));
const setOpen = (open: boolean) => useAgentListOpen.setState({ open });

export const StatsRow: React.FC<StatsBadgeProps> = (props) => {
  const { currentTotalTokenConv = 0, maxTotalTokenConv = 0 } = props;
  const agents = useWorkflowStore((s) => s.agents);
  const openAgentIds = useWorkflowStore((s) => s.openAgentIds);
  const configs = useWorkflowStore((s) => s.configs);
  const agentStats = useWorkflowStore((s) => s.stats);
  const orchestratorConversationId = useWorkflowStore(
    (s) => s.orchestratorConversationId,
  );
  const subAgents = React.useMemo(
    () =>
      agents.filter(
        (a) =>
          !isOrchestratorAgent(a.id) &&
          openAgentIds.includes(a.id) &&
          isAgentInCurrentWorkflow(a),
      ),
    [agents, openAgentIds, orchestratorConversationId],
  );
  // ASSUMED: danh sách agent giữ nguyên khi chuyển, chỉ đóng khi bấm lại nút agents
  const open = useAgentListOpen((s) => s.open);
  const [badgeFocused, setBadgeFocused] = React.useState(false);
  const [badgeHov, setBadgeHov] = React.useState(false);
  const [activeId, setActiveId] = React.useState<string>(ORCHESTRATOR_AGENT.id);

  const rows = React.useMemo(() => {
    const getIcon = (id: string): string => {
      const model = configs[id]?.model;
      return getFaviconUrl(
        ProviderConnectionTypeStore.getWebsite(
          model?.providerId ?? model?.provider_id ?? "",
        ),
        64,
      );
    };
    const getUsage = (id: string): number | null => {
      const usage = configs[id]?.account?.usage;
      return usage != null && !Number.isNaN(Number(usage))
        ? Number(usage)
        : null;
    };
    const getDetail = (id: string): string => {
      const model = configs[id]?.model;
      const account = configs[id]?.account;
      return [
        model?.providerId ?? model?.provider_id,
        model?.modelId ?? model?.id,
        account?.email,
      ]
        .filter(Boolean)
        .join(" · ");
    };
    return [
      {
        id: ORCHESTRATOR_AGENT.id as string,
        label: ORCHESTRATOR_AGENT.id,
        name: ORCHESTRATOR_AGENT.name,
        title: ORCHESTRATOR_AGENT.name,
        color: ORCHESTRATOR_AGENT.color,
        closable: false,
        detail: getDetail(ORCHESTRATOR_AGENT.id as string),
        icon: getIcon(ORCHESTRATOR_AGENT.id as string),
        usage: getUsage(ORCHESTRATOR_AGENT.id as string),
        stats: agentStats[ORCHESTRATOR_AGENT.id as string],
      },
      ...subAgents.map((a) => {
        const label = a.type;
        const typeName = `${a.type.charAt(0).toUpperCase()}${a.type.slice(1)}`;
        return {
          id: a.id as string,
          label,
          name: a.name,
          title: `${typeName} - ${a.name}`,
          color: AGENT_REGISTRY[a.type]?.color,
          closable: true,
          detail: getDetail(a.id as string),
          icon: getIcon(a.id as string),
          usage: getUsage(a.id as string),
          stats: agentStats[a.id as string],
        };
      }),
    ];
  }, [subAgents, configs, agentStats]);

  React.useEffect(() => {
    const onFocus = (e: Event) => {
      const { agentId } = (e as CustomEvent).detail ?? {};
      if (agentId) setActiveId(agentId);
    };
    const onClose = (e: Event) => {
      const { agentId } = (e as CustomEvent).detail ?? {};
      setActiveId((cur) => (cur === agentId ? ORCHESTRATOR_AGENT.id : cur));
    };
    window.addEventListener(FOCUS_AGENT_PANEL_EVENT, onFocus);
    window.addEventListener(CLOSE_AGENT_PANEL_EVENT, onClose);
    return () => {
      window.removeEventListener(FOCUS_AGENT_PANEL_EVENT, onFocus);
      window.removeEventListener(CLOSE_AGENT_PANEL_EVENT, onClose);
    };
  }, []);

  const selectRow = (row: (typeof rows)[number]) => {
    window.dispatchEvent(
      new CustomEvent(FOCUS_AGENT_PANEL_EVENT, {
        detail: { agentId: row.id, title: row.title },
      }),
    );
  };

  const [pendingCloseId, setPendingCloseId] = React.useState<string | null>(
    null,
  );
  const pendingCloseRow = rows.find((r) => r.id === pendingCloseId);

  const closeRow = (id: string) => {
    window.dispatchEvent(
      new CustomEvent(CLOSE_AGENT_PANEL_EVENT, { detail: { agentId: id } }),
    );
    useWorkflowStore.getState().removeAgent(id);
  };

  return (
    <>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "6px",
          minWidth: 0,
        }}
      >
        <StatsBadge {...props} />
        {/* ASSUMED: max = peak cao nhất đã lưu theo provider + model (GET/POST /v1/tokens/conversation-peak) */}
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            height: "20px",
            fontSize: "12px",
            color: "var(--secondary-text)",
            whiteSpace: "nowrap",
            flexShrink: 0,
          }}
        >
          <UsageCircle
            pct={
              maxTotalTokenConv > 0
                ? (currentTotalTokenConv / maxTotalTokenConv) * 100
                : 0
            }
            color="var(--vscode-charts-blue, #3b82f6)"
          />
          <span>
            <span style={{ color: "var(--primary-text)" }}>
              {formatCompactCount(currentTotalTokenConv, { kSuffix: "k" })}
            </span>{" "}
            / {formatCompactCount(maxTotalTokenConv, { kSuffix: "k" })}
          </span>
        </span>
        {subAgents.length > 0 && (
          <>
            <div style={{ flex: 1 }} />
            <button
              onClick={() => setOpen(!open)}
              onFocus={() => setBadgeFocused(true)}
              onBlur={() => setBadgeFocused(false)}
              onMouseEnter={() => setBadgeHov(true)}
              onMouseLeave={() => setBadgeHov(false)}
              title="Danh sách sub-agent"
              style={{
                outline: "none",
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                height: "24px",
                padding: "3px 5px 3px 7px",
                boxSizing: "border-box",
                borderRadius: "4px",
                cursor: "pointer",
                fontSize: "12px",
                whiteSpace: "nowrap",
                flexShrink: 0,
                transition:
                  "background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease",
                color:
                  open || badgeHov
                    ? "var(--vscode-button-background, var(--vscode-textLink-foreground))"
                    : "var(--secondary-text)",
                backgroundColor: open
                  ? "color-mix(in srgb, var(--vscode-button-background, var(--vscode-textLink-foreground)) 16%, transparent)"
                  : badgeHov
                    ? "color-mix(in srgb, var(--vscode-button-background, var(--vscode-textLink-foreground)) 10%, transparent)"
                    : "color-mix(in srgb, var(--vscode-icon-foreground, var(--secondary-text)) 8%, transparent)",
                border:
                  open || badgeFocused
                    ? FOCUS_OUTLINE
                    : badgeHov
                      ? "1px dashed color-mix(in srgb, var(--vscode-button-background, var(--vscode-textLink-foreground)) 55%, transparent)"
                      : "1px dashed color-mix(in srgb, var(--vscode-icon-foreground, var(--secondary-text)) 35%, transparent)",
              }}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="9" y="2" width="6" height="6" rx="1" />
                <rect x="2" y="16" width="6" height="6" rx="1" />
                <rect x="16" y="16" width="6" height="6" rx="1" />
                <path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3" />
                <path d="M12 12V8" />
              </svg>
              <span>agents</span>
              <span
                style={{
                  minWidth: "16px",
                  height: "14px",
                  padding: "0 4px",
                  boxSizing: "border-box",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: "3px",
                  fontSize: "10px",
                  fontWeight: 700,
                  color:
                    "var(--vscode-button-background, var(--vscode-textLink-foreground))",
                  backgroundColor:
                    "color-mix(in srgb, var(--vscode-button-background, var(--vscode-textLink-foreground)) 18%, transparent)",
                }}
              >
                {subAgents.length}
              </span>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="10"
                height="10"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{
                  transform: open ? "rotate(180deg)" : "rotate(0deg)",
                  transition: "transform 0.2s ease",
                }}
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
          </>
        )}
      </div>

      {open && subAgents.length > 0 && (
        <div
          style={{
            borderTop: SECTION_BORDER_TOP,
            margin: "0 -16px -11px",
            borderRadius: 0,
            maxHeight: `${SUB_AGENT_MAX_VISIBLE * SUB_AGENT_ROW_HEIGHT}px`,
            overflowY: "auto",
          }}
        >
          {rows.map((row) => {
            const active = row.id === activeId;
            return (
              <div
                key={row.id}
                role="button"
                tabIndex={0}
                title={row.title}
                onClick={() => selectRow(row)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    selectRow(row);
                  }
                }}
                style={{
                  height: `${SUB_AGENT_ROW_HEIGHT}px`,
                  boxSizing: "border-box",
                  padding: "0 16px",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  cursor: "pointer",
                  fontSize: "12px",
                  whiteSpace: "nowrap",
                  color: active
                    ? "var(--primary-text)"
                    : "var(--secondary-text)",
                  backgroundColor: active
                    ? "var(--vscode-menu-selectionBackground, rgba(255,255,255,0.06))"
                    : "transparent",
                }}
              >
                <BadgeIcon src={row.icon} />
                <div
                  style={{
                    flex: 1,
                    minWidth: 0,
                    display: "flex",
                    flexDirection: "column",
                    gap: "2px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      minWidth: 0,
                    }}
                  >
                    <span
                      style={{
                        minWidth: 0,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        fontWeight: 600,
                        color: "var(--primary-text)",
                      }}
                    >
                      {row.name}
                    </span>
                    <span
                      style={{
                        flexShrink: 0,
                        padding: "1px 6px",
                        borderRadius: "4px",
                        fontSize: "10px",
                        fontWeight: 600,
                        textTransform: "uppercase",
                        letterSpacing: ".06em",
                        color: row.color,
                        background: `color-mix(in srgb, ${row.color} 16%, transparent)`,
                      }}
                    >
                      {row.label}
                    </span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      minWidth: 0,
                      fontSize: "11px",
                      opacity: 0.7,
                    }}
                  >
                    <span
                      style={{
                        flex: 1,
                        minWidth: 0,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {row.detail || "no model"}
                    </span>
                    <span style={{ flexShrink: 0 }}>
                      {[
                        row.stats
                          ? `${row.stats.tokens.toLocaleString()} tok`
                          : null,
                        row.stats ? `${row.stats.messages} msg` : null,
                        row.usage != null ? `${Math.round(row.usage)}%` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </div>
                </div>
                {row.closable && (
                  <button
                    type="button"
                    title="Đóng agent"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPendingCloseId(row.id);
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor =
                        "color-mix(in srgb, var(--vscode-button-background) 28%, transparent)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor =
                        "color-mix(in srgb, var(--vscode-button-background) 14%, transparent)";
                    }}
                    style={{
                      flexShrink: 0,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: "20px",
                      height: "20px",
                      padding: 0,
                      border: "none",
                      borderRadius: "4px",
                      cursor: "pointer",
                      color: "var(--vscode-button-background)",
                      backgroundColor:
                        "color-mix(in srgb, var(--vscode-button-background) 14%, transparent)",
                    }}
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
      <DeleteAgentConfirmDrawer
        open={!!pendingCloseRow}
        icon={<Trash2 size={18} />}
        title={`Delete agent ${pendingCloseRow?.name ?? ""}?`}
        description="The agent will be closed and removed from the current workflow."
        confirmLabel="Delete"
        tone="danger"
        onCancel={() => setPendingCloseId(null)}
        onConfirm={() => {
          if (pendingCloseId) closeRow(pendingCloseId);
          setPendingCloseId(null);
        }}
      />
    </>
  );
};
