import { cn } from "@/lib/utils";
import type { FlagColor } from "@/lib/domain";

const STYLES: Record<FlagColor, string> = {
  green: "bg-success/12 text-success border-success/25",
  yellow: "bg-warning/15 text-warning border-warning/30",
  red: "bg-danger/12 text-danger border-danger/25",
};

const DOT: Record<FlagColor, string> = {
  green: "bg-success",
  yellow: "bg-warning",
  red: "bg-danger",
};

export function FlagBadge({
  flag,
  className,
  size = "md",
}: {
  flag: FlagColor;
  className?: string;
  size?: "sm" | "md";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-medium capitalize",
        size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs",
        STYLES[flag],
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", DOT[flag])} />
      {flag}
    </span>
  );
}

export function ScoreRing({ score, size = 132 }: { score: number; size?: number }) {
  const radius = (size - 14) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.max(0, Math.min(100, score)) / 100);
  const stroke =
    score >= 85 ? "var(--color-success)" : score >= 60 ? "var(--color-warning)" : "var(--color-danger)";

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={11}
          fill="none"
          stroke="var(--color-muted)"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={11}
          fill="none"
          stroke={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 900ms cubic-bezier(0.22,1,0.36,1)" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-heading text-3xl font-semibold">{Math.round(score)}</span>
        <span className="text-[11px] uppercase tracking-wide text-muted-foreground">score</span>
      </div>
    </div>
  );
}
