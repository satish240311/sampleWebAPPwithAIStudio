import { useEffect, useMemo, useState } from "react";
import { Download, FileSpreadsheet, X } from "lucide-react";
import { BillStatus, CurrencyCode, MobileBill } from "../types/bill";
import {
  computeEffectiveStatus,
  convertCurrency,
  exportBillsToCsv,
  formatCurrency,
  getTodayIsoDate,
} from "../utils/formatters";

interface ExportCenterModalProps {
  open: boolean;
  onClose: () => void;
  bills: MobileBill[];
  currency: CurrencyCode;
  onExportComplete: (exportedCount: number) => void;
}

type TaxFilter = "all" | "deductible" | "personal";
type StatusFilter = "all" | BillStatus;

function subtractMonthsIso(months: number): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() - months, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(d.getDate()).padStart(2, "0")}`;
}

export function ExportCenterModal({
  open,
  onClose,
  bills,
  currency,
  onExportComplete,
}: ExportCenterModalProps) {
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [taxFilter, setTaxFilter] = useState<TaxFilter>("all");
  const [profileFilter, setProfileFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const availableProfiles = useMemo(() => {
    const set = new Set<string>(["Personal", "Work", "Family"]);
    for (const b of bills) {
      if (b.profile) set.add(b.profile);
    }
    return Array.from(set);
  }, [bills]);

  const matchingBills = useMemo(() => {
    return bills
      .filter((bill) => {
        const refDate = bill.billingCycleEnd || bill.dueDate;
        if (fromDate && refDate < fromDate) return false;
        if (toDate && refDate > toDate) return false;
        if (taxFilter === "deductible" && !bill.taxDeductible) return false;
        if (taxFilter === "personal" && bill.taxDeductible) return false;
        if (
          profileFilter !== "all" &&
          (bill.profile || "Personal") !== profileFilter
        ) {
          return false;
        }
        if (
          statusFilter !== "all" &&
          computeEffectiveStatus(bill) !== statusFilter
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) =>
        (b.billingCycleEnd || b.dueDate).localeCompare(
          a.billingCycleEnd || a.dueDate
        )
      );
  }, [bills, fromDate, toDate, taxFilter, profileFilter, statusFilter]);

  const matchingTotal = useMemo(
    () =>
      matchingBills.reduce(
        (sum, b) => sum + convertCurrency(b.totalAmount, b.currency, currency),
        0
      ),
    [matchingBills, currency]
  );

  if (!open) return null;

  function applyPreset(preset: "all" | "3m" | "6m" | "ytd") {
    const today = getTodayIsoDate();
    if (preset === "all") {
      setFromDate("");
      setToDate("");
    } else if (preset === "3m") {
      setFromDate(subtractMonthsIso(2));
      setToDate(today);
    } else if (preset === "6m") {
      setFromDate(subtractMonthsIso(5));
      setToDate(today);
    } else {
      const year = new Date().getFullYear();
      setFromDate(`${year}-01-01`);
      setToDate(today);
    }
  }

  function handleExport() {
    if (matchingBills.length === 0) return;
    const suffixParts = ["billpulse"];
    if (taxFilter === "deductible") suffixParts.push("tax-deductible");
    if (profileFilter !== "all") {
      suffixParts.push(profileFilter.toLowerCase().replace(/\s+/g, "-"));
    }
    exportBillsToCsv(matchingBills, currency, suffixParts.join("-"));
    onExportComplete(matchingBills.length);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-center-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90vh] flex flex-col bg-white dark:bg-[#131A26] rounded-t-3xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Header */}
        <div className="px-5 py-4 md:px-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="export-center-title"
                className="font-display text-base font-bold text-slate-900 dark:text-slate-100"
              >
                Export Center
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Filter by date range, profile, or tax tag for CSV reporting.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Export Center"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 md:px-6 space-y-5">
          {/* Date Range */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Date Range
              </span>
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "3m", label: "3M" },
                    { id: "6m", label: "6M" },
                    { id: "ytd", label: "YTD" },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p.id)}
                    className="min-h-[30px] px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="exportFrom"
                  className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1"
                >
                  From Date
                </label>
                <input
                  id="exportFrom"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label
                  htmlFor="exportTo"
                  className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1"
                >
                  To Date
                </label>
                <input
                  id="exportTo"
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Tax Tag Filter */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Tax Deductible Tag
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "all", label: "All Bills" },
                  { id: "deductible", label: "Tax Deductible" },
                  { id: "personal", label: "Non-Deductible" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTaxFilter(opt.id)}
                  className={`min-h-[42px] px-2.5 rounded-xl text-xs font-semibold transition-colors ${
                    taxFilter === opt.id
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Profile & Status */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="exportProfile"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Line Profile
              </label>
              <select
                id="exportProfile"
                value={profileFilter}
                onChange={(e) => setProfileFilter(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="all">All Profiles</option>
                {availableProfiles.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="exportStatus"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Payment Status
              </label>
              <select
                id="exportStatus"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as StatusFilter)
                }
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="all">All Statuses</option>
                <option value="paid">Paid</option>
                <option value="pending">Pending</option>
                <option value="overdue">Overdue</option>
              </select>
            </div>
          </div>

          {/* Preview Summary */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {matchingBills.length}{" "}
                {matchingBills.length === 1 ? "bill" : "bills"} ready to export
              </span>
              <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                {formatCurrency(matchingTotal, currency)}
              </span>
            </div>
            {matchingBills.length > 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Includes:{" "}
                {matchingBills
                  .slice(0, 3)
                  .map((b) => `${b.carrier} (${b.billingPeriodLabel || b.dueDate})`)
                  .join(", ")}
                {matchingBills.length > 3
                  ? ` +${matchingBills.length - 3} more`
                  : ""}
              </p>
            ) : (
              <p className="text-xs text-amber-700 dark:text-amber-400">
                No bills match the selected filters. Adjust date range or tags.
              </p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-4 md:px-6 border-t border-slate-100 dark:border-slate-800 flex items-center gap-3 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] px-5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-300"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={matchingBills.length === 0}
            className="flex-1 min-h-[48px] px-5 rounded-2xl bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 disabled:opacity-40 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Download CSV Report</span>
          </button>
        </div>
      </div>
    </div>
  );
}
