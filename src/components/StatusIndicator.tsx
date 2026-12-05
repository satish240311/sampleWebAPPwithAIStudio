import { AlertTriangle, CheckCircle2, Clock, TrendingUp } from "lucide-react";
import { BillStatus } from "../types/bill";

interface StatusIndicatorProps {
  status: BillStatus;
  compact?: boolean;
}

export function StatusIndicator({ status, compact = false }: StatusIndicatorProps) {
  if (status === "paid") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-lg font-medium whitespace-nowrap shrink-0 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 ${
          compact ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-xs"
        }`}
      >
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Paid</span>
      </span>
    );
  }

  if (status === "overdue") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-lg font-medium whitespace-nowrap shrink-0 bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 ${
          compact ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-xs"
        }`}
      >
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Overdue</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg font-medium whitespace-nowrap shrink-0 bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 ${
        compact ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-xs"
      }`}
    >
      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Pending</span>
    </span>
  );
}

export function SpikeWarningBadge({
  percentIncrease,
  compact = false,
}: {
  percentIncrease: number;
  compact?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-lg font-semibold whitespace-nowrap shrink-0 tabular-nums bg-orange-50 text-orange-800 dark:bg-orange-950/70 dark:text-orange-300 ${
        compact ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
      }`}
      title={`Bill jumped +${percentIncrease.toFixed(1)}% vs previous 3-month average`}
    >
      <TrendingUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>+{percentIncrease.toFixed(0)}% Spike</span>
    </span>
  );
}

const CARRIER_PALETTES: Array<{ match: string; bg: string; fg: string }> = [
  {
    match: "verizon",
    bg: "bg-rose-100 dark:bg-rose-950/70",
    fg: "text-rose-700 dark:text-rose-300",
  },
  {
    match: "t-mobile",
    bg: "bg-fuchsia-100 dark:bg-fuchsia-950/70",
    fg: "text-fuchsia-700 dark:text-fuchsia-300",
  },
  {
    match: "at&t",
    bg: "bg-sky-100 dark:bg-sky-950/70",
    fg: "text-sky-700 dark:text-sky-300",
  },
  {
    match: "mint",
    bg: "bg-emerald-100 dark:bg-emerald-950/70",
    fg: "text-emerald-700 dark:text-emerald-300",
  },
  {
    match: "vodafone",
    bg: "bg-red-100 dark:bg-red-950/70",
    fg: "text-red-700 dark:text-red-300",
  },
];

export function CarrierEmblem({
  carrier,
  size = "md",
}: {
  carrier: string;
  size?: "sm" | "md" | "lg";
}) {
  const lower = carrier.toLowerCase();
  const palette = CARRIER_PALETTES.find((p) => lower.includes(p.match)) ?? {
    bg: "bg-blue-100 dark:bg-blue-950/70",
    fg: "text-blue-700 dark:text-blue-300",
  };

  const initials = carrier
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "BP";

  const sizeClass =
    size === "sm"
      ? "w-9 h-9 text-xs rounded-xl"
      : size === "lg"
        ? "w-12 h-12 text-base rounded-2xl"
        : "w-10 h-10 text-sm rounded-xl";

  return (
    <div
      className={`${sizeClass} ${palette.bg} ${palette.fg} font-display font-bold flex items-center justify-center shrink-0 select-none`}
      aria-hidden="true"
    >
      {initials}
    </div>
  );
}
