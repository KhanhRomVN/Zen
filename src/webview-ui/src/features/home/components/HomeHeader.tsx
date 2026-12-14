/**
 * ------------------------------------------------------------------
 * HomeHeader
 * ------------------------------------------------------------------
 * Header logo + title "Zen" + slogan xoay vòng cho Home.
 *
 * Main features:
 * - Logo + title gradient
 * - Slogan xoay vòng mỗi 3 giây với animation slideUp
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { SPRING_SOFT } from "@/shared/motion/motion.presets";


// ─── Constants ──────────────────────────────────────────────────────────
const SLOGANS = [
  "Code smarter, not harder",
  "Your AI coding companion",
  "Boost your productivity",
  "Where ideas meet implementation",
  "Ship faster with confidence",
  "Your partner in development",
] as const;

// ─── Interfaces ─────────────────────────────────────────────────────────
interface HomeHeaderProps {
  imagesUri?: string;
}

// ─── Component ──────────────────────────────────────────────────────────
/** Header logo + title + slogan, luôn hiển thị ở Home panel. */
const HomeHeader: React.FC<HomeHeaderProps> = ({ imagesUri }) => {
  // ── State ─
  const [sloganIndex, setSloganIndex] = useState(0);

  // ── Effects ─
  useEffect(() => {
    const timer = setInterval(() => {
      setSloganIndex((prev) => (prev + 1) % SLOGANS.length);
    }, 3000);
    return () => clearInterval(timer);
  }, []);

  // ── Render ──
  return (
    <div className="zen-home-header-inner" style={{ position: "relative" }}>

      <style>{`
        .zen-home-header-inner { 
          display: flex; 
          width: 100%; 
          flex-direction: column; 
          align-items: center; 
          text-align: center; 
        }
      `}</style>

      {/* Logo & Title Row */}
      <motion.div
        initial={{ opacity: 0, scale: 0.4, rotate: -25, y: 20 }}
        animate={{ opacity: 1, scale: 1, rotate: 0, y: 0 }}
        transition={SPRING_SOFT}
        style={{ display: "flex", alignItems: "center", gap: "14px" }}
      >
        <div
          style={{
            width: "42px",
            height: "42px",
            borderRadius: "10px",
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
        <h1
          style={{
            fontSize: "30px",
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
      </motion.div>

      {/* Slogan Row */}
      <div
        style={{
          height: "28px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={sloganIndex}
            initial={{ opacity: 0, y: 18, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -18, filter: "blur(4px)" }}
            transition={{ duration: 0.3 }}
            style={{
              fontSize: "14px",
              color: "var(--vscode-descriptionForeground, #888)",
              fontWeight: 500,
              whiteSpace: "nowrap",
            }}
          >
            {SLOGANS[sloganIndex]}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};

export default HomeHeader;
