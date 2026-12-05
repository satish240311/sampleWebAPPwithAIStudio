import { useMemo, useState } from "react";
import {
  ArrowDownUp,
  Bell,
  ChevronRight,
  Download,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { BillStatus, CurrencyCode, MobileBill } from "../types/bill";
import {
  computeEffectiveStatus,
  convertCurrency,
  formatBillingCycleRange,
  formatCurrency,
  formatShortDate,
  resolveBillSpike,
} from "../utils/formatters";
import {
  CarrierEmblem,
  SpikeWarningBadge,
  StatusIndicator,
} from "./StatusIndicator";

interface BillsListViewProps {
  bills: MobileBill[];
  currency: CurrencyCode;
  onSelectBill: (bill: MobileBill) => void;
  onResetSampleData: () => void;
  onOpenExportCenter: () => void;
}

type StatusFilter = "all" | BillStatus;
type SortMode = "date-desc" | "amount-desc";

export function BillsListView({
  bills,
  currency,
  onSelectBill,
  onResetSampleData,
  onOpenExportCenter,
}: BillsListViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [profileFilter, setProfileFilter] = useState<string>("all");
  const [taxOnly, setTaxOnly] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>("date-desc");
  const [confirmReset, setConfirmReset] = useState(false);

  const counts = useMemo(() => {
    const result = { all: bills.length, pending: 0, paid: 0, overdue: 0 };
    for (const b of bills) {
      const s = computeEffectiveStatus(b);
      result[s] += 1;
    }
    return result;
  }, [bills]);

  const availableProfiles = useMemo(() => {
    const set = new Set<string>(["Personal", "Work", "Family"]);
    for (const b of bills) {
      if (b.profile) set.add(b.profile);
    }
    return Array.from(set);
  }, [bills]);

  const filteredBills = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bills
      .filter((bill) => {
        const eff = computeEffectiveStatus(bill);
        if (statusFilter !== "all" && eff !== statusFilter) return false;
        if (
          profileFilter !== "all" &&
          (bill.profile || "Personal") !== profileFilter
        ) {
          return false;
        }
        if (taxOnly && !bill.taxDeductible) return false;
        if (!q) return true;
        return (
          bill.carrier.toLowerCase().includes(q) ||
          bill.planName.toLowerCase().includes(q) ||
          (bill.profile || "").toLowerCase().includes(q) ||
          bill.billingPeriodLabel.toLowerCase().includes(q) ||
          bill.notes.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortMode === "amount-desc") {
          const amtA = convertCurrency(a.totalAmount, a.currency, currency);
          const amtB = convertCurrency(b.totalAmount, b.currency, currency);
          return amtB - amtA;
        }
        return (b.billingCycleEnd || b.dueDate).localeCompare(
          a.billingCycleEnd || a.dueDate
        );
      });
  }, [bills, searchQuery, statusFilter, profileFilter, taxOnly, sortMode, currency]);

  const filteredTotal = useMemo(
    () =>
      filteredBills.reduce(
        (sum, b) => sum + convertCurrency(b.totalAmount, b.currency, currency),
        0
      ),
    [filteredBills, currency]
  );

  return (
    <div className="space-y-5">
      {/* Header & Utility Actions */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Mobile Bills
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {filteredBills.length}{" "}
            {filteredBills.length === 1 ? "statement" : "statements"} · Total{" "}
            {formatCurrency(filteredTotal, currency)}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setSortMode((prev) =>
                prev === "date-desc" ? "amount-desc" : "date-desc"
              )
            }
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <ArrowDownUp className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{sortMode === "date-desc" ? "Newest" : "Highest"}</span>
          </button>

          <button
            type="button"
            onClick={onOpenExportCenter}
            disabled={bills.length === 0}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#131A26] border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export Center</span>
          </button>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-white dark:bg-[#131A26] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 space-y-3.5">
        <div className="relative">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search carrier, plan, profile, billing period, or notes..."
            aria-label="Search mobile bills"
            className="w-full min-h-[46px] pl-10 pr-10 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 absolute right-1.5 top-1/2 -translate-y-1/2"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
            role="tablist"
            aria-label="Filter bills by payment status"
          >
            {(
              [
                { id: "all", label: "All", count: counts.all },
                { id: "pending", label: "Pending", count: counts.pending },
                { id: "overdue", label: "Overdue", count: counts.overdue },
                { id: "paid", label: "Paid", count: counts.paid },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                    active
                      ? "bg-blue-600 dark:bg-blue-500 text-white shadow-xs"
                      : "bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800"
                  }`}
                >
                  {tab.label} ({tab.count})
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <select
              value={profileFilter}
              onChange={(e) => setProfileFilter(e.target.value)}
              aria-label="Filter by line profile"
              className="min-h-[40px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800/80 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="all">All Profiles</option>
              {availableProfiles.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setTaxOnly((prev) => !prev)}
              aria-pressed={taxOnly}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                taxOnly
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800"
              }`}
            >
              Tax Deductible
            </button>
          </div>
        </div>
      </div>

      {/* Chronological Bill List */}
      {filteredBills.length > 0 ? (
        <div className="bg-white dark:bg-[#131A26] rounded-3xl border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
          {filteredBills.map((bill) => {
            const effStatus = computeEffectiveStatus(bill);
            const converted = convertCurrency(
              bill.totalAmount,
              bill.currency,
              currency
            );
            const spike = resolveBillSpike(bill, bills);

            return (
              <button
                key={bill.id}
                type="button"
                onClick={() => onSelectBill(bill)}
                className="w-full min-h-[88px] px-4 py-4 md:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
              >
                <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                  <CarrierEmblem carrier={bill.carrier} />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display font-bold text-sm md:text-base text-slate-900 dark:text-slate-100 truncate">
                        {bill.carrier}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {bill.planName}
                      </span>
                      {bill.reminderEnabled && effStatus !== "paid" && (
                        <Bell
                          className="w-3.5 h-3.5 text-amber-500 shrink-0"
                          aria-label="Reminder active"
                        />
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {bill.profile || "Personal"}
                      </span>
                      {bill.taxDeductible && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-emerald-700 dark:text-emerald-400">
                            Tax Deductible
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>
                        {formatBillingCycleRange(
                          bill.billingCycleStart,
                          bill.billingCycleEnd
                        )}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {bill.dataUsedGb} GB · {bill.callMinutes} min · {bill.smsCount} SMS
                      </span>
                    </div>

                    {spike?.isSpike && spike.culpritLabel && (
                      <p className="text-xs font-medium text-orange-800 dark:text-orange-300">
                        Spike driver: {spike.culpritLabel} (+
                        {formatCurrency(
                          convertCurrency(
                            spike.culpritDelta,
                            bill.currency,
                            currency
                          ),
                          currency
                        )}
                        )
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2.5 md:gap-4 pl-13 sm:pl-0 shrink-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {spike?.isSpike && (
                      <SpikeWarningBadge
                        percentIncrease={spike.percentIncrease}
                        compact
                      />
                    )}
                    <StatusIndicator status={effStatus} compact />
                  </div>

                  <div className="text-right">
                    <p className="font-mono text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                      {formatCurrency(converted, currency)}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      Due {formatShortDate(bill.dueDate)}
                    </p>
                  </div>

                  <ChevronRight
                    className="w-4 h-4 text-slate-400 hidden sm:block shrink-0"
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="bg-white dark:bg-[#131A26] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-10 text-center space-y-3">
          <p className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            No matching bills found
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Try clearing your search query or adjusting the status, profile, and tax filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setStatusFilter("all");
              setProfileFilter("all");
              setTaxOnly(false);
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
          >
            Reset Filters
          </button>
        </div>
      )}

      {/* Subtle Local Storage Reset Footer Action */}
      <div className="flex justify-end pt-2">
        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Restore sample 6-month history</span>
          </button>
        ) : (
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-600 dark:text-slate-300">
              Replace current bills with sample history?
            </span>
            <button
              type="button"
              onClick={() => {
                onResetSampleData();
                setConfirmReset(false);
              }}
              className="min-h-[36px] px-3 py-1 rounded-lg bg-blue-600 text-white font-semibold"
            >
              Confirm
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="min-h-[36px] px-3 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
