import * as React from "react";
import { SimpleTooltip, TooltipRow, TooltipCard } from "@/shared/components/ui/Tooltip";
import type { ToggleButtonProps } from "../types/composer.types";

// ASSUMED: state bật/tắt vẫn do Composer truyền vào qua isOn/onClick
const ACCENT_COLOR = "#0ea5e9";

const GlobeIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="lucide lucide-globe-icon lucide-globe"
  >
    <circle cx="12" cy="12" r="10" />
    <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
    <path d="M2 12h20" />
  </svg>
);

export const SearchButton: React.FC<ToggleButtonProps> = ({ isOn, onClick }) => {
  const [isHovered, setIsHovered] = React.useState(false);

  return (
    <SimpleTooltip
      content={
        <TooltipCard>
          <TooltipRow
            label="Search"
            value={isOn ? "ON" : "OFF"}
            color={ACCENT_COLOR}
            active={isOn}
          />
        </TooltipCard>
      }
    >
      <button
        onClick={onClick}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          height: "24px",
          width: "24px",
          boxSizing: "border-box",
          borderRadius: "5px",
          cursor: "pointer",
          transition: "all 0.15s ease-in-out",
          border: "1px solid transparent",
          background: isOn
            ? isHovered
              ? `color-mix(in srgb, ${ACCENT_COLOR} 22%, transparent)`
              : `color-mix(in srgb, ${ACCENT_COLOR} 14%, transparent)`
            : isHovered
              ? "rgba(128, 128, 128, 0.16)"
              : "transparent",
          color: isOn ? ACCENT_COLOR : "var(--vscode-foreground)",
          opacity: isOn ? 1 : isHovered ? 1 : 0.75,
          padding: 0,
        }}
      >
        <GlobeIcon />
      </button>
    </SimpleTooltip>
  );
};