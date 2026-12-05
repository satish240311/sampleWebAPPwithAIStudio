import { useEffect, useState } from "react";
import {
  Bell,
  BellOff,
  Check,
  Edit3,
  MessageSquare,
  Phone,
  RotateCcw,
  Trash2,
  TrendingUp,
  Wifi,
  X,
} from "lucide-react";
import { CurrencyCode, MobileBill } from "../types/bill";
import {
  computeEffectiveStatus,
  convertCurrency,
  formatBillingCycleRange,
  formatCurrency,
  formatShortDate,
  getDueCountdown,
  resolveBillSpike,
} from "../utils/formatters";
import {
  CarrierEmblem,
  SpikeWarningBadge,
  StatusIndicator,
} from "./StatusIndicator";

interface BillDetailSheetProps {
  bill: MobileBill | null;
  allBills: MobileBill[];
  currency: CurrencyCode;
  onClose: () => void;
  onTogglePaid: (billId: string) => void;
  onUpdateReminder: (
    billId: string,
    enabled: boolean,
    daysBefore: number
  ) => void;
  onUpdateMeta: (
    billId: string,
    patch: { profile?: string; taxDeductible?: boolean }
  ) => void;
  onEdit: (bill: MobileBill) => void;
  onDelete: (billId: string) => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  plan: "Plan",
  data: "Data",
  voice: "Voice",
  taxes: "Taxes & Fees",
  addons: "Add-ons",
  discount: "Discount",
};

export function BillDetailSheet({
  bill,
  allBills,
  currency,
  onClose,
  onTogglePaid,
  onUpdateReminder,
  onUpdateMeta,
  onEdit,
  onDelete,
}: BillDetailSheetProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notificationHint, setNotificationHint] = useState<string | null>(null);

  useEffect(() => {
    setConfirmDelete(false);
    setNotificationHint(null);
  }, [bill?.id]);

  useEffect(() => {
    if (!bill) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [bill, onClose]);

  if (!bill) return null;

  const effStatus = computeEffectiveStatus(bill);
  const countdown = getDueCountdown(bill);
  const convertedTotal = convertCurrency(
    bill.totalAmount,
    bill.currency,
    currency
  );
  const spike = resolveBillSpike(bill, allBills);

  async function handleReminderToggle() {
    const nextEnabled = !bill!.reminderEnabled;
    onUpdateReminder(bill!.id, nextEnabled, bill!.reminderDaysBefore);

    if (nextEnabled && typeof Notification !== "undefined") {
      try {
        if (Notification.permission === "default") {
          const perm = await Notification.requestPermission();
          if (perm === "granted") {
            setNotificationHint(
              `Reminder armed for ${bill!.reminderDaysBefore} ${
                bill!.reminderDaysBefore === 1 ? "day" : "days"
              } before due date.`
            );
          } else {
            setNotificationHint(
              "In-app due-date reminder enabled (browser notifications blocked)."
            );
          }
        } else if (Notification.permission === "granted") {
          setNotificationHint(
            `Reminder armed for ${bill!.reminderDaysBefore} ${
              bill!.reminderDaysBefore === 1 ? "day" : "days"
            } before due date.`
          );
        } else {
          setNotificationHint("In-app due-date reminder enabled.");
        }
      } catch {
        setNotificationHint("In-app due-date reminder enabled.");
      }
    } else {
      setNotificationHint(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bill-detail-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl max-h-[90vh] flex flex-col bg-white dark:bg-[#131A26] rounded-t-3xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile Drag Handle */}
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Sticky Sheet Header */}
        <div className="px-5 py-4 md:px-6 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <CarrierEmblem carrier={bill.carrier} size="lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="bill-detail-title"
                  className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 truncate"
                >
                  {bill.carrier}
                </h2>
                <StatusIndicator status={effStatus} compact />
                {spike?.isSpike && (
                  <SpikeWarningBadge
                    percentIncrease={spike.percentIncrease}
                    compact
                  />
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {bill.profile || "Personal"}
                {bill.taxDeductible ? " · Tax Deductible" : ""}
                <span className="mx-1.5" aria-hidden="true">·</span>
                {bill.planName} · {formatBillingCycleRange(bill.billingCycleStart, bill.billingCycleEnd)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close bill details"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5 md:px-6 space-y-6">
          {/* Spike Explanation Alert */}
          {spike?.isSpike && (
            <div className="p-4 rounded-2xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-900/70 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-orange-900 dark:text-orange-200">
                <TrendingUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  +{spike.percentIncrease.toFixed(1)}% above {spike.previousBillCount}-month {bill.carrier} average
                </span>
              </div>
              <p className="text-xs text-orange-800 dark:text-orange-300 leading-relaxed">
                {spike.explanation}
              </p>
            </div>
          )}

          {/* Amount & Due Date Summary */}
          <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total statement amount
              </p>
              <p className="font-display text-3xl md:text-4xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-1">
                {formatCurrency(convertedTotal, currency)}
              </p>
              {bill.currency !== currency && (
                <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
                  Original: {formatCurrency(bill.totalAmount, bill.currency)}
                </p>
              )}
            </div>

            <div className="text-left sm:text-right">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Due {formatShortDate(bill.dueDate)}
              </p>
              <p
                className={`text-sm font-semibold mt-0.5 ${
                  countdown.urgency === "overdue"
                    ? "text-rose-600 dark:text-rose-400"
                    : countdown.urgency === "soon"
                      ? "text-amber-700 dark:text-amber-400"
                      : countdown.urgency === "paid"
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-slate-800 dark:text-slate-200"
                }`}
              >
                {countdown.label}
              </p>
            </div>
          </div>

          {/* Profile & Tax Tagging Quick Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              {(["Personal", "Work", "Family"] as const).map((p) => {
                const active = (bill.profile || "Personal") === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => onUpdateMeta(bill.id, { profile: p })}
                    className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-semibold transition-colors ${
                      active
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() =>
                onUpdateMeta(bill.id, { taxDeductible: !bill.taxDeductible })
              }
              aria-pressed={bill.taxDeductible}
              className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                bill.taxDeductible
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              }`}
            >
              {bill.taxDeductible && (
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>Tax Deductible</span>
            </button>
          </div>

          {/* Usage Breakdown */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Usage Breakdown
            </h3>
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <Wifi className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  <span>Data</span>
                </div>
                <p className="font-mono text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-1">
                  {bill.dataUsedGb} GB
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <Phone className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <span>Voice</span>
                </div>
                <p className="font-mono text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-1">
                  {bill.callMinutes} min
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <MessageSquare className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  <span>SMS</span>
                </div>
                <p className="font-mono text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-1">
                  {bill.smsCount}
                </p>
              </div>
            </div>
          </div>

          {/* Itemized Charges */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Itemized Charges
            </h3>
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
              {bill.lineItems.map((item) => {
                const itemConverted = convertCurrency(
                  item.amount,
                  bill.currency,
                  currency
                );
                const isSpikeCulprit =
                  Boolean(spike?.isSpike) &&
                  Boolean(spike?.culpritLabel) &&
                  item.label.trim().toLowerCase() ===
                    spike!.culpritLabel.trim().toLowerCase();

                return (
                  <div
                    key={item.id}
                    className={`px-4 py-3 flex items-center justify-between gap-3 ${
                      isSpikeCulprit
                        ? "bg-orange-50/80 dark:bg-orange-950/35"
                        : ""
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {item.label}
                        </p>
                        {isSpikeCulprit && (
                          <span className="text-[11px] font-semibold text-orange-800 dark:text-orange-300 shrink-0">
                            Spike Cause
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {CATEGORY_LABELS[item.category] ?? "Charge"}
                      </p>
                    </div>
                    <span
                      className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
                        isSpikeCulprit
                          ? "text-orange-800 dark:text-orange-300"
                          : item.amount < 0
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-slate-900 dark:text-slate-100"
                      }`}
                    >
                      {formatCurrency(itemConverted, currency)}
                    </span>
                  </div>
                );
              })}
              <div className="px-4 py-3 bg-slate-50/80 dark:bg-slate-900/50 flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Total Due
                </span>
                <span className="font-mono text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {formatCurrency(convertedTotal, currency)}
                </span>
              </div>
            </div>
          </div>

          {/* Due-Date Reminder Control */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {bill.reminderEnabled ? (
                  <Bell className="w-4 h-4 text-amber-500 shrink-0" aria-hidden="true" />
                ) : (
                  <BellOff className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                )}
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Due-Date Notification Reminder
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {bill.reminderEnabled
                      ? `Remind ${
                          bill.reminderDaysBefore === 0
                            ? "on due date"
                            : `${bill.reminderDaysBefore} ${
                                bill.reminderDaysBefore === 1 ? "day" : "days"
                              } before`
                        }`
                      : "Reminder turned off"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={bill.reminderEnabled}
                aria-label="Toggle due-date notification reminder"
                onClick={handleReminderToggle}
                className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                  bill.reminderEnabled
                    ? "bg-blue-600 dark:bg-blue-500"
                    : "bg-slate-300 dark:bg-slate-700"
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                    bill.reminderEnabled ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>

            {bill.reminderEnabled && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {[
                  { days: 0, label: "On due date" },
                  { days: 1, label: "1 day before" },
                  { days: 3, label: "3 days before" },
                  { days: 7, label: "7 days before" },
                ].map((opt) => (
                  <button
                    key={opt.days}
                    type="button"
                    onClick={() =>
                      onUpdateReminder(bill.id, true, opt.days)
                    }
                    className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-medium transition-colors ${
                      bill.reminderDaysBefore === opt.days
                        ? "bg-blue-600 text-white"
                        : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {notificationHint && (
              <p className="text-xs text-blue-700 dark:text-blue-400">
                {notificationHint}
              </p>
            )}
          </div>

          {bill.notes && (
            <div className="space-y-1">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Notes
              </h3>
              <p className="text-sm text-slate-700 dark:text-slate-300">
                {bill.notes}
              </p>
            </div>
          )}
        </div>

        {/* Sticky Sheet Footer Actions */}
        <div className="px-5 py-4 md:px-6 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-[#131A26] pb-safe">
          {!confirmDelete ? (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onTogglePaid(bill.id)}
                className={`flex-1 min-h-[48px] px-4 py-2.5 rounded-2xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                  effStatus === "paid"
                    ? "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100"
                    : "bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 text-white shadow-sm"
                }`}
              >
                {effStatus === "paid" ? (
                  <>
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    <span>Mark as Pending</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>Mark as Paid</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onEdit(bill)}
                aria-label="Edit bill"
                className="min-w-[48px] min-h-[48px] px-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 text-sm font-semibold transition-colors"
              >
                <Edit3 className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">Edit</span>
              </button>

              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                aria-label="Delete bill"
                className="min-w-[48px] min-h-[48px] rounded-2xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-950/70 text-rose-600 dark:text-rose-400 inline-flex items-center justify-center transition-colors"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-rose-700 dark:text-rose-300">
                Delete this bill record?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="min-h-[44px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(bill.id)}
                  className="min-h-[44px] px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-semibold text-white"
                >
                  Delete
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
