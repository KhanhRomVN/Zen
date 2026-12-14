import React, { useEffect, useRef } from "react";
import { animate } from "motion/react";
import { EASE_OUT } from "./motion.presets";

interface CountUpProps {
  value: number;
  duration?: number;
  format?: (n: number) => string;
}

const defaultFormat = (n: number) => Math.round(n).toLocaleString();

export const CountUp: React.FC<CountUpProps> = ({
  value,
  duration = 1.1,
  format = defaultFormat,
}) => {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(0);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const controls = animate(prev.current, value, {
      duration,
      ease: EASE_OUT,
      onUpdate: (v) => {
        node.textContent = format(v);
      },
    });
    prev.current = value;
    return () => controls.stop();
  }, [value]);

  return <span ref={ref}>{format(0)}</span>;
};