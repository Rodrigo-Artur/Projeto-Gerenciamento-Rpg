"use client";

import { LayoutGroup, motion } from "motion/react";
import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { motionPresets } from "./presets";
import { useReducedMotionPreference } from "./use-reduced-motion";

type Option<T extends string> = { value: T; label: ReactNode };
type Props<T extends string> = {
  value: T;
  options: readonly Option<T>[];
  onChange: (value: T) => void;
  label: string;
  className?: string;
};

/** A segmented view switch, not a tabpanel: native buttons preserve keyboard and focus behavior. */
export function AnimatedTabs<T extends string>({ value, options, onChange, label, className }: Props<T>) {
  const id = useId();
  const reduced = useReducedMotionPreference();
  return (
    <LayoutGroup id={id}>
      <div role="group" aria-label={label} className={cn("flex gap-2 rounded-lg border border-border bg-background p-1", className)}>
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(option.value)}
              className={cn("relative isolate min-w-0 flex-1 rounded-md px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring", active ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              {active && <motion.span aria-hidden="true" layoutId={reduced ? undefined : "selection"} initial={false} transition={reduced ? motionPresets.instant : motionPresets.selection} className="absolute inset-0 -z-10 rounded-md bg-primary" />}
              {option.label}
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
}
