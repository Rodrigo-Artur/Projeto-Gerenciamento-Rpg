import type { Transition } from "motion/react";

export const motionPresets = {
  selection: { type: "spring", stiffness: 420, damping: 36, mass: 0.7 },
  number: { type: "tween", duration: 0.28, ease: "easeOut" },
  instant: { duration: 0 },
} satisfies Record<string, Transition>;
