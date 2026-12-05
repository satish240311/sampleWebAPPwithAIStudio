import { LayoutDashboard, PlusCircle, ReceiptText } from "lucide-react";
import { AppTab } from "../types/bill";

interface BottomNavProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  pendingCount: number;
}

export function BottomNav({
  activeTab,
  onTabChange,
  pendingCount,
}: BottomNavProps) {
  const items: Array<{
    id: AppTab;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }> = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    {
      id: "bills",
      label: "Bills",
      icon: ReceiptText,
      badge: pendingCount > 0 ? pendingCount : undefined,
    },
    { id: "add", label: "Add Bill", icon: PlusCircle },
  ];

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#101622]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800/90 pb-safe"
      aria-label="Bottom navigation"
    >
      <div className="grid grid-cols-3 h-16 max-w-lg mx-auto">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              aria-current={isActive ? "page" : undefined}
              className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
            >
              <span
                className={`relative flex items-center justify-center w-14 h-7 rounded-full transition-colors duration-150 ${
                  isActive
                    ? "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                <Icon
                  className="w-5 h-5"
                  strokeWidth={isActive ? 2.25 : 1.85}
                  aria-hidden="true"
                />
                {item.badge !== undefined && (
                  <span className="absolute -top-0.5 right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {item.badge}
                  </span>
                )}
              </span>
              <span
                className={`text-[11px] leading-tight whitespace-nowrap tracking-tight ${
                  isActive
                    ? "font-semibold text-blue-700 dark:text-blue-300"
                    : "font-medium text-slate-600 dark:text-slate-400"
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
