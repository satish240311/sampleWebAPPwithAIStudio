import { BillStatus, CurrencyCode, MobileBill } from "../types/bill";

const CURRENCY_LOCALES: Record<CurrencyCode, string> = {
  USD: "en-US",
  EUR: "de-DE",
  GBP: "en-GB",
};

// Approximate relative FX rates purely for optional display currency switching
const FX_FROM_USD: Record<CurrencyCode, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
};

export function convertCurrency(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode
): number {
  if (from === to) return amount;
  const inUsd = amount / (FX_FROM_USD[from] || 1);
  return inUsd * (FX_FROM_USD[to] || 1);
}

export function formatCurrency(
  amount: number,
  currency: CurrencyCode = "USD"
): string {
  try {
    return new Intl.NumberFormat(CURRENCY_LOCALES[currency] || "en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseIsoDate(dateStr: string): Date | null {
  if (!dateStr) return null;
  const parts = dateStr.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

export function formatShortDate(dateStr: string): string {
  const parsed = parseIsoDate(dateStr);
  if (!parsed) return dateStr || "—";
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatBillingCycleRange(start: string, end: string): string {
  const s = parseIsoDate(start);
  const e = parseIsoDate(end);
  if (!s || !e) return start || end || "Custom cycle";
  const sStr = s.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const eStr = e.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return `${sStr} – ${eStr}`;
}

export function computeEffectiveStatus(bill: MobileBill): BillStatus {
  if (bill.status === "paid") return "paid";
  const due = parseIsoDate(bill.dueDate);
  if (!due) return "pending";
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (due.getTime() < today.getTime()) {
    return "overdue";
  }
  return "pending";
}

export interface CountdownInfo {
  label: string;
  daysDiff: number;
  urgency: "paid" | "overdue" | "soon" | "normal";
}

export function getDueCountdown(bill: MobileBill): CountdownInfo {
  const status = computeEffectiveStatus(bill);
  if (status === "paid") {
    return {
      label: bill.paidAt
        ? `Paid on ${formatShortDate(bill.paidAt)}`
        : "Settled in full",
      daysDiff: 0,
      urgency: "paid",
    };
  }

  const due = parseIsoDate(bill.dueDate);
  if (!due) {
    return { label: "No due date set", daysDiff: 0, urgency: "normal" };
  }

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round(
    (due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diffDays < 0) {
    const abs = Math.abs(diffDays);
    return {
      label: `Overdue by ${abs} ${abs === 1 ? "day" : "days"}`,
      daysDiff: diffDays,
      urgency: "overdue",
    };
  }
  if (diffDays === 0) {
    return { label: "Due today", daysDiff: 0, urgency: "soon" };
  }
  if (diffDays === 1) {
    return { label: "Due tomorrow", daysDiff: 1, urgency: "soon" };
  }
  if (diffDays <= 5) {
    return { label: `Due in ${diffDays} days`, daysDiff: diffDays, urgency: "soon" };
  }
  return { label: `Due in ${diffDays} days`, daysDiff: diffDays, urgency: "normal" };
}

export interface MonthSpendPoint {
  monthKey: string; // YYYY-MM
  shortLabel: string; // e.g. "Jul"
  fullLabel: string; // e.g. "Jul 2026"
  total: number;
  paidAmount: number;
  unpaidAmount: number;
  hasOverdue: boolean;
  bills: MobileBill[];
}

export function getSixMonthSpendData(
  bills: MobileBill[],
  displayCurrency: CurrencyCode
): MonthSpendPoint[] {
  const now = new Date();
  const points: MonthSpendPoint[] = [];

  for (let offset = 5; offset >= 0; offset--) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const year = d.getFullYear();
    const monthIdx = d.getMonth();
    const monthKey = `${year}-${String(monthIdx + 1).padStart(2, "0")}`;
    const shortLabel = d.toLocaleDateString("en-US", { month: "short" });
    const fullLabel = d.toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
    });

    const matchingBills = bills.filter((b) => {
      const refDate = b.billingCycleEnd || b.dueDate;
      return refDate.startsWith(monthKey);
    });

    let paidAmount = 0;
    let unpaidAmount = 0;
    let hasOverdue = false;

    for (const bill of matchingBills) {
      const converted = convertCurrency(
        bill.totalAmount,
        bill.currency,
        displayCurrency
      );
      const eff = computeEffectiveStatus(bill);
      if (eff === "paid") {
        paidAmount += converted;
      } else {
        unpaidAmount += converted;
        if (eff === "overdue") hasOverdue = true;
      }
    }

    points.push({
      monthKey,
      shortLabel,
      fullLabel,
      total: paidAmount + unpaidAmount,
      paidAmount,
      unpaidAmount,
      hasOverdue,
      bills: matchingBills,
    });
  }

  return points;
}

export function exportBillsToCsv(
  bills: MobileBill[],
  displayCurrency: CurrencyCode
): void {
  const headers = [
    "Carrier",
    "Plan",
    "Billing Period",
    "Cycle Start",
    "Cycle End",
    "Due Date",
    "Status",
    `Amount (${displayCurrency})`,
    "Original Amount",
    "Original Currency",
    "Data (GB)",
    "Call Minutes",
    "SMS",
    "Reminder Enabled",
    "Notes",
  ];

  const escapeCsv = (val: string | number | boolean): string => {
    const str = String(val ?? "");
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = bills.map((bill) => {
    const eff = computeEffectiveStatus(bill);
    const converted = convertCurrency(
      bill.totalAmount,
      bill.currency,
      displayCurrency
    );
    return [
      bill.carrier,
      bill.planName,
      bill.billingPeriodLabel,
      bill.billingCycleStart,
      bill.billingCycleEnd,
      bill.dueDate,
      eff.toUpperCase(),
      converted.toFixed(2),
      bill.totalAmount.toFixed(2),
      bill.currency,
      bill.dataUsedGb,
      bill.callMinutes,
      bill.smsCount,
      bill.reminderEnabled ? "Yes" : "No",
      bill.notes,
    ]
      .map(escapeCsv)
      .join(",");
  });

  const csvContent = [headers.join(","), ...rows].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", `billpulse-export-${getTodayIsoDate()}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
