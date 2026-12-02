import { cn } from "@/lib/utils";
import type { Trafikljus } from "@/lib/types";
import { TRAFIKLJUS_LABEL } from "@/lib/types";

const STYLES: Record<Trafikljus, { bg: string; dot: string; text: string; ring: string }> = {
  gron: {
    bg: "bg-status-green-bg",
    dot: "bg-status-green",
    text: "text-status-green",
    ring: "ring-status-green/30",
  },
  gul: {
    bg: "bg-status-yellow-bg",
    dot: "bg-status-yellow",
    text: "text-[color:oklch(0.4_0.13_85)]",
    ring: "ring-status-yellow/40",
  },
  rod: {
    bg: "bg-status-red-bg",
    dot: "bg-status-red",
    text: "text-brand-red",
    ring: "ring-brand-red/25",
  },
  ingen: {
    bg: "bg-status-neutral-bg",
    dot: "bg-status-neutral",
    text: "text-muted-foreground",
    ring: "ring-border",
  },
};

export function TrafikljusBadge({
  status,
  size = "md",
  showLabel = true,
  className,
}: {
  status: Trafikljus;
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
  className?: string;
}) {
  const s = STYLES[status];
  const sizes = {
    sm: "text-xs px-2 py-0.5 gap-1.5",
    md: "text-sm px-2.5 py-1 gap-2",
    lg: "text-base px-3 py-1.5 gap-2.5",
  }[size];
  const dotSize = {
    sm: "h-1.5 w-1.5",
    md: "h-2 w-2",
    lg: "h-2.5 w-2.5",
  }[size];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full font-sans font-semibold ring-1",
        s.bg,
        s.text,
        s.ring,
        sizes,
        className,
      )}
    >
      <span className={cn("rounded-full", s.dot, dotSize)} />
      {showLabel && <span>{TRAFIKLJUS_LABEL[status]}</span>}
    </span>
  );
}

export function TrafikljusDot({ status, className }: { status: Trafikljus; className?: string }) {
  const s = STYLES[status];
  return <span className={cn("inline-block h-3 w-3 rounded-full", s.dot, className)} />;
}
