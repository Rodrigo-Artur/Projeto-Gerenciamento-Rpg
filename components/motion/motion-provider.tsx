"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import { useReducedMotionPreference } from "./use-reduced-motion";

export function MesaMotionProvider({ children }: { children: ReactNode }) {
  const reduced = useReducedMotionPreference();
  return <MotionConfig reducedMotion={reduced ? "always" : "user"}>{children}</MotionConfig>;
}
