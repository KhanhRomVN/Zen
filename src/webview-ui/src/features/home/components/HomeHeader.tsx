/**
 * ------------------------------------------------------------------
 * HomeHeader
 * ------------------------------------------------------------------
 * Header logo + title "Zen" + thống kê token/tin nhắn hôm nay.
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
import React from "react";
import { motion } from "motion/react";
import { SPRING_SOFT } from "@/shared/motion/motion.presets";
import AIWeb2APIStatus from "./AIWeb2APIStatus";


// ─── Interfaces ─────────────────────────────────────────────────────────
interface HomeHeaderProps {
  imagesUri?: string;
  todayTokens: number;
  todayRequests: number;
}

// ─── Component ──────────────────────────────────────────────────────────
const HomeHeader: React.FC<HomeHeaderProps> = ({
  imagesUri,
  todayTokens,
  todayRequests,
}) => {
  const version = (window as any).__zenVersion as string | undefined;

  // ── Render ──
  return (
    <div className="zen-home-header-inner" style={{ position: "relative" }}>

      <style>{`
        .zen-home-header-inner { 
          display: flex; 
          width: 100%; 
          flex-direction: column; 
          align-items: flex-start; 
          text-align: left; 
        }
      `}</style>

      {/* Logo & Title Row */}
      <motion.div
        initial={{ opacity: 0, scale: 0.4, rotate: -25, y: 20 }}
        animate={{ opacity: 1, scale: 1, rotate: 0, y: 0 }}
        transition={SPRING_SOFT}
        style={{
          display: "grid",
          width: "100%",
          gridTemplateColumns: "auto 1fr auto",
          columnGap: "10px",
          rowGap: "2px",
          alignItems: "center",
        }}
      >
        <div
          style={{
            gridRow: "span 2",
            width: "44px",
            height: "44px",
            borderRadius: "9px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <img
            src={`${imagesUri}/icon.png`}
            alt="Zen Logo"
            style={{ width: "100%", height: "100%", objectFit: "contain" }}
          />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <h1
          style={{
            fontSize: "20px",
            lineHeight: "26px",
            fontWeight: 800,
            margin: 0,
            background:
              "linear-gradient(to right, var(--vscode-foreground, #fff), var(--vscode-textPreformat-foreground, #a8a8a8))",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            letterSpacing: "-0.02em",
          }}
        >
          Zen
        </h1>
          {version && (
            <span
              style={{
                fontSize: "11px",
                fontWeight: 600,
                padding: "1px 6px",
                borderRadius: "4px",
                backgroundColor: "rgba(128, 128, 128, 0.14)",
                color: "var(--vscode-descriptionForeground, #888)",
              }}
            >
              v{version.replace(/^v/, "")}
            </span>
          )}
        </div>
      <div
        style={{
          fontSize: "12px",
          lineHeight: "18px",
          alignSelf: "start",
          textAlign: "right",
          fontWeight: 500,
          color: "var(--vscode-descriptionForeground, #888)",
        }}
      >
        {todayTokens.toLocaleString("en-US")} tokens ·{" "}
        {todayRequests.toLocaleString("en-US")} msgs today
      </div>
      <div style={{ gridColumn: "2 / -1" }}>
        <AIWeb2APIStatus />
      </div>
      </motion.div>
    </div>
  );
};

export default HomeHeader;
