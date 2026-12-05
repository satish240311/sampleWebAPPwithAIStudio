import { useEffect, useMemo, useState } from "react";
import { AddScanBillView } from "./components/AddScanBillView";
import { AskAiDrawer } from "./components/AskAiDrawer";
import { BillDetailSheet } from "./components/BillDetailSheet";
import { BillsListView } from "./components/BillsListView";
import { BottomNav } from "./components/BottomNav";
import { DashboardView } from "./components/DashboardView";
import { ExportCenterModal } from "./components/ExportCenterModal";
import { TopBar } from "./components/TopBar";
import { AppTab, CurrencyCode, MobileBill } from "./types/bill";
import { computeEffectiveStatus, getTodayIsoDate } from "./utils/formatters";
import {
  createInitialSeedBills,
  loadBills,
  loadCurrency,
  loadTheme,
  saveBills,
  saveCurrency,
  saveTheme,
} from "./utils/storage";

export default function App() {
  const [bills, setBills] = useState<MobileBill[]>(() => loadBills());
  const [theme, setTheme] = useState<"light" | "dark">(() => loadTheme());
  const [currency, setCurrency] = useState<CurrencyCode>(() => loadCurrency());
  const [activeTab, setActiveTab] = useState<AppTab>("dashboard");
  const [selectedBillId, setSelectedBillId] = useState<string | null>(null);
  const [editingBill, setEditingBill] = useState<MobileBill | null>(null);
  const [askAiOpen, setAskAiOpen] = useState(false);
  const [exportCenterOpen, setExportCenterOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    saveBills(bills);
  }, [bills]);

  useEffect(() => {
    saveCurrency(currency);
  }, [currency]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const selectedBill = useMemo(
    () => bills.find((b) => b.id === selectedBillId) ?? null,
    [bills, selectedBillId]
  );

  const pendingOrOverdueCount = useMemo(
    () =>
      bills.filter((b) => {
        const eff = computeEffectiveStatus(b);
        return eff === "pending" || eff === "overdue";
      }).length,
    [bills]
  );

  function handleTabChange(tab: AppTab) {
    if (tab !== "add") {
      setEditingBill(null);
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleTogglePaid(billId: string) {
    const today = getTodayIsoDate();
    let updatedCarrier = "";
    let nextStatusLabel = "";

    setBills((prev) =>
      prev.map((bill) => {
        if (bill.id !== billId) return bill;
        updatedCarrier = bill.carrier;
        const currentlyPaid = computeEffectiveStatus(bill) === "paid";
        if (currentlyPaid) {
          nextStatusLabel = "marked as pending";
          return { ...bill, status: "pending", paidAt: undefined };
        }
        nextStatusLabel = "marked as paid";
        return { ...bill, status: "paid", paidAt: today };
      })
    );

    if (updatedCarrier) {
      setToastMessage(`${updatedCarrier} bill ${nextStatusLabel}.`);
    }
  }

  function handleUpdateReminder(
    billId: string,
    enabled: boolean,
    daysBefore: number
  ) {
    setBills((prev) =>
      prev.map((bill) =>
        bill.id === billId
          ? {
              ...bill,
              reminderEnabled: enabled,
              reminderDaysBefore: daysBefore,
            }
          : bill
      )
    );
  }

  function handleUpdateMeta(
    billId: string,
    patch: { profile?: string; taxDeductible?: boolean }
  ) {
    setBills((prev) =>
      prev.map((bill) =>
        bill.id === billId
          ? {
              ...bill,
              ...patch,
            }
          : bill
      )
    );
  }

  function handleSaveBill(savedBill: MobileBill) {
    setBills((prev) => {
      const exists = prev.some((b) => b.id === savedBill.id);
      if (exists) {
        return prev.map((b) => (b.id === savedBill.id ? savedBill : b));
      }
      return [savedBill, ...prev];
    });
    setEditingBill(null);
    setSelectedBillId(null);
    setActiveTab("bills");
    setToastMessage(
      editingBill
        ? `Updated ${savedBill.carrier} statement.`
        : `Saved ${savedBill.carrier} statement.`
    );
  }

  function handleDeleteBill(billId: string) {
    const target = bills.find((b) => b.id === billId);
    setBills((prev) => prev.filter((b) => b.id !== billId));
    setSelectedBillId(null);
    if (target) {
      setToastMessage(`Deleted ${target.carrier} statement.`);
    }
  }

  function handleEditBill(bill: MobileBill) {
    setSelectedBillId(null);
    setEditingBill(bill);
    setActiveTab("add");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleResetSampleData() {
    const seeded = createInitialSeedBills();
    setBills(seeded);
    setToastMessage("Restored 6-month sample mobile bill history.");
  }

  return (
    <div className="min-h-screen bg-[#F6F8FC] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 transition-colors">
      <TopBar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        theme={theme}
        onToggleTheme={() =>
          setTheme((prev) => (prev === "dark" ? "light" : "dark"))
        }
        currency={currency}
        onCurrencyChange={setCurrency}
        onOpenAskAi={() => setAskAiOpen(true)}
      />

      <main className="max-w-6xl mx-auto px-4 md:px-6 pt-5 md:pt-8 pb-24 md:pb-12">
        {activeTab === "dashboard" && (
          <DashboardView
            bills={bills}
            currency={currency}
            onSelectBill={(bill) => setSelectedBillId(bill.id)}
            onTogglePaid={handleTogglePaid}
            onNavigate={handleTabChange}
            onOpenAskAi={() => setAskAiOpen(true)}
            onOpenExportCenter={() => setExportCenterOpen(true)}
          />
        )}

        {activeTab === "bills" && (
          <BillsListView
            bills={bills}
            currency={currency}
            onSelectBill={(bill) => setSelectedBillId(bill.id)}
            onResetSampleData={handleResetSampleData}
            onOpenExportCenter={() => setExportCenterOpen(true)}
          />
        )}

        {activeTab === "add" && (
          <AddScanBillView
            defaultCurrency={currency}
            existingBills={bills}
            editingBill={editingBill}
            onSaveBill={handleSaveBill}
            onCancel={() => {
              setEditingBill(null);
              setActiveTab("dashboard");
            }}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onTabChange={handleTabChange}
        pendingCount={pendingOrOverdueCount}
      />

      <BillDetailSheet
        bill={selectedBill}
        allBills={bills}
        currency={currency}
        onClose={() => setSelectedBillId(null)}
        onTogglePaid={handleTogglePaid}
        onUpdateReminder={handleUpdateReminder}
        onUpdateMeta={handleUpdateMeta}
        onEdit={handleEditBill}
        onDelete={handleDeleteBill}
      />

      <AskAiDrawer
        open={askAiOpen}
        onClose={() => setAskAiOpen(false)}
        bills={bills}
        currency={currency}
      />

      <ExportCenterModal
        open={exportCenterOpen}
        onClose={() => setExportCenterOpen(false)}
        bills={bills}
        currency={currency}
        onExportComplete={(count) =>
          setToastMessage(
            `Exported ${count} ${count === 1 ? "bill" : "bills"} to CSV.`
          )
        }
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold shadow-lg whitespace-nowrap"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
