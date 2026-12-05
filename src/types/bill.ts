export type BillStatus = "paid" | "pending" | "overdue";

export type ChargeCategory =
  | "plan"
  | "data"
  | "voice"
  | "taxes"
  | "addons"
  | "discount";

export type CurrencyCode = "USD" | "EUR" | "GBP";

export type AppTab = "dashboard" | "bills" | "add";

export type BillProfile = "Personal" | "Work" | "Family" | (string & {});

export interface SpikeAnalysis {
  isSpike: boolean;
  percentIncrease: number;
  baselineAverage: number;
  previousBillCount: number;
  culpritLabel: string;
  culpritAmount: number;
  culpritDelta: number;
  explanation: string;
  source: "ai" | "local";
}

export interface BillLineItem {
  id: string;
  label: string;
  category: ChargeCategory;
  amount: number;
}

export interface MobileBill {
  id: string;
  carrier: string;
  planName: string;
  profile: BillProfile;
  taxDeductible: boolean;
  totalAmount: number;
  currency: CurrencyCode;
  dueDate: string; // YYYY-MM-DD
  billingCycleStart: string; // YYYY-MM-DD
  billingCycleEnd: string; // YYYY-MM-DD
  billingPeriodLabel: string; // e.g. "Dec 2026"
  status: BillStatus;
  paidAt?: string; // ISO date string YYYY-MM-DD
  dataUsedGb: number;
  callMinutes: number;
  smsCount: number;
  lineItems: BillLineItem[];
  reminderEnabled: boolean;
  reminderDaysBefore: number;
  notes: string;
  scannedSourceName?: string;
  spikeAnalysis?: SpikeAnalysis;
  createdAt: string;
}

export interface ScannedBillDraft {
  carrier: string;
  planName: string;
  profile?: BillProfile;
  taxDeductible?: boolean;
  totalAmount: number;
  currency: CurrencyCode;
  dueDate: string;
  billingCycleStart: string;
  billingCycleEnd: string;
  billingPeriodLabel: string;
  dataUsedGb: number;
  callMinutes: number;
  smsCount: number;
  lineItems: Omit<BillLineItem, "id">[];
  notes: string;
}

export interface AiChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: string;
}
