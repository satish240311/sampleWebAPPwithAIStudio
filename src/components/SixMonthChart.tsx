import { useState } from "react";
import { CurrencyCode } from "../types/bill";
import { formatCurrency, MonthSpendPoint } from "../utils/formatters";

interface SixMonthChartProps {
  data: MonthSpendPoint[];
  currency: CurrencyCode;
}

export function SixMonthChart({ data, currency }: SixMonthChartProps) {
  const [selectedIndex, setSelectedIndex] = useState<number>(data.length - 1);

  const maxSpend = Math.max(...data.map((d) => d.total), 10);
  const nonZeroMonths = data.filter((d) => d.total > 0);
  const avgSpend =
    nonZeroMonths.length > 0
      ? nonZeroMonths.reduce((acc, d) => acc + d.total, 0) / nonZeroMonths.length
      : 0;

  const activePoint = data[selectedIndex] ?? data[data.length - 1];
  const avgPercent = maxSpend > 0 ? Math.min(100, (avgSpend / maxSpend) * 100) : 0;

  return (
    <section className="bg-white dark:bg-[#131A26] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 md:p-6 flex flex-col justify-between">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h2 className="font-display text-base md:text-lg font-bold text-slate-900 dark:text-slate-100">
            6-Month Mobile Spend
          </h2>
          <p className="text-xs md:text-sm text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {activePoint
              ? `${activePoint.fullLabel}: ${formatCurrency(
                  activePoint.total,
                  currency
                )} across ${activePoint.bills.length} ${
                  activePoint.bills.length === 1 ? "bill" : "bills"
                }`
              : "Monthly spend comparison"}
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-blue-600 dark:bg-blue-500" aria-hidden="true" />
            <span>Paid</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" aria-hidden="true" />
            <span>Pending</span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-slate-700 dark:text-slate-300 font-medium">
            Avg {formatCurrency(avgSpend, currency)}
          </span>
        </div>
      </div>

      {/* Interactive Chart Area */}
      <div className="relative h-52 flex items-end justify-between gap-2 sm:gap-4 pt-6 pb-1">
        {/* Horizontal Dashed Average Line */}
        {avgSpend > 0 && (
          <div
            className="absolute left-0 right-0 border-t border-dashed border-slate-300 dark:border-slate-600 pointer-events-none z-10"
            style={{ bottom: `calc(${avgPercent * 0.78}% + 28px)` }}
            aria-hidden="true"
          />
        )}

        {data.map((point, idx) => {
          const isSelected = idx === selectedIndex;
          const totalRatio = maxSpend > 0 ? point.total / maxSpend : 0;
          const paidRatio = point.total > 0 ? point.paidAmount / point.total : 0;
          const unpaidRatio = point.total > 0 ? point.unpaidAmount / point.total : 0;
          const barHeightPct = Math.max(point.total > 0 ? 12 : 4, totalRatio * 100);

          return (
            <button
              key={point.monthKey}
              type="button"
              onClick={() => setSelectedIndex(idx)}
              onMouseEnter={() => setSelectedIndex(idx)}
              aria-label={`${point.fullLabel}: ${formatCurrency(point.total, currency)}`}
              className="group flex-1 h-full flex flex-col items-center justify-end gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-xl pt-2"
            >
              <span
                className={`font-mono text-[11px] tabular-nums transition-opacity duration-150 ${
                  isSelected
                    ? "opacity-100 font-semibold text-slate-900 dark:text-slate-100"
                    : "opacity-0 group-hover:opacity-100 text-slate-500 dark:text-slate-400"
                }`}
              >
                {point.total > 0 ? formatCurrency(point.total, currency) : "—"}
              </span>

              <div className="w-full max-w-[44px] h-[140px] flex items-end justify-center">
                <div
                  className={`w-full rounded-t-xl overflow-hidden flex flex-col-reverse transition-all duration-200 ${
                    isSelected
                      ? "ring-2 ring-blue-600/30 dark:ring-blue-400/30 scale-[1.03]"
                      : "opacity-85 group-hover:opacity-100"
                  } ${
                    point.total === 0
                      ? "bg-slate-100 dark:bg-slate-800/70"
                      : "bg-slate-100 dark:bg-slate-800"
                  }`}
                  style={{ height: `${barHeightPct}%` }}
                >
                  {point.paidAmount > 0 && (
                    <div
                      className="w-full bg-blue-600 dark:bg-blue-500 transition-all duration-200"
                      style={{ height: `${paidRatio * 100}%` }}
                    />
                  )}
                  {point.unpaidAmount > 0 && (
                    <div
                      className={`w-full transition-all duration-200 ${
                        point.hasOverdue ? "bg-rose-500" : "bg-amber-500"
                      }`}
                      style={{ height: `${unpaidRatio * 100}%` }}
                    />
                  )}
                </div>
              </div>

              <span
                className={`text-xs whitespace-nowrap transition-colors ${
                  isSelected
                    ? "font-bold text-blue-700 dark:text-blue-400"
                    : "font-medium text-slate-500 dark:text-slate-400"
                }`}
              >
                {point.shortLabel}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
