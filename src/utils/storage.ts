import { CurrencyCode, MobileBill } from "../types/bill";

const BILLS_STORAGE_KEY = "billpulse_bills_v1";
const THEME_STORAGE_KEY = "billpulse_theme_v1";
const CURRENCY_STORAGE_KEY = "billpulse_currency_v1";

const memoryStorage = new Map<string, string>();

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return memoryStorage.get(key) ?? null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    memoryStorage.set(key, value);
  }
}

function addDays(base: Date, days: number): string {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function monthBounds(monthsAgo: number): {
  start: string;
  end: string;
  due: string;
  label: string;
} {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth() - monthsAgo, 1);
  const last = new Date(now.getFullYear(), now.getMonth() - monthsAgo + 1, 0);
  const dueDate = new Date(now.getFullYear(), now.getMonth() - monthsAgo, 25);

  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;

  const label = first.toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });

  return {
    start: fmt(first),
    end: fmt(last),
    due: fmt(dueDate),
    label,
  };
}

export function createInitialSeedBills(): MobileBill[] {
  const now = new Date();
  const m0 = monthBounds(0);
  const m1 = monthBounds(1);
  const m2 = monthBounds(2);
  const m3 = monthBounds(3);
  const m4 = monthBounds(4);
  const m5 = monthBounds(5);

  const currentDue = addDays(now, 4);
  const overdueDue = addDays(now, -2);

  return [
    {
      id: "bill-dec-primary",
      carrier: "Verizon Wireless",
      planName: "Unlimited Plus 5G",
      profile: "Personal",
      taxDeductible: false,
      totalAmount: 84.5,
      currency: "USD",
      dueDate: currentDue,
      billingCycleStart: m0.start,
      billingCycleEnd: m0.end,
      billingPeriodLabel: m0.label,
      status: "pending",
      dataUsedGb: 46.8,
      callMinutes: 312,
      smsCount: 148,
      lineItems: [
        { id: "li-1", label: "Unlimited Plus Plan", category: "plan", amount: 80.0 },
        { id: "li-2", label: "5G Ultra Wideband Access", category: "data", amount: 5.0 },
        { id: "li-3", label: "AutoPay & Paperless Credit", category: "discount", amount: -10.0 },
        { id: "li-4", label: "Federal & State Regulatory Fees", category: "taxes", amount: 9.5 },
      ],
      reminderEnabled: true,
      reminderDaysBefore: 3,
      notes: "Includes 30 GB mobile hotspot allowance. AutoPay discount applied.",
      createdAt: new Date(now.getTime() - 86400000 * 2).toISOString(),
    },
    {
      id: "bill-dec-work",
      carrier: "AT&T",
      planName: "DataConnect 25GB eSIM",
      profile: "Work",
      taxDeductible: true,
      totalAmount: 36.2,
      currency: "USD",
      dueDate: overdueDue,
      billingCycleStart: m0.start,
      billingCycleEnd: m0.end,
      billingPeriodLabel: m0.label,
      status: "overdue",
      dataUsedGb: 18.4,
      callMinutes: 45,
      smsCount: 22,
      lineItems: [
        { id: "li-w1", label: "DataConnect 25GB Monthly", category: "data", amount: 30.0 },
        { id: "li-w2", label: "Taxes & Surcharges", category: "taxes", amount: 6.2 },
      ],
      reminderEnabled: true,
      reminderDaysBefore: 1,
      notes: "Secondary work tablet & backup data line.",
      createdAt: new Date(now.getTime() - 86400000 * 8).toISOString(),
    },
    {
      id: "bill-m1",
      carrier: "Verizon Wireless",
      planName: "Unlimited Plus 5G",
      profile: "Personal",
      taxDeductible: false,
      totalAmount: 84.5,
      currency: "USD",
      dueDate: m1.due,
      billingCycleStart: m1.start,
      billingCycleEnd: m1.end,
      billingPeriodLabel: m1.label,
      status: "paid",
      paidAt: m1.due,
      dataUsedGb: 39.2,
      callMinutes: 274,
      smsCount: 119,
      lineItems: [
        { id: "li-m1-1", label: "Unlimited Plus Plan", category: "plan", amount: 80.0 },
        { id: "li-m1-2", label: "5G Ultra Wideband Access", category: "data", amount: 5.0 },
        { id: "li-m1-3", label: "AutoPay & Paperless Credit", category: "discount", amount: -10.0 },
        { id: "li-m1-4", label: "Regulatory Taxes & Fees", category: "taxes", amount: 9.5 },
      ],
      reminderEnabled: false,
      reminderDaysBefore: 3,
      notes: "Paid via Visa ending 4821.",
      createdAt: new Date(now.getTime() - 86400000 * 32).toISOString(),
    },
    {
      id: "bill-m2",
      carrier: "Verizon Wireless",
      planName: "Unlimited Plus 5G",
      profile: "Personal",
      taxDeductible: false,
      totalAmount: 98.5,
      currency: "USD",
      dueDate: m2.due,
      billingCycleStart: m2.start,
      billingCycleEnd: m2.end,
      billingPeriodLabel: m2.label,
      status: "paid",
      paidAt: m2.due,
      dataUsedGb: 54.1,
      callMinutes: 340,
      smsCount: 164,
      lineItems: [
        { id: "li-m2-1", label: "Unlimited Plus Plan", category: "plan", amount: 80.0 },
        { id: "li-m2-2", label: "International TravelPass (1 Day)", category: "addons", amount: 14.0 },
        { id: "li-m2-3", label: "5G Ultra Wideband Access", category: "data", amount: 5.0 },
        { id: "li-m2-4", label: "AutoPay & Paperless Credit", category: "discount", amount: -10.0 },
        { id: "li-m2-5", label: "Regulatory Taxes & Fees", category: "taxes", amount: 9.5 },
      ],
      reminderEnabled: false,
      reminderDaysBefore: 3,
      notes: "Includes 1-day international roaming TravelPass.",
      createdAt: new Date(now.getTime() - 86400000 * 62).toISOString(),
    },
    {
      id: "bill-m3",
      carrier: "Verizon Wireless",
      planName: "Unlimited Plus 5G",
      profile: "Personal",
      taxDeductible: false,
      totalAmount: 82.9,
      currency: "USD",
      dueDate: m3.due,
      billingCycleStart: m3.start,
      billingCycleEnd: m3.end,
      billingPeriodLabel: m3.label,
      status: "paid",
      paidAt: m3.due,
      dataUsedGb: 33.7,
      callMinutes: 215,
      smsCount: 98,
      lineItems: [
        { id: "li-m3-1", label: "Unlimited Plus Plan", category: "plan", amount: 80.0 },
        { id: "li-m3-2", label: "AutoPay & Paperless Credit", category: "discount", amount: -10.0 },
        { id: "li-m3-3", label: "Taxes & Regulatory Recovery", category: "taxes", amount: 12.9 },
      ],
      reminderEnabled: false,
      reminderDaysBefore: 3,
      notes: "Standard monthly cycle.",
      createdAt: new Date(now.getTime() - 86400000 * 92).toISOString(),
    },
    {
      id: "bill-m4",
      carrier: "T-Mobile",
      planName: "Go5G Next",
      profile: "Family",
      taxDeductible: false,
      totalAmount: 76.0,
      currency: "USD",
      dueDate: m4.due,
      billingCycleStart: m4.start,
      billingCycleEnd: m4.end,
      billingPeriodLabel: m4.label,
      status: "paid",
      paidAt: m4.due,
      dataUsedGb: 41.0,
      callMinutes: 288,
      smsCount: 132,
      lineItems: [
        { id: "li-m4-1", label: "Go5G Next Plan (Taxes Included)", category: "plan", amount: 81.0 },
        { id: "li-m4-2", label: "AutoPay Discount", category: "discount", amount: -5.0 },
      ],
      reminderEnabled: false,
      reminderDaysBefore: 3,
      notes: "Family shared line prior to upgrade.",
      createdAt: new Date(now.getTime() - 86400000 * 122).toISOString(),
    },
    {
      id: "bill-m5",
      carrier: "T-Mobile",
      planName: "Go5G Next",
      profile: "Family",
      taxDeductible: false,
      totalAmount: 89.4,
      currency: "USD",
      dueDate: m5.due,
      billingCycleStart: m5.start,
      billingCycleEnd: m5.end,
      billingPeriodLabel: m5.label,
      status: "paid",
      paidAt: m5.due,
      dataUsedGb: 49.5,
      callMinutes: 305,
      smsCount: 155,
      lineItems: [
        { id: "li-m5-1", label: "Go5G Next Plan (Taxes Included)", category: "plan", amount: 81.0 },
        { id: "li-m5-2", label: "In-Flight Wi-Fi Pass", category: "addons", amount: 13.4 },
        { id: "li-m5-3", label: "AutoPay Discount", category: "discount", amount: -5.0 },
      ],
      reminderEnabled: false,
      reminderDaysBefore: 3,
      notes: "Summer travel billing period.",
      createdAt: new Date(now.getTime() - 86400000 * 152).toISOString(),
    },
  ];
}

function normalizeBill(raw: Partial<MobileBill>): MobileBill {
  return {
    id: raw.id || `bill-${Date.now()}`,
    carrier: raw.carrier || "Mobile Carrier",
    planName: raw.planName || "Mobile Plan",
    profile: raw.profile || "Personal",
    taxDeductible: Boolean(raw.taxDeductible),
    totalAmount: Number(raw.totalAmount) || 0,
    currency: raw.currency || "USD",
    dueDate: raw.dueDate || "",
    billingCycleStart: raw.billingCycleStart || raw.dueDate || "",
    billingCycleEnd: raw.billingCycleEnd || raw.dueDate || "",
    billingPeriodLabel: raw.billingPeriodLabel || "",
    status: raw.status || "pending",
    paidAt: raw.paidAt,
    dataUsedGb: Number(raw.dataUsedGb) || 0,
    callMinutes: Number(raw.callMinutes) || 0,
    smsCount: Number(raw.smsCount) || 0,
    lineItems: Array.isArray(raw.lineItems) ? raw.lineItems : [],
    reminderEnabled: Boolean(raw.reminderEnabled),
    reminderDaysBefore: Number(raw.reminderDaysBefore ?? 3),
    notes: raw.notes || "",
    scannedSourceName: raw.scannedSourceName,
    spikeAnalysis: raw.spikeAnalysis,
    createdAt: raw.createdAt || new Date().toISOString(),
  };
}

export function loadBills(): MobileBill[] {
  const raw = safeGet(BILLS_STORAGE_KEY);
  if (!raw) {
    const seed = createInitialSeedBills();
    safeSet(BILLS_STORAGE_KEY, JSON.stringify(seed));
    return seed;
  }
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map((b) => normalizeBill(b as Partial<MobileBill>));
    }
  } catch {
    // Fall back to seed if corrupted
  }
  const seed = createInitialSeedBills();
  safeSet(BILLS_STORAGE_KEY, JSON.stringify(seed));
  return seed;
}

export function saveBills(bills: MobileBill[]): void {
  safeSet(BILLS_STORAGE_KEY, JSON.stringify(bills));
}

export function loadTheme(): "light" | "dark" {
  const saved = safeGet(THEME_STORAGE_KEY);
  if (saved === "dark" || saved === "light") return saved;
  if (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-color-scheme: dark)").matches
  ) {
    return "dark";
  }
  return "light";
}

export function saveTheme(theme: "light" | "dark"): void {
  safeSet(THEME_STORAGE_KEY, theme);
}

export function loadCurrency(): CurrencyCode {
  const saved = safeGet(CURRENCY_STORAGE_KEY);
  if (saved === "USD" || saved === "EUR" || saved === "GBP") return saved;
  return "USD";
}

export function saveCurrency(currency: CurrencyCode): void {
  safeSet(CURRENCY_STORAGE_KEY, currency);
}
