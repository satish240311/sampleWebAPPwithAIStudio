import {
  ArrowRight,
  Bell,
  CalendarClock,
  Check,
  ChevronRight,
  Download,
  Plus,
  Sparkles,
  Wifi,
} from "lucide-react";
import { AppTab, CurrencyCode, MobileBill } from "../types/bill";
import {
  computeEffectiveStatus,
  convertCurrency,
  formatBillingCycleRange,
  formatCurrency,
  formatShortDate,
  getDueCountdown,
  getSixMonthSpendData,
  resolveBillSpike,
} from "../utils/formatters";
import { SixMonthChart } from "./SixMonthChart";
import {
  CarrierEmblem,
  SpikeWarningBadge,
  StatusIndicator,
} from "./StatusIndicator";

interface DashboardViewProps {
  bills: MobileBill[];
  currency: CurrencyCode;
  onSelectBill: (bill: MobileBill) => void;
  onTogglePaid: (billId: string) => void;
  onNavigate: (tab: AppTab) => void;
  onOpenAskAi: () => void;
  onOpenExportCenter: () => void;
}

export function DashboardView({
  bills,
  currency,
  onSelectBill,
  onTogglePaid,
  onNavigate,
  onOpenAskAi,
  onOpenExportCenter,
}: DashboardViewProps) {
  const sortedBills = [...bills].sort((a, b) =>
    (b.billingCycleEnd || b.dueDate).localeCompare(a.billingCycleEnd || a.dueDate)
  );

  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(
    now.getMonth() + 1
  ).padStart(2, "0")}`;

  const currentMonthBills = sortedBills.filter((b) =>
    (b.billingCycleEnd || b.dueDate).startsWith(currentMonthKey)
  );

  // Determine primary featured bill: prioritize overdue -> pending -> latest current month -> latest overall
  const overdueBill = sortedBills.find(
    (b) => computeEffectiveStatus(b) === "overdue"
  );
  const pendingBill = sortedBills.find(
    (b) => computeEffectiveStatus(b) === "pending"
  );
  const featuredBill =
    pendingBill ?? overdueBill ?? currentMonthBills[0] ?? sortedBills[0];

  const currentMonthTotal = (
    currentMonthBills.length > 0
      ? currentMonthBills
      : featuredBill
        ? [featuredBill]
        : []
  ).reduce(
    (sum, b) => sum + convertCurrency(b.totalAmount, b.currency, currency),
    0
  );

  const sixMonthData = getSixMonthSpendData(bills, currency);
  const sixMonthTotal = sixMonthData.reduce((acc, m) => acc + m.total, 0);
  const activeMonthsCount = sixMonthData.filter((m) => m.total > 0).length;
  const sixMonthAvg =
    activeMonthsCount > 0 ? sixMonthTotal / activeMonthsCount : 0;

  const currentMonthDataGb = (
    currentMonthBills.length > 0
      ? currentMonthBills
      : featuredBill
        ? [featuredBill]
        : []
  ).reduce((sum, b) => sum + (b.dataUsedGb || 0), 0);

  const activeRemindersCount = bills.filter(
    (b) => b.reminderEnabled && computeEffectiveStatus(b) !== "paid"
  ).length;

  const featuredStatus = featuredBill
    ? computeEffectiveStatus(featuredBill)
    : "paid";
  const featuredCountdown = featuredBill ? getDueCountdown(featuredBill) : null;
  const featuredConvertedAmount = featuredBill
    ? convertCurrency(featuredBill.totalAmount, featuredBill.currency, currency)
    : 0;
  const featuredSpike = featuredBill
    ? resolveBillSpike(featuredBill, bills)
    : null;

  return (
    <div className="space-y-6">
      {/* Page Title Row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Overview
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Track active mobile plans, upcoming due dates, and 6-month spend trends.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenExportCenter}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export Center</span>
          </button>

          <button
            type="button"
            onClick={onOpenAskAi}
            className="hidden sm:inline-flex md:hidden items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-semibold whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ask AI</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate("add")}
            className="md:hidden inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Scan Bill</span>
          </button>
        </div>
      </div>

      {/* Overdue Attention Banner */}
      {overdueBill && (
        <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-900/60 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <CalendarClock
              className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0"
              aria-hidden="true"
            />
            <div className="text-sm text-rose-900 dark:text-rose-200 truncate">
              <span className="font-semibold">{overdueBill.carrier}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{overdueBill.profile || "Personal"}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="tabular-nums font-mono font-medium">
                {formatCurrency(
                  convertCurrency(
                    overdueBill.totalAmount,
                    overdueBill.currency,
                    currency
                  ),
                  currency
                )}
              </span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{getDueCountdown(overdueBill).label}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onSelectBill(overdueBill)}
              className="min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-xl text-rose-800 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors"
            >
              View
            </button>
            <button
              type="button"
              onClick={() => onTogglePaid(overdueBill.id)}
              className="min-h-[40px] px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-rose-600 hover:bg-rose-700 text-white transition-colors"
            >
              Mark Paid
            </button>
          </div>
        </div>
      )}

      {/* Primary Split: Current Month Hero Card + 6-Month Bar Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Hero Card */}
        <section className="lg:col-span-5 bg-white dark:bg-[#131A26] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 md:p-6 flex flex-col justify-between">
          {featuredBill ? (
            <>
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <CarrierEmblem carrier={featuredBill.carrier} size="lg" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                        {featuredBill.profile || "Personal"}
                        {featuredBill.taxDeductible ? " · Tax Deductible" : ""}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        {featuredBill.billingPeriodLabel}
                      </p>
                      <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
                        {featuredBill.carrier}
                      </h2>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <StatusIndicator status={featuredStatus} />
                    {featuredSpike?.isSpike && (
                      <SpikeWarningBadge
                        percentIncrease={featuredSpike.percentIncrease}
                        compact
                      />
                    )}
                  </div>
                </div>

                {/* Big Amount Readout */}
                <div className="mt-6">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {currentMonthBills.length > 1
                      ? `Featured bill due (${currentMonthBills.length} active this month)`
                      : "Current month bill"}
                  </p>
                  <div className="mt-1 flex items-baseline gap-3">
                    <span className="font-display text-4xl md:text-[42px] font-extrabold tracking-tight text-slate-900 dark:text-white tabular-nums">
                      {formatCurrency(featuredConvertedAmount, currency)}
                    </span>
                    {currentMonthBills.length > 1 && (
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                        Month total {formatCurrency(currentMonthTotal, currency)}
                      </span>
                    )}
                  </div>
                </div>

                {featuredSpike?.isSpike && featuredSpike.culpritLabel && (
                  <p className="mt-3 text-xs font-medium text-orange-800 dark:text-orange-300">
                    Jump driver: {featuredSpike.culpritLabel} (+
                    {formatCurrency(
                      convertCurrency(
                        featuredSpike.culpritDelta,
                        featuredBill.currency,
                        currency
                      ),
                      currency
                    )}
                    )
                  </p>
                )}

                {/* Countdown & Cycle Info */}
                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800/80 space-y-2 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">
                      Due date countdown
                    </span>
                    <span
                      className={`font-semibold tabular-nums ${
                        featuredCountdown?.urgency === "overdue"
                          ? "text-rose-600 dark:text-rose-400"
                          : featuredCountdown?.urgency === "soon"
                            ? "text-amber-700 dark:text-amber-400"
                            : featuredCountdown?.urgency === "paid"
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-slate-900 dark:text-slate-100"
                      }`}
                    >
                      {featuredCountdown?.label}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">
                      Plan & due date
                    </span>
                    <span className="text-slate-800 dark:text-slate-200 font-medium truncate">
                      {featuredBill.planName} · {formatShortDate(featuredBill.dueDate)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">
                      Usage
                    </span>
                    <span className="font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                      {featuredBill.dataUsedGb} GB · {featuredBill.callMinutes} min ·{" "}
                      {featuredBill.smsCount} SMS
                    </span>
                  </div>
                </div>
              </div>

              {/* Hero Actions */}
              <div className="mt-6 flex items-center gap-3">
                {featuredStatus !== "paid" ? (
                  <button
                    type="button"
                    onClick={() => onTogglePaid(featuredBill.id)}
                    className="flex-1 min-h-[46px] px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors shadow-xs"
                  >
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>Mark as Paid</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectBill(featuredBill)}
                    className="flex-1 min-h-[46px] px-4 py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <span>View Receipt</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onSelectBill(featuredBill)}
                  className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  Details
                </button>
              </div>
            </>
          ) : (
            <div className="py-10 text-center space-y-3">
              <p className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                No mobile bills yet
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Scan a PDF or photo bill with Gemini AI, or enter your monthly plan manually.
              </p>
              <button
                type="button"
                onClick={() => onNavigate("add")}
                className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add First Bill</span>
              </button>
            </div>
          )}
        </section>

        {/* 6-Month Bar Chart */}
        <div className="lg:col-span-7 flex">
          <div className="w-full flex flex-col [&>section]:flex-1">
            <SixMonthChart data={sixMonthData} currency={currency} />
          </div>
        </div>
      </div>

      {/* 4-Column Key Metric Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <div className="bg-white dark:bg-[#131A26] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            6-Month Spend
          </p>
          <p className="mt-1 font-display text-xl md:text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {formatCurrency(sixMonthTotal, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Across {activeMonthsCount} active months
          </p>
        </div>

        <div className="bg-white dark:bg-[#131A26] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Monthly Average
          </p>
          <p className="mt-1 font-display text-xl md:text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {formatCurrency(sixMonthAvg, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Per billing month
          </p>
        </div>

        <div className="bg-white dark:bg-[#131A26] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Cycle Data Used
            </p>
            <Wifi className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          </div>
          <p className="mt-1 font-display text-xl md:text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {currentMonthDataGb.toFixed(1)} GB
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Current cycle total
          </p>
        </div>

        <div className="bg-white dark:bg-[#131A26] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Due Reminders
            </p>
            <Bell className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          </div>
          <p className="mt-1 font-display text-xl md:text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {activeRemindersCount} Active
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Notifications armed
          </p>
        </div>
      </div>

      {/* Recent & Upcoming Bills List */}
      <section className="bg-white dark:bg-[#131A26] rounded-3xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 md:px-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base md:text-lg font-bold text-slate-900 dark:text-slate-100">
              Recent & Upcoming Bills
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tap any statement to inspect itemized charges or set reminders.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("bills")}
            className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
          >
            <span>All bills</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {sortedBills.slice(0, 5).map((bill) => {
            const effStatus = computeEffectiveStatus(bill);
            const countdown = getDueCountdown(bill);
            const spike = resolveBillSpike(bill, bills);
            const converted = convertCurrency(
              bill.totalAmount,
              bill.currency,
              currency
            );

            return (
              <button
                key={bill.id}
                type="button"
                onClick={() => onSelectBill(bill)}
                className="w-full min-h-[72px] px-5 py-3.5 md:px-6 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <CarrierEmblem carrier={bill.carrier} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm md:text-base text-slate-900 dark:text-slate-100 truncate">
                        {bill.carrier}
                      </span>
                      {spike?.isSpike && (
                        <SpikeWarningBadge
                          percentIncrease={spike.percentIncrease}
                          compact
                        />
                      )}
                      {bill.reminderEnabled && effStatus !== "paid" && (
                        <Bell
                          className="w-3.5 h-3.5 text-amber-500 shrink-0"
                          aria-label="Reminder enabled"
                        />
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {bill.planName} · {bill.profile || "Personal"}
                      {bill.taxDeductible ? " · Tax Deductible" : ""} ·{" "}
                      {formatBillingCycleRange(
                        bill.billingCycleStart,
                        bill.billingCycleEnd
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 md:gap-5 shrink-0">
                  <div className="text-right">
                    <p className="font-mono text-sm md:text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {formatCurrency(converted, currency)}
                    </p>
                    <p
                      className={`text-[11px] font-medium mt-0.5 ${
                        countdown.urgency === "overdue"
                          ? "text-rose-600 dark:text-rose-400"
                          : countdown.urgency === "soon"
                            ? "text-amber-700 dark:text-amber-400"
                            : "text-slate-500 dark:text-slate-400"
                      }`}
                    >
                      {countdown.label}
                    </p>
                  </div>
                  <div className="hidden sm:block">
                    <StatusIndicator status={effStatus} compact />
                  </div>
                  <ChevronRight
                    className="w-4 h-4 text-slate-400 shrink-0"
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
