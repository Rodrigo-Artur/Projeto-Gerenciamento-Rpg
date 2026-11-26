"use client";

import { animate, useMotionValue, useMotionValueEvent } from "motion/react";
import { useEffect, useState } from "react";
import { motionPresets } from "./presets";
import { useReducedMotionPreference } from "./use-reduced-motion";

/** Exact target for assistive technology; intermediate values are cosmetic only. */
export function AnimatedNumber({ value, className }: { value: number; className?: string }) {
  const safeValue = Number.isFinite(value) ? value : 0;
  const reduced = useReducedMotionPreference();
  const current = useMotionValue(safeValue);
  const [display, setDisplay] = useState(safeValue);
  useMotionValueEvent(current, "change", setDisplay);
  useEffect(() => {
    if (reduced) {
      current.jump(safeValue);
      return;
    }
    const animation = animate(current, safeValue, motionPresets.number);
    return () => animation.stop();
  }, [current, reduced, safeValue]);

  const exact = reduced || Math.abs(display - safeValue) < 0.0001;
  const rounded = Number.isInteger(safeValue) ? Math.round(display) : Math.round(display * 100) / 100;
  return (
    <span className={className}>
      <span aria-hidden="true">{exact ? safeValue : rounded}</span>
      <span className="sr-only">{safeValue}</span>
    </span>
  );
}
