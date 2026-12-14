import * as React from "react";
import { SimpleTooltip, TooltipRow, TooltipCard } from "@/shared/components/ui/Tooltip";
import type { ToggleButtonProps } from "../types/composer.types";

const BrainCogIcon = () => (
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
    className="lucide lucide-brain-cog-icon lucide-brain-cog"
  >
    <path d="m10.852 14.772-.383.923" />
    <path d="m10.852 9.228-.383-.923" />
    <path d="m13.148 14.772.382.924" />
    <path d="m13.531 8.305-.383.923" />
    <path d="m14.772 10.852.923-.383" />
    <path d="m14.772 13.148.923.383" />
    <path d="M17.598 6.5A3 3 0 1 0 12 5a3 3 0 0 0-5.63-1.446 3 3 0 0 0-.368 1.571 4 4 0 0 0-2.525 5.771" />
    <path d="M17.998 5.125a4 4 0 0 1 2.525 5.771" />
    <path d="M19.505 10.294a4 4 0 0 1-1.5 7.706" />
    <path d="M4.032 17.483A4 4 0 0 0 11.464 20c.18-.311.892-.311 1.072 0a4 4 0 0 0 7.432-2.516" />
    <path d="M4.5 10.291A4 4 0 0 0 6 18" />
    <path d="M6.002 5.125a3 3 0 0 0 .4 1.375" />
    <path d="m9.228 10.852-.923-.383" />
    <path d="m9.228 13.148-.923.383" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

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

/** Render "Label ... [ON|OFF]" dạng pill với màu accent khi ON, mờ khi OFF */
const TooltipToggle = ({
  label,
  isOn,
  accentColor,
}: {
  label: string;
  isOn: boolean;
  accentColor: string;
}) => (
  <TooltipCard>
    <TooltipRow
      label={label}
      value={isOn ? "ON" : "OFF"}
      color={accentColor}
      active={isOn}
    />
  </TooltipCard>
);

/**
 * Icon-only toggle button dùng chung cho Thinking / Search.
 * `accentColor` xác định màu khi ON.
 */
const IconToggleButton: React.FC<
  ToggleButtonProps & {
    accentColor: string;
    children: React.ReactNode;
    tooltipContent: React.ReactNode;
  }
> = ({ isOn, onClick, accentColor, children, tooltipContent }) => {
  const [isHovered, setIsHovered] = React.useState(false);

  return (
    <SimpleTooltip content={tooltipContent}>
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
              ? `color-mix(in srgb, ${accentColor} 22%, transparent)`
              : `color-mix(in srgb, ${accentColor} 14%, transparent)`
            : isHovered
              ? "rgba(128, 128, 128, 0.16)"
              : "transparent",
          color: isOn ? accentColor : "var(--vscode-foreground)",
          opacity: isOn ? 1 : isHovered ? 1 : 0.75,
          padding: 0,
        }}
      >
        {children}
      </button>
    </SimpleTooltip>
  );
};

export const ThinkingButton: React.FC<ToggleButtonProps> = ({
  isOn,
  onClick,
  title,
}) => (
  <IconToggleButton
    isOn={isOn}
    onClick={onClick}
    title={title}
    accentColor="#a855f7"
    tooltipContent={
      <TooltipToggle label="Thinking" isOn={isOn} accentColor="#a855f7" />
    }
  >
    <BrainCogIcon />
  </IconToggleButton>
);

const UsersIcon = () => (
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
  >
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

export const MultiAgentButton: React.FC<ToggleButtonProps> = ({
  isOn,
  onClick,
  title,
}) => (
  <IconToggleButton
    isOn={isOn}
    onClick={onClick}
    title={title}
    accentColor="#A78BFA"
    tooltipContent={
      <TooltipToggle label="Multi-agent" isOn={isOn} accentColor="#A78BFA" />
    }
  >
    <UsersIcon />
  </IconToggleButton>
);

export const SearchButton: React.FC<ToggleButtonProps> = ({
  isOn,
  onClick,
  title,
}) => (
  <IconToggleButton
    isOn={isOn}
    onClick={onClick}
    title={title}
    accentColor="#0ea5e9"
    tooltipContent={
      <TooltipToggle label="Search" isOn={isOn} accentColor="#0ea5e9" />
    }
  >
    <GlobeIcon />
  </IconToggleButton>
);
