import type { Transition } from "motion/react";

export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

export const TRANSITION_FAST: Transition = { duration: 0.18, ease: EASE_OUT };
export const TRANSITION_BASE: Transition = { duration: 0.35, ease: EASE_OUT };
export const TRANSITION_SLOW: Transition = { duration: 0.6, ease: EASE_OUT };

export const SPRING = {
  type: "spring" as const,
  stiffness: 260,
  damping: 22,
};

export const SPRING_SOFT = {
  type: "spring" as const,
  stiffness: 140,
  damping: 18,
};

export const SPRING_SHEET = {
  type: "spring" as const,
  stiffness: 380,
  damping: 34,
};

export const PANEL_ENTER = {
  initial: { opacity: 0, y: 16, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1 },
  transition: TRANSITION_SLOW,
};

export const FADE_UP = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: TRANSITION_BASE,
};

export const BACKDROP = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: TRANSITION_FAST,
};

export const SHEET = {
  initial: { y: "100%" },
  animate: { y: 0 },
  exit: { y: "100%" },
  transition: SPRING_SHEET,
};

export const listItem = (index: number) => ({
  initial: { opacity: 0, y: 20, scale: 0.95 },
  animate: { opacity: 1, y: 0, scale: 1 },
  transition: { ...SPRING, delay: Math.min(index, 10) * 0.06 },
});

export const slideInX = (index: number, from = -24) => ({
  initial: { opacity: 0, x: from },
  animate: { opacity: 1, x: 0 },
  transition: { ...SPRING, delay: Math.min(index, 10) * 0.05 },
});

export const MESSAGE_ENTER = {
  initial: { opacity: 0, y: 28, scale: 0.94, filter: "blur(6px)" },
  animate: { opacity: 1, y: 0, scale: 1, filter: "blur(0px)" },
  transition: { type: "spring" as const, stiffness: 220, damping: 20 },
};

export const toolEnter = (index: number) => ({
  initial: { opacity: 0, x: -32, scale: 0.92 },
  animate: { opacity: 1, x: 0, scale: 1 },
  transition: {
    type: "spring" as const,
    stiffness: 320,
    damping: 22,
    delay: Math.min(index, 10) * 0.08,
  },
});

export const popIn = (delay = 0) => ({
  initial: { opacity: 0, scale: 0.4 },
  animate: { opacity: 1, scale: 1 },
  transition: { ...SPRING, delay },
});