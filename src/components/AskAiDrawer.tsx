import { FormEvent, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { AiChatMessage, CurrencyCode, MobileBill } from "../types/bill";
import { computeEffectiveStatus, resolveBillSpike } from "../utils/formatters";

interface AskAiDrawerProps {
  open: boolean;
  onClose: () => void;
  bills: MobileBill[];
  currency: CurrencyCode;
}

const STARTER_PROMPTS = [
  "What is my average monthly mobile spend?",
  "How much have I spent on roaming and add-ons?",
  "Why did my bill spike compared to prior months?",
  "Summarize my tax-deductible Work bills",
];

export function AskAiDrawer({
  open,
  onClose,
  bills,
  currency,
}: AskAiDrawerProps) {
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  if (!open) return null;

  async function sendQuestion(questionText: string) {
    const trimmed = questionText.trim();
    if (!trimmed || isLoading) return;

    setError(null);
    const userMsg: AiChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: "user",
      text: trimmed,
      timestamp: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput("");
    setIsLoading(true);

    try {
      const compactBills = bills.map((b) => {
        const spike = resolveBillSpike(b, bills);
        return {
          carrier: b.carrier,
          planName: b.planName,
          profile: b.profile || "Personal",
          taxDeductible: b.taxDeductible,
          billingPeriodLabel: b.billingPeriodLabel,
          billingCycleStart: b.billingCycleStart,
          billingCycleEnd: b.billingCycleEnd,
          dueDate: b.dueDate,
          status: computeEffectiveStatus(b),
          totalAmount: b.totalAmount,
          currency: b.currency,
          dataUsedGb: b.dataUsedGb,
          callMinutes: b.callMinutes,
          smsCount: b.smsCount,
          lineItems: b.lineItems.map((li) => ({
            label: li.label,
            category: li.category,
            amount: li.amount,
          })),
          spikeDetected: spike?.isSpike
            ? {
                percentIncrease: spike.percentIncrease,
                culpritLabel: spike.culpritLabel,
                culpritDelta: spike.culpritDelta,
              }
            : null,
          notes: b.notes,
        };
      });

      const res = await fetch("/api/ask-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          history: nextMessages.map((m) => ({ role: m.role, text: m.text })),
          bills: compactBills,
          displayCurrency: currency,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to get AI response.");
      }

      const aiMsg: AiChatMessage = {
        id: `msg-a-${Date.now()}`,
        role: "assistant",
        text: data.answer || "No response generated.",
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to query BillPulse AI Insights."
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendQuestion(input);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ask-ai-title"
      onClick={onClose}
    >
      <aside
        className="w-full sm:max-w-md h-full bg-white dark:bg-[#131A26] border-l border-slate-200/80 dark:border-slate-800 shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="ask-ai-title"
                className="font-display text-base font-bold text-slate-900 dark:text-slate-100 truncate"
              >
                Ask AI Insights
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Analyzing {bills.length} stored{" "}
                {bills.length === 1 ? "bill" : "bills"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setError(null);
                }}
                aria-label="Clear conversation"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Ask AI drawer"
              className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Conversation Area */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
          {messages.length === 0 ? (
            <div className="space-y-5">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 space-y-1.5">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Ask anything about your mobile bills
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Explore monthly spending trends, carrier comparisons, roaming or add-on charges, and tax-deductible totals from your saved history.
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Try asking
                </p>
                <div className="flex flex-col gap-2">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendQuestion(prompt)}
                      className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900/50 hover:bg-blue-50 dark:hover:bg-blue-950/40 border border-slate-200/80 dark:border-slate-800 text-left text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${
                    msg.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === "user"
                        ? "bg-blue-600 text-white rounded-br-md"
                        : "bg-slate-100 dark:bg-slate-800/90 text-slate-900 dark:text-slate-100 rounded-bl-md"
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}

              {isLoading && (
                <div className="flex justify-start">
                  <div className="px-4 py-3 rounded-2xl rounded-bl-md bg-slate-100 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 text-xs font-medium inline-flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    <span>Analyzing stored bills...</span>
                  </div>
                </div>
              )}

              <div ref={scrollEndRef} />
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 text-xs font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="px-4 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-[#131A26] pb-safe"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about trends, roaming, or averages..."
              aria-label="Ask AI about your mobile bills"
              className="flex-1 min-h-[46px] px-4 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              aria-label="Send question"
              className="min-w-[46px] min-h-[46px] rounded-2xl bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 disabled:opacity-40 text-white flex items-center justify-center transition-colors shrink-0"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}
