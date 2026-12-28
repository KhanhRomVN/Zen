import React from "react";
import {
  Dropdown,
  DropdownTrigger,
  DropdownContent,
  DropdownItem,
} from "@/shared/components/ui/Dropdown";
import {
  WORKFLOW_MODES,
  type WorkflowModeId,
} from "@/features/chat/agents/agent.registry";

interface WorkflowModeDropdownProps {
  currentMode: WorkflowModeId;
  onSelect: (mode: WorkflowModeId) => void;
}

const WorkflowModeDropdown: React.FC<WorkflowModeDropdownProps> = ({
  currentMode,
  onSelect,
}) => {
  const current =
    WORKFLOW_MODES.find((mode) => mode.id === currentMode) ?? WORKFLOW_MODES[0];

  return (
    <Dropdown side="top" align="start" sideOffset={6}>
      <DropdownTrigger asChild>
        <button
          type="button"
          className="zen-wf"
          title={`Workflow: ${current.name} (${current.agents.length} agent)`}
          style={
            {
              "--wf": current.color,
              display: "flex",
              alignItems: "center",
              gap: "6px",
              height: "22px",
              padding: "0 9px 0 0",
              overflow: "hidden",
              borderRadius: "5px",
              border: "none",
              outline: "none",
              color: "var(--secondary-text)",
              fontSize: "11px",
              fontWeight: 600,
              cursor: "pointer",
            } as React.CSSProperties
          }
        >
          <style>{`
            .zen-wf { background: rgba(128,128,128,0.12); }
            .zen-wf:hover, .zen-wf:focus-visible { background: rgba(128,128,128,0.2); }
          `}</style>
          <span
            style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "24px", height: "100%", borderRadius: "5px 0 0 5px", background: "color-mix(in srgb, var(--wf) 22%, transparent)" }}
          >
            <current.icon size={11} color={current.color} />
          </span>
          {current.name}
        </button>
      </DropdownTrigger>
      <DropdownContent size="lg">
        <div style={{ width: "250px", maxWidth: "calc(100vw - 24px)", boxSizing: "border-box", padding: "4px" }}>
          {WORKFLOW_MODES.map((mode) => {
            const active = mode.id === current.id;
            return (
              <DropdownItem key={mode.id} onClick={() => onSelect(mode.id)} noPadding>
                <div
                  title={mode.shortDesc}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "9px",
                    width: 0,
                    minWidth: "100%",
                    height: "42px",
                    boxSizing: "border-box",
                    padding: "0 8px 0 6px",
                    borderRadius: "6px",
                    background: active ? `color-mix(in srgb, ${mode.color} 14%, transparent)` : "transparent",
                  }}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "28px", height: "28px", flexShrink: 0, borderRadius: "6px", background: `color-mix(in srgb, ${mode.color} 18%, transparent)`, color: mode.color }}>
                    <mode.icon size={14} />
                  </span>
                  <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "1px" }}>
                    <span style={{ fontSize: "11.5px", fontWeight: 700, color: active ? mode.color : "var(--primary-text)" }}>
                      {mode.name}
                    </span>
                    <span style={{ fontSize: "10px", color: "var(--secondary-text)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {mode.shortDesc}
                    </span>
                  </span>
                </div>
              </DropdownItem>
            );
          })}
        </div>
      </DropdownContent>
    </Dropdown>
  );
};

export default WorkflowModeDropdown;