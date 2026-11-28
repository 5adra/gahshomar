import { CalendarDays, CalendarRange, ListTodo, PieChart, Settings } from 'lucide-react';
import type { ViewMode } from '../types/planner';

interface MobileBottomNavProps {
  viewMode: ViewMode;
  onChangeView: (view: ViewMode) => void;
  onOpenSettings: () => void;
  hasNotificationAttention?: boolean;
}

const MOBILE_NAV_ITEMS: { id: ViewMode; label: string; icon: typeof CalendarDays }[] = [
  { id: 'month', label: 'ماهانه', icon: CalendarDays },
  { id: 'week', label: 'هفتگی', icon: CalendarRange },
  { id: 'agenda', label: 'وظایف', icon: ListTodo },
  { id: 'analytics', label: 'گزارش', icon: PieChart },
];

export function MobileBottomNav({
  viewMode,
  onChangeView,
  onOpenSettings,
  hasNotificationAttention = false,
}: MobileBottomNavProps) {
  return (
    <nav
      aria-label="ناوبری سریع موبایل"
      className="md:hidden shrink-0 h-14 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-1 flex items-center justify-around"
    >
      {MOBILE_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = viewMode === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChangeView(item.id)}
            className={`min-w-[56px] min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-lg px-2 transition-colors ${
              active
                ? 'text-blue-600 dark:text-blue-400 font-semibold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Icon className="w-4.5 h-4.5" />
            <span className="text-[10.5px] leading-none">{item.label}</span>
          </button>
        );
      })}

      <button
        type="button"
        onClick={onOpenSettings}
        className="relative min-w-[56px] min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors"
      >
        <span className="relative">
          <Settings className="w-4.5 h-4.5" />
          {hasNotificationAttention && (
            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-blue-600 dark:bg-blue-400" />
          )}
        </span>
        <span className="text-[10.5px] leading-none">تنظیمات</span>
      </button>
    </nav>
  );
}
