import {
  BillStatus,
  CurrencyCode,
  MobileBill,
  SpikeAnalysis,
} from "../types/bill";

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

export function getPreviousCarrierBills(
  candidate: Pick<
    MobileBill,
    "id" | "carrier" | "profile" | "billingCycleEnd" | "dueDate"
  >,
  allBills: MobileBill[]
): MobileBill[] {
  const normalizedCarrier = candidate.carrier.trim().toLowerCase();
  if (!normalizedCarrier) return [];
  const candidateDate = candidate.billingCycleEnd || candidate.dueDate;

  const sameCarrierPrior = allBills
    .filter((b) => {
      if (b.id === candidate.id) return false;
      if (b.carrier.trim().toLowerCase() !== normalizedCarrier) return false;
      const bDate = b.billingCycleEnd || b.dueDate;
      return candidateDate ? bDate < candidateDate : true;
    })
    .sort((a, b) =>
      (b.billingCycleEnd || b.dueDate).localeCompare(
        a.billingCycleEnd || a.dueDate
      )
    );

  const sameProfilePrior = sameCarrierPrior.filter(
    (b) => (b.profile || "Personal") === (candidate.profile || "Personal")
  );

  return (sameProfilePrior.length > 0 ? sameProfilePrior : sameCarrierPrior).slice(
    0,
    3
  );
}

export function computeLocalSpikeAnalysis(
  candidate: Pick<
    MobileBill,
    | "id"
    | "carrier"
    | "profile"
    | "totalAmount"
    | "currency"
    | "billingCycleEnd"
    | "dueDate"
    | "lineItems"
  >,
  allBills: MobileBill[]
): SpikeAnalysis | null {
  const previous = getPreviousCarrierBills(candidate, allBills);
  if (previous.length === 0 || candidate.totalAmount <= 0) return null;

  const baselineTotal = previous.reduce(
    (sum, b) => sum + convertCurrency(b.totalAmount, b.currency, candidate.currency),
    0
  );
  const baselineAverage = baselineTotal / previous.length;
  if (baselineAverage <= 0) return null;

  const percentIncrease =
    ((candidate.totalAmount - baselineAverage) / baselineAverage) * 100;

  if (percentIncrease <= 15) {
    return {
      isSpike: false,
      percentIncrease: Number(percentIncrease.toFixed(1)),
      baselineAverage: Number(baselineAverage.toFixed(2)),
      previousBillCount: previous.length,
      culpritLabel: "",
      culpritAmount: 0,
      culpritDelta: 0,
      explanation: "",
      source: "local",
    };
  }

  let bestLabel = "";
  let bestAmount = 0;
  let bestDelta = -Infinity;

  for (const item of candidate.lineItems) {
    if (item.amount <= 0) continue;
    const itemLabelNorm = item.label.trim().toLowerCase();

    let matchingSum = 0;
    for (const prevBill of previous) {
      const match =
        prevBill.lineItems.find(
          (p) => p.label.trim().toLowerCase() === itemLabelNorm
        ) ??
        prevBill.lineItems.find(
          (p) => p.category === item.category && p.amount > 0
        );
      if (match) {
        matchingSum += convertCurrency(
          match.amount,
          prevBill.currency,
          candidate.currency
        );
      }
    }

    const prevAvgForItem = matchingSum / previous.length;
    const delta = item.amount - prevAvgForItem;
    if (delta > bestDelta) {
      bestDelta = delta;
      bestLabel = item.label;
      bestAmount = item.amount;
    }
  }

  if (!bestLabel && candidate.lineItems.length > 0) {
    const largest = [...candidate.lineItems].sort((a, b) => b.amount - a.amount)[0];
    bestLabel = largest.label;
    bestAmount = largest.amount;
    bestDelta = largest.amount;
  }

  const roundedPct = Number(percentIncrease.toFixed(1));
  const roundedDelta = Number(Math.max(0, bestDelta).toFixed(2));
  const explanation = bestLabel
    ? `Total is ${roundedPct}% above your ${previous.length}-month ${candidate.carrier} average (${formatCurrency(
        baselineAverage,
        candidate.currency
      )}), primarily driven by "${bestLabel}" (+${formatCurrency(
        roundedDelta,
        candidate.currency
      )}).`
    : `Total is ${roundedPct}% above your ${previous.length}-month ${candidate.carrier} average.`;

  return {
    isSpike: true,
    percentIncrease: roundedPct,
    baselineAverage: Number(baselineAverage.toFixed(2)),
    previousBillCount: previous.length,
    culpritLabel: bestLabel,
    culpritAmount: Number(bestAmount.toFixed(2)),
    culpritDelta: roundedDelta,
    explanation,
    source: "local",
  };
}

export function resolveBillSpike(
  bill: MobileBill,
  allBills: MobileBill[]
): SpikeAnalysis | null {
  if (bill.spikeAnalysis?.isSpike && bill.spikeAnalysis.source === "ai") {
    return bill.spikeAnalysis;
  }
  const computed = computeLocalSpikeAnalysis(bill, allBills);
  if (computed?.isSpike) return computed;
  return bill.spikeAnalysis?.isSpike ? bill.spikeAnalysis : null;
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
  displayCurrency: CurrencyCode,
  filenamePrefix = "billpulse-export"
): void {
  const headers = [
    "Carrier",
    "Plan",
    "Profile",
    "Tax Deductible",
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
    "Spike Warning",
    "Itemized Charges",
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
    const spikeInfo = bill.spikeAnalysis?.isSpike
      ? `+${bill.spikeAnalysis.percentIncrease}% (${bill.spikeAnalysis.culpritLabel})`
      : "No";
    const itemsSummary = bill.lineItems
      .map((li) => `${li.label}: ${li.amount.toFixed(2)}`)
      .join(" | ");

    return [
      bill.carrier,
      bill.planName,
      bill.profile || "Personal",
      bill.taxDeductible ? "Yes" : "No",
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
      spikeInfo,
      itemsSummary,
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
  link.setAttribute("download", `${filenamePrefix}-${getTodayIsoDate()}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
