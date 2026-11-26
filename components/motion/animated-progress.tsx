import { cn } from "@/lib/utils";

/** Decorative companion to the accessible resource gauge. Never changes game state. */
export function AnimatedProgress({ percent, className }: { percent: number; className?: string }) {
  const value = Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : 0;
  const color = value <= 25 ? "bg-destructive" : value <= 50 ? "bg-[var(--mdm-warning)]" : "bg-[var(--mdm-green)]";
  const style = { transform: "scaleX(" + value / 100 + ")" };
  return (
    <div aria-hidden="true" className={cn("relative h-2 overflow-hidden rounded-full bg-secondary", className)}>
      <div className="mdm-progress-trail absolute inset-0 origin-left bg-primary/55" style={style} />
      <div className={cn("mdm-progress-fill absolute inset-0 origin-left", color)} style={style} />
    </div>
  );
}
