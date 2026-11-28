import type { User } from 'firebase/auth';
import { CalendarDays, Cloud, LogIn, LogOut, Menu, Moon, Plus, Sun } from 'lucide-react';
import type { UsePWAInstallResult } from '../hooks/usePWAInstall';
import type { ViewMode } from '../types/planner';
import { PWAInstallButton } from './PWAInstallButton';

interface TopBarProps {
  viewMode: ViewMode;
  onChangeView: (view: ViewMode) => void;
  onOpenNewItem: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenMobileSidebar: () => void;
  user: User | null;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  pwa: UsePWAInstallResult;
}

const NAV_ITEMS: { id: ViewMode; label: string }[] = [
  { id: 'month', label: 'ماهانه' },
  { id: 'week', label: 'هفتگی' },
  { id: 'year', label: 'سالانه' },
  { id: 'agenda', label: 'لیست کارها' },
  { id: 'analytics', label: 'گزارش ماه' },
];

export function TopBar({
  viewMode,
  onChangeView,
  onOpenNewItem,
  isDark,
  onToggleTheme,
  onOpenMobileSidebar,
  user,
  authLoading,
  onSignIn,
  onSignOut,
  pwa,
}: TopBarProps) {
  return (
    <header className="h-14 shrink-0 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 lg:px-6 flex items-center justify-between gap-4 lg:gap-8">
      {/* Zone 1: Brand Wordmark */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="باز کردن منوی فیلترها و داشبورد"
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => onChangeView('month')}
          className="flex items-center gap-2.5 text-slate-900 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md whitespace-nowrap shrink-0"
        >
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-blue-600 text-white">
            <CalendarDays className="w-4.5 h-4.5" />
          </span>
          <span className="text-base font-bold tracking-tight">گاه‌شمار</span>
        </button>
      </div>

      {/* Zone 2: Clean Single-Line Navigation Links (Desktop/Tablet; Mobile uses thumb-zone bottom nav) */}
      <nav aria-label="نمای تقویم" className="hidden md:flex items-center gap-4 lg:gap-6 h-full">
        {NAV_ITEMS.map((item) => {
          const isActive = viewMode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeView(item.id)}
              className={`relative h-full px-2 sm:px-1 inline-flex items-center text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none ${
                isActive
                  ? 'text-blue-700 dark:text-blue-400'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {item.label}
              {isActive && (
                <span className="absolute bottom-0 inset-x-0 h-0.5 bg-blue-600 dark:bg-blue-400 rounded-t-full" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: PWA Install + Cloud Account + Theme + Primary CTA */}
      <div className="flex items-center gap-2 shrink-0">
        <PWAInstallButton pwa={pwa} variant="compact" />

        {!authLoading &&
          (user ? (
            <div className="flex items-center gap-1.5 pl-1 border-l border-slate-200 dark:border-slate-800">
              <span
                title={`همگام‌سازی ابری فعال — ${user.email ?? user.displayName ?? ''}`}
                className="hidden md:inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 max-w-[130px] truncate"
              >
                <Cloud className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="truncate">{user.displayName ?? user.email}</span>
              </span>
              <button
                type="button"
                onClick={onSignOut}
                title="خروج از حساب کاربری"
                aria-label="خروج از حساب کاربری"
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              title="ورود با حساب گوگل برای همگام‌سازی ابری"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span className="hidden sm:inline">ورود ابری</span>
            </button>
          ))}

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'تغییر به حالت روشن' : 'تغییر به حالت تاریک'}
          title={isDark ? 'حالت روشن' : 'حالت تاریک'}
          className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
        >
          {isDark ? <Sun className="w-4.5 h-4.5" /> : <Moon className="w-4.5 h-4.5" />}
        </button>

        <button
          type="button"
          onClick={onOpenNewItem}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
        >
          <Plus className="w-4 h-4" />
          <span className="hidden sm:inline">مورد جدید</span>
          <span className="sm:hidden">جدید</span>
        </button>
      </div>
    </header>
  );
}
