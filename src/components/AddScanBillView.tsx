import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Bell,
  Camera,
  CheckCircle2,
  FileText,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
} from "lucide-react";
import {
  BillLineItem,
  BillProfile,
  BillStatus,
  ChargeCategory,
  CurrencyCode,
  MobileBill,
  ScannedBillDraft,
  SpikeAnalysis,
} from "../types/bill";
import {
  computeLocalSpikeAnalysis,
  formatCurrency,
  getPreviousCarrierBills,
  getTodayIsoDate,
} from "../utils/formatters";

interface AddScanBillViewProps {
  defaultCurrency: CurrencyCode;
  existingBills: MobileBill[];
  editingBill: MobileBill | null;
  onSaveBill: (bill: MobileBill) => void;
  onCancel: () => void;
}

const POPULAR_CARRIERS = [
  "Verizon Wireless",
  "T-Mobile",
  "AT&T",
  "Mint Mobile",
  "Vodafone",
  "Google Fi",
];

const PROFILE_PRESETS: BillProfile[] = ["Personal", "Work", "Family"];

const CATEGORIES: Array<{ value: ChargeCategory; label: string }> = [
  { value: "plan", label: "Base Plan" },
  { value: "data", label: "Data" },
  { value: "voice", label: "Voice" },
  { value: "addons", label: "Add-ons" },
  { value: "taxes", label: "Taxes & Fees" },
  { value: "discount", label: "Discount / Credit" },
];

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIdx = result.indexOf(",");
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error("Could not read selected file."));
    reader.readAsDataURL(file);
  });
}

function defaultCycleDates(): {
  start: string;
  end: string;
  due: string;
  label: string;
} {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const due = new Date(
    now.getFullYear(),
    now.getMonth(),
    Math.min(28, now.getDate() + 10)
  );
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;

  return {
    start: fmt(first),
    end: fmt(last),
    due: fmt(due),
    label: first.toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
    }),
  };
}

export function AddScanBillView({
  defaultCurrency,
  existingBills,
  editingBill,
  onSaveBill,
  onCancel,
}: AddScanBillViewProps) {
  const defaults = defaultCycleDates();

  const [carrier, setCarrier] = useState(editingBill?.carrier ?? "");
  const [planName, setPlanName] = useState(
    editingBill?.planName ?? "Unlimited 5G"
  );
  const [profile, setProfile] = useState<string>(
    editingBill?.profile ?? "Personal"
  );
  const [taxDeductible, setTaxDeductible] = useState<boolean>(
    editingBill?.taxDeductible ?? false
  );
  const [totalAmount, setTotalAmount] = useState(
    editingBill ? String(editingBill.totalAmount) : ""
  );
  const [currency, setCurrency] = useState<CurrencyCode>(
    editingBill?.currency ?? defaultCurrency
  );
  const [dueDate, setDueDate] = useState(editingBill?.dueDate ?? defaults.due);
  const [billingCycleStart, setBillingCycleStart] = useState(
    editingBill?.billingCycleStart ?? defaults.start
  );
  const [billingCycleEnd, setBillingCycleEnd] = useState(
    editingBill?.billingCycleEnd ?? defaults.end
  );
  const [billingPeriodLabel, setBillingPeriodLabel] = useState(
    editingBill?.billingPeriodLabel ?? defaults.label
  );
  const [status, setStatus] = useState<BillStatus>(
    editingBill?.status === "paid" ? "paid" : "pending"
  );
  const [dataUsedGb, setDataUsedGb] = useState(
    editingBill ? String(editingBill.dataUsedGb) : "25"
  );
  const [callMinutes, setCallMinutes] = useState(
    editingBill ? String(editingBill.callMinutes) : "180"
  );
  const [smsCount, setSmsCount] = useState(
    editingBill ? String(editingBill.smsCount) : "60"
  );
  const [reminderEnabled, setReminderEnabled] = useState(
    editingBill?.reminderEnabled ?? true
  );
  const [reminderDaysBefore, setReminderDaysBefore] = useState(
    editingBill?.reminderDaysBefore ?? 3
  );
  const [notes, setNotes] = useState(editingBill?.notes ?? "");
  const [scannedSourceName, setScannedSourceName] = useState(
    editingBill?.scannedSourceName ?? ""
  );
  const [lineItems, setLineItems] = useState<BillLineItem[]>(
    editingBill?.lineItems ?? [
      {
        id: `li-${Date.now()}`,
        label: "Monthly Wireless Plan",
        category: "plan",
        amount: 0,
      },
    ]
  );

  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanSuccess, setScanSuccess] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewType, setPreviewType] = useState<"image" | "pdf" | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [aiSpikeAnalysis, setAiSpikeAnalysis] = useState<SpikeAnalysis | null>(
    editingBill?.spikeAnalysis ?? null
  );
  const [isAnalyzingSpike, setIsAnalyzingSpike] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const candidateForComparison = useMemo(
    () => ({
      id: editingBill?.id ?? "__draft__",
      carrier: carrier.trim(),
      profile: profile || "Personal",
      totalAmount: Number(totalAmount) || 0,
      currency,
      billingCycleEnd: billingCycleEnd || dueDate,
      dueDate,
      lineItems,
    }),
    [
      editingBill?.id,
      carrier,
      profile,
      totalAmount,
      currency,
      billingCycleEnd,
      dueDate,
      lineItems,
    ]
  );

  const localSpikeAnalysis = useMemo(
    () => computeLocalSpikeAnalysis(candidateForComparison, existingBills),
    [candidateForComparison, existingBills]
  );

  const activeSpike =
    aiSpikeAnalysis?.isSpike && localSpikeAnalysis?.isSpike
      ? aiSpikeAnalysis
      : localSpikeAnalysis;

  // Clear stale AI spike explanation when user changes numbers significantly
  useEffect(() => {
    if (!localSpikeAnalysis?.isSpike) {
      setAiSpikeAnalysis(null);
    }
  }, [localSpikeAnalysis?.isSpike]);

  async function runAiSpikeAudit(overrideCandidate?: typeof candidateForComparison) {
    const target = overrideCandidate ?? candidateForComparison;
    const prevBills = getPreviousCarrierBills(target, existingBills);
    if (prevBills.length === 0 || target.totalAmount <= 0) return;

    setIsAnalyzingSpike(true);
    try {
      const res = await fetch("/api/analyze-spike", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bill: target,
          previousBills: prevBills,
        }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.analysis) {
        setAiSpikeAnalysis(data.analysis as SpikeAnalysis);
      }
    } catch {
      // Deterministic local spike analysis stays active
    } finally {
      setIsAnalyzingSpike(false);
    }
  }

  async function processScannedFile(file: File) {
    setScanError(null);
    setScanSuccess(null);
    setFormError(null);

    if (file.size > 12 * 1024 * 1024) {
      setScanError(
        "File exceeds 12 MB limit. Please choose a smaller PDF or image."
      );
      return;
    }

    if (file.type === "application/pdf") {
      setPreviewType("pdf");
      setPreviewUrl(null);
    } else if (file.type.startsWith("image/")) {
      setPreviewType("image");
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setScanError(
        "Unsupported file format. Please upload a PDF or image (PNG, JPG, WEBP)."
      );
      return;
    }

    setIsScanning(true);
    try {
      const base64Data = await fileToBase64(file);
      const res = await fetch("/api/scan-bill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          base64Data,
          mimeType: file.type || "image/jpeg",
          fileName: file.name,
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        throw new Error(
          payload.error || "Unable to extract details from this bill."
        );
      }

      const draft = payload.extracted as ScannedBillDraft;
      const nextCarrier = draft.carrier || carrier;
      const nextProfile = draft.profile || profile;
      const nextCurrency =
        draft.currency === "USD" ||
        draft.currency === "EUR" ||
        draft.currency === "GBP"
          ? draft.currency
          : currency;
      const nextTotal =
        typeof draft.totalAmount === "number" && draft.totalAmount > 0
          ? draft.totalAmount
          : Number(totalAmount) || 0;
      const nextDueDate = draft.dueDate || dueDate;
      const nextCycleEnd = draft.billingCycleEnd || billingCycleEnd;
      const nextItems: BillLineItem[] =
        Array.isArray(draft.lineItems) && draft.lineItems.length > 0
          ? draft.lineItems.map((item, idx) => ({
              id: `scan-li-${Date.now()}-${idx}`,
              label: item.label || "Charge",
              category: (
                ["plan", "data", "voice", "taxes", "addons", "discount"].includes(
                  item.category
                )
                  ? item.category
                  : "plan"
              ) as ChargeCategory,
              amount: Number(item.amount) || 0,
            }))
          : lineItems;

      if (draft.carrier) setCarrier(draft.carrier);
      if (draft.planName) setPlanName(draft.planName);
      if (draft.profile) setProfile(draft.profile);
      if (typeof draft.taxDeductible === "boolean") {
        setTaxDeductible(draft.taxDeductible);
      }
      if (typeof draft.totalAmount === "number" && draft.totalAmount > 0) {
        setTotalAmount(draft.totalAmount.toFixed(2));
      }
      if (nextCurrency) setCurrency(nextCurrency);
      if (draft.dueDate) setDueDate(draft.dueDate);
      if (draft.billingCycleStart) setBillingCycleStart(draft.billingCycleStart);
      if (draft.billingCycleEnd) setBillingCycleEnd(draft.billingCycleEnd);
      if (draft.billingPeriodLabel) setBillingPeriodLabel(draft.billingPeriodLabel);
      if (typeof draft.dataUsedGb === "number") {
        setDataUsedGb(String(draft.dataUsedGb));
      }
      if (typeof draft.callMinutes === "number") {
        setCallMinutes(String(draft.callMinutes));
      }
      if (typeof draft.smsCount === "number") {
        setSmsCount(String(draft.smsCount));
      }
      if (Array.isArray(draft.lineItems) && draft.lineItems.length > 0) {
        setLineItems(nextItems);
      }
      if (draft.notes) setNotes(draft.notes);
      setScannedSourceName(file.name);
      setScanSuccess(
        `Extracted billing fields from "${file.name}". Review and save below.`
      );

      // Immediately run AI spike comparison against prior 3 months if applicable
      const nextCandidate = {
        id: editingBill?.id ?? "__draft__",
        carrier: nextCarrier.trim(),
        profile: nextProfile,
        totalAmount: nextTotal,
        currency: nextCurrency,
        billingCycleEnd: nextCycleEnd || nextDueDate,
        dueDate: nextDueDate,
        lineItems: nextItems,
      };
      const localCheck = computeLocalSpikeAnalysis(nextCandidate, existingBills);
      if (localCheck?.isSpike) {
        void runAiSpikeAudit(nextCandidate);
      }
    } catch (err: unknown) {
      setScanError(
        err instanceof Error ? err.message : "Failed to scan bill document."
      );
    } finally {
      setIsScanning(false);
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      void processScannedFile(file);
    }
    e.target.value = "";
  }

  function addLineItem() {
    setLineItems((prev) => [
      ...prev,
      {
        id: `li-${Date.now()}-${prev.length}`,
        label: "",
        category: "addons",
        amount: 0,
      },
    ]);
  }

  function updateLineItem(
    id: string,
    patch: Partial<Omit<BillLineItem, "id">>
  ) {
    setLineItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  }

  function removeLineItem(id: string) {
    setLineItems((prev) => prev.filter((item) => item.id !== id));
  }

  function syncTotalFromLineItems() {
    const sum = lineItems.reduce(
      (acc, item) => acc + (Number(item.amount) || 0),
      0
    );
    setTotalAmount(Math.max(0, sum).toFixed(2));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    const trimmedCarrier = carrier.trim();
    const numericAmount = Number(totalAmount);

    if (!trimmedCarrier) {
      setFormError("Please enter or select a mobile carrier name.");
      return;
    }
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      setFormError("Please enter a valid bill total greater than 0.");
      return;
    }
    if (!dueDate) {
      setFormError("Please specify a payment due date.");
      return;
    }

    const cleanLineItems = lineItems.filter((li) => li.label.trim().length > 0);
    const finalLineItems: BillLineItem[] =
      cleanLineItems.length > 0
        ? cleanLineItems.map((li) => ({
            ...li,
            amount: Number(li.amount) || 0,
          }))
        : [
            {
              id: `li-${Date.now()}`,
              label: planName.trim() || "Monthly Mobile Service",
              category: "plan",
              amount: numericAmount,
            },
          ];

    const savedBill: MobileBill = {
      id: editingBill?.id ?? `bill-${Date.now()}`,
      carrier: trimmedCarrier,
      planName: planName.trim() || "Mobile Plan",
      profile: profile.trim() || "Personal",
      taxDeductible,
      totalAmount: Number(numericAmount.toFixed(2)),
      currency,
      dueDate,
      billingCycleStart: billingCycleStart || dueDate,
      billingCycleEnd: billingCycleEnd || dueDate,
      billingPeriodLabel:
        billingPeriodLabel.trim() ||
        new Date(dueDate).toLocaleDateString("en-US", {
          month: "short",
          year: "numeric",
        }),
      status,
      paidAt:
        status === "paid"
          ? editingBill?.paidAt ?? getTodayIsoDate()
          : undefined,
      dataUsedGb: Math.max(0, Number(dataUsedGb) || 0),
      callMinutes: Math.max(0, Number(callMinutes) || 0),
      smsCount: Math.max(0, Number(smsCount) || 0),
      lineItems: finalLineItems,
      reminderEnabled,
      reminderDaysBefore,
      notes: notes.trim(),
      scannedSourceName: scannedSourceName || undefined,
      spikeAnalysis: activeSpike?.isSpike ? activeSpike : undefined,
      createdAt: editingBill?.createdAt ?? new Date().toISOString(),
    };

    onSaveBill(savedBill);
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {editingBill ? "Edit Mobile Bill" : "Add or Scan Bill"}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Upload a PDF or photo for AI extraction, or enter your bill details manually.
          </p>
        </div>
        {editingBill && (
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Cancel Edit
          </button>
        )}
      </div>

      {/* Gemini AI Bill Scanner Card */}
      <section className="bg-white dark:bg-[#131A26] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 md:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                AI Bill Scanner
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Automatically extracts carrier, profile, total due, due date, usage, and itemized charges from PDF or photo bills.
              </p>
            </div>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,application/pdf"
          onChange={handleFileChange}
          className="hidden"
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isScanning}
            className="min-h-[60px] px-4 py-3 rounded-2xl border border-dashed border-blue-300 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/20 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-blue-700 dark:text-blue-300 flex items-center justify-center gap-2.5 text-sm font-semibold transition-colors disabled:opacity-60"
          >
            {isScanning ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{isScanning ? "Scanning bill..." : "Upload PDF or Image"}</span>
          </button>

          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            disabled={isScanning}
            className="min-h-[60px] px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 flex items-center justify-center gap-2.5 text-sm font-semibold transition-colors disabled:opacity-60"
          >
            <Camera className="w-4 h-4" aria-hidden="true" />
            <span>Photograph Bill</span>
          </button>
        </div>

        {previewType === "image" && previewUrl && (
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
            <img
              src={previewUrl}
              alt="Scanned mobile bill preview"
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-xl object-cover shrink-0"
            />
            <div className="min-w-0 text-xs">
              <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                {scannedSourceName || "Uploaded bill image"}
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                {isScanning ? "Analyzing with Gemini..." : "Ready for review"}
              </p>
            </div>
          </div>
        )}

        {previewType === "pdf" && (
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
            <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 text-xs">
              <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                {scannedSourceName || "Uploaded PDF statement"}
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                {isScanning ? "Extracting PDF statement..." : "PDF processed"}
              </p>
            </div>
          </div>
        )}

        {scanSuccess && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 text-xs font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{scanSuccess}</span>
          </div>
        )}

        {scanError && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{scanError}</span>
          </div>
        )}
      </section>

      {/* Live Anomaly & Spike Warning Banner (>15% vs previous 3 months) */}
      {activeSpike?.isSpike && (
        <section
          role="alert"
          className="rounded-3xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-900/70 p-4 md:p-5 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <TrendingUp
                className="w-5 h-5 text-orange-700 dark:text-orange-400 shrink-0"
                aria-hidden="true"
              />
              <h3 className="font-display text-sm md:text-base font-bold text-orange-950 dark:text-orange-100">
                +{activeSpike.percentIncrease.toFixed(1)}% Spend Spike Detected
              </h3>
            </div>
            <button
              type="button"
              onClick={() => void runAiSpikeAudit()}
              disabled={isAnalyzingSpike}
              className="min-h-[34px] px-3 py-1 rounded-xl bg-orange-100 hover:bg-orange-200 dark:bg-orange-900/60 dark:hover:bg-orange-900 text-orange-900 dark:text-orange-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              {isAnalyzingSpike ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{isAnalyzingSpike ? "Auditing..." : "Audit with AI"}</span>
            </button>
          </div>
          <p className="text-xs md:text-sm text-orange-900 dark:text-orange-200 leading-relaxed">
            {activeSpike.explanation}
          </p>
          <p className="text-xs text-orange-800 dark:text-orange-300 tabular-nums">
            Prior {activeSpike.previousBillCount}-month {carrier} avg:{" "}
            {formatCurrency(activeSpike.baselineAverage, currency)}
            {activeSpike.culpritLabel
              ? ` · Primary driver: ${activeSpike.culpritLabel}`
              : ""}
          </p>
        </section>
      )}

      {/* Manual Entry / Review Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#131A26] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 md:p-6 space-y-6"
      >
        <div className="space-y-3">
          <label className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
            Carrier
          </label>
          <div className="flex flex-wrap gap-1.5">
            {POPULAR_CARRIERS.map((name) => {
              const selected = carrier.toLowerCase() === name.toLowerCase();
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => setCarrier(name)}
                  className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                    selected
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                  }`}
                >
                  {name}
                </button>
              );
            })}
          </div>
          <input
            type="text"
            value={carrier}
            onChange={(e) => setCarrier(e.target.value)}
            placeholder="e.g. Verizon Wireless, T-Mobile, Orange..."
            className="w-full min-h-[46px] px-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        {/* Multi-Line Profile & Tax Deductible Tagging */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Line Profile
            </span>
            <div className="grid grid-cols-3 gap-2">
              {PROFILE_PRESETS.map((p) => {
                const selected = profile === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      setProfile(p);
                      if (p === "Work") setTaxDeductible(true);
                    }}
                    className={`min-h-[42px] rounded-xl text-xs font-semibold transition-colors ${
                      selected
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Tax Deductible
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tag for business expense reports
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={taxDeductible}
              aria-label="Toggle tax deductible tag"
              onClick={() => setTaxDeductible((prev) => !prev)}
              className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                taxDeductible
                  ? "bg-emerald-600 dark:bg-emerald-500"
                  : "bg-slate-300 dark:bg-slate-700"
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                  taxDeductible ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="planName"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Plan Name
            </label>
            <input
              id="planName"
              type="text"
              value={planName}
              onChange={(e) => setPlanName(e.target.value)}
              placeholder="Unlimited Plus 5G"
              className="w-full min-h-[46px] px-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label
                htmlFor="totalAmount"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Total Amount
              </label>
              <input
                id="totalAmount"
                type="number"
                step="0.01"
                min="0"
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
                placeholder="84.50"
                className="w-full min-h-[46px] px-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label
                htmlFor="billCurrency"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Currency
              </label>
              <select
                id="billCurrency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full min-h-[46px] px-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
              </select>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="dueDate"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Due Date
            </label>
            <input
              id="dueDate"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label
              htmlFor="cycleStart"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Cycle Start
            </label>
            <input
              id="cycleStart"
              type="date"
              value={billingCycleStart}
              onChange={(e) => setBillingCycleStart(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label
              htmlFor="cycleEnd"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Cycle End
            </label>
            <input
              id="cycleEnd"
              type="date"
              value={billingCycleEnd}
              onChange={(e) => setBillingCycleEnd(e.target.value)}
              className="w-full min-h-[46px] px-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="periodLabel"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Billing Month Label
            </label>
            <input
              id="periodLabel"
              type="text"
              value={billingPeriodLabel}
              onChange={(e) => setBillingPeriodLabel(e.target.value)}
              placeholder="Dec 2026"
              className="w-full min-h-[46px] px-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Payment Status
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(["pending", "paid"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatus(s)}
                  className={`min-h-[46px] rounded-2xl text-sm font-semibold capitalize transition-colors ${
                    status === s
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Usage Breakdown */}
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label
              htmlFor="dataGb"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Data (GB)
            </label>
            <input
              id="dataGb"
              type="number"
              step="0.1"
              min="0"
              value={dataUsedGb}
              onChange={(e) => setDataUsedGb(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div>
            <label
              htmlFor="callMins"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Calls (min)
            </label>
            <input
              id="callMins"
              type="number"
              min="0"
              value={callMinutes}
              onChange={(e) => setCallMinutes(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div>
            <label
              htmlFor="smsCount"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              SMS Count
            </label>
            <input
              id="smsCount"
              type="number"
              min="0"
              value={smsCount}
              onChange={(e) => setSmsCount(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        {/* Itemized Charges */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Itemized Charges
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={syncTotalFromLineItems}
                className="min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-medium text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40"
              >
                Sum to Total
              </button>
              <button
                type="button"
                onClick={addLineItem}
                className="min-h-[36px] px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Row</span>
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {lineItems.map((item) => {
              const isCulprit =
                Boolean(activeSpike?.isSpike) &&
                Boolean(activeSpike?.culpritLabel) &&
                item.label.trim().toLowerCase() ===
                  activeSpike!.culpritLabel.trim().toLowerCase();

              return (
                <div
                  key={item.id}
                  className={`grid grid-cols-12 gap-2 items-center rounded-xl transition-colors ${
                    isCulprit
                      ? "p-1.5 bg-orange-50/90 dark:bg-orange-950/30 ring-1 ring-orange-300 dark:ring-orange-800"
                      : ""
                  }`}
                >
                  <input
                    type="text"
                    value={item.label}
                    onChange={(e) =>
                      updateLineItem(item.id, { label: e.target.value })
                    }
                    placeholder="Charge description"
                    className="col-span-5 sm:col-span-6 min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <select
                    value={item.category}
                    onChange={(e) =>
                      updateLineItem(item.id, {
                        category: e.target.value as ChargeCategory,
                      })
                    }
                    aria-label="Charge category"
                    className="col-span-3 min-h-[42px] px-2 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    value={item.amount}
                    onChange={(e) =>
                      updateLineItem(item.id, {
                        amount: Number(e.target.value) || 0,
                      })
                    }
                    aria-label="Charge amount"
                    className="col-span-3 sm:col-span-2 min-h-[42px] px-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 font-mono text-xs sm:text-sm text-right text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <button
                    type="button"
                    onClick={() => removeLineItem(item.id)}
                    aria-label="Remove charge row"
                    className="col-span-1 min-h-[42px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Reminder Toggle */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Bell className="w-4 h-4 text-amber-500 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Due-Date Reminder
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Notify before payment is due
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {reminderEnabled && (
              <select
                value={reminderDaysBefore}
                onChange={(e) => setReminderDaysBefore(Number(e.target.value))}
                aria-label="Reminder lead days"
                className="min-h-[40px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200"
              >
                <option value={0}>On due date</option>
                <option value={1}>1 day before</option>
                <option value={3}>3 days before</option>
                <option value={7}>7 days before</option>
              </select>
            )}
            <button
              type="button"
              role="switch"
              aria-checked={reminderEnabled}
              onClick={() => setReminderEnabled((prev) => !prev)}
              className={`relative w-12 h-7 rounded-full transition-colors ${
                reminderEnabled
                  ? "bg-blue-600 dark:bg-blue-500"
                  : "bg-slate-300 dark:bg-slate-700"
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                  reminderEnabled ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>
        </div>

        {/* Notes */}
        <div>
          <label
            htmlFor="billNotes"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
          >
            Notes
          </label>
          <textarea
            id="billNotes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Autopay details, promo credits, or roaming notes..."
            className="w-full p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        {formError && (
          <div className="flex items-center gap-2 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        )}

        <div className="flex items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[48px] px-5 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="flex-1 min-h-[48px] px-6 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 text-white text-sm font-semibold shadow-sm transition-colors"
          >
            {editingBill ? "Save Changes" : "Save Bill"}
          </button>
        </div>
      </form>
    </div>
  );
}
