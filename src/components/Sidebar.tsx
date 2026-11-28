import { useRef, type RefObject } from 'react';
import {
  Check,
  Download,
  Keyboard,
  RotateCcw,
  Search,
  Settings,
  Upload,
  X,
} from 'lucide-react';
import {
  CATEGORY_LIST,
  type CategoryId,
  type ItemKind,
  type JalaliDate,
  type PlannerItem,
} from '../types/planner';
import type { OccasionVisibility } from '../utils/eventsEngine';
import {
  formatGregorianLong,
  formatHijriLong,
  formatJalaliLong,
  toGregorian,
  toHijri,
  toPersianDigits,
} from '../utils/jalali';
import { SidebarAnalytics } from './SidebarAnalytics';

interface SidebarProps {
  today: JalaliDate;
  todayKey: string;
  items: PlannerItem[];
  selectedDateKey: string;
  viewYear: number;
  viewMonth: number;
  searchQuery: string;
  searchInputRef: RefObject<HTMLInputElement | null>;
  onSearchChange: (q: string) => void;
  kindFilter: 'all' | ItemKind;
  onKindFilterChange: (k: 'all' | ItemKind) => void;
  selectedCategories: Set<CategoryId>;
  onToggleCategory: (cat: CategoryId) => void;
  onResetFilters: () => void;
  hasActiveFilters: boolean;
  occasionVisibility: OccasionVisibility;
  onToggleOccasionSource: (source: keyof OccasionVisibility) => void;
  categoryCounts: Record<CategoryId, number>;
  pendingTasks: PlannerItem[];
  onToggleTaskComplete: (itemId: string, occurrenceDateKey: string) => void;
  onSelectDateKey: (dateKey: string) => void;
  onJumpToday: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onOpenShortcuts: () => void;
  onOpenSettings: () => void;
  onOpenAnalytics: () => void;
  importFeedback: string | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  today,
  todayKey,
  items,
  selectedDateKey,
  viewYear,
  viewMonth,
  searchQuery,
  searchInputRef,
  onSearchChange,
  kindFilter,
  onKindFilterChange,
  selectedCategories,
  onToggleCategory,
  onResetFilters,
  hasActiveFilters,
  occasionVisibility,
  onToggleOccasionSource,
  categoryCounts,
  pendingTasks,
  onToggleTaskComplete,
  onSelectDateKey,
  onJumpToday,
  onExportJson,
  onImportJson,
  onOpenShortcuts,
  onOpenSettings,
  onOpenAnalytics,
  importFeedback,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const todayGreg = toGregorian(today.jy, today.jm, today.jd);
  const todayHijri = toHijri(todayGreg.gy, todayGreg.gm, todayGreg.gd);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800">
      <div className="lg:hidden flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          داشبورد، جستجو و فیلترها
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="بستن منو"
          className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-5">
        {/* Search Input */}
        <div>
          <label htmlFor="planner-search" className="sr-only">
            جستجو در رویدادها و وظایف
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              id="planner-search"
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="جستجو در عنوان یا یادداشت... (/)"
              className="w-full pr-9 pl-8 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-600 dark:focus:border-blue-500 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="پاک کردن جستجو"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Today Anchor Summary */}
        <section className="pb-4 border-b border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              امروز
            </span>
            <button
              type="button"
              onClick={() => {
                onJumpToday();
                onCloseMobile();
              }}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              نمایش در تقویم
            </button>
          </div>
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-relaxed">
            {formatJalaliLong(today)}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span dir="ltr" className="font-mono text-[11px]">
              {formatGregorianLong(todayGreg)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatHijriLong(todayHijri)}</span>
          </div>
        </section>

        {/* Mini Analytics Dashboard: Countdowns + 7-Day Bar + Monthly Category Pie + Busyness */}
        <SidebarAnalytics
          items={items}
          today={today}
          todayKey={todayKey}
          selectedDateKey={selectedDateKey}
          viewYear={viewYear}
          viewMonth={viewMonth}
          onSelectDateKey={(key) => {
            onSelectDateKey(key);
            onCloseMobile();
          }}
          onOpenAnalytics={() => {
            onOpenAnalytics();
            onCloseMobile();
          }}
        />

        {/* Kind Segmented Filter */}
        <section className="pt-4 border-t border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              نوع نمایش
            </h2>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                <RotateCcw className="w-3 h-3" />
                <span>بازنشانی</span>
              </button>
            )}
          </div>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950">
            {(
              [
                { id: 'all', label: 'همه' },
                { id: 'event', label: 'رویدادها' },
                { id: 'task', label: 'وظایف' },
              ] as const
            ).map((opt) => {
              const active = kindFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onKindFilterChange(opt.id)}
                  className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Categories Filter */}
        <section>
          <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
            دسته‌بندی‌ها
          </h2>
          <div className="space-y-1">
            {CATEGORY_LIST.map((cat) => {
              const isSelected = selectedCategories.has(cat.id);
              const count = categoryCounts[cat.id] ?? 0;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onToggleCategory(cat.id)}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-sm transition-colors ${
                    isSelected
                      ? 'bg-slate-100/90 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 font-medium'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 transition-opacity ${
                        cat.dotClass
                      } ${isSelected ? 'opacity-100' : 'opacity-35'}`}
                    />
                    <span className="truncate">{cat.label}</span>
                  </span>
                  <span className="text-xs text-slate-400 dark:text-slate-500 tabular-nums">
                    {toPersianDigits(count)}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Official Iranian Calendar Occasion Layers */}
        <section className="pt-4 border-t border-slate-200/80 dark:border-slate-800">
          <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
            لایه‌های مناسبت تقویم
          </h2>
          <div className="space-y-1.5">
            {(
              [
                { key: 'national', label: 'مناسبت‌ها و تعطیلات ملی' },
                { key: 'religious', label: 'مناسبت‌های مذهبی (قمری)' },
                { key: 'international', label: 'مناسبت‌های جهانی (میلادی)' },
              ] as const
            ).map((layer) => {
              const checked = occasionVisibility[layer.key];
              return (
                <button
                  key={layer.key}
                  type="button"
                  onClick={() => onToggleOccasionSource(layer.key)}
                  className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-md text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors text-right"
                >
                  <span
                    className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                      checked
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'border-slate-300 dark:border-slate-600 bg-transparent'
                    }`}
                  >
                    {checked && <Check className="w-3 h-3 stroke-[2.5]" />}
                  </span>
                  <span>{layer.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Pending Tasks Queue */}
        <section className="pt-4 border-t border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              وظایف در انتظار
            </h2>
            <span className="text-xs text-slate-400 dark:text-slate-500 tabular-nums">
              {toPersianDigits(pendingTasks.length)}
            </span>
          </div>

          {pendingTasks.length === 0 ? (
            <p className="text-xs text-slate-400 dark:text-slate-500 py-1">
              همه وظایف ثبت‌شده انجام شده‌اند.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {pendingTasks.slice(0, 4).map((task) => (
                <li
                  key={task.id}
                  className="group flex items-start gap-2 px-2 py-1.5 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onToggleTaskComplete(task.id, task.dateKey)}
                    aria-label={`تکمیل وظیفه ${task.title}`}
                    className="mt-0.5 w-4 h-4 rounded border border-slate-300 dark:border-slate-600 hover:border-blue-600 dark:hover:border-blue-400 flex items-center justify-center shrink-0 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onSelectDateKey(task.dateKey);
                      onCloseMobile();
                    }}
                    className="min-w-0 flex-1 text-right"
                  >
                    <p className="text-xs text-slate-800 dark:text-slate-200 truncate group-hover:text-blue-700 dark:group-hover:text-blue-400">
                      {task.title}
                    </p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums mt-0.5">
                      {toPersianDigits(task.dateKey.replace(/-/g, '/'))}
                      {task.priority === 'urgent'
                        ? ' · فوری'
                        : task.priority === 'important'
                          ? ' · مهم'
                          : ''}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Footer Utilities: JSON Backup/Restore + Shortcuts */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800">
        {importFeedback && (
          <p className="text-[11px] text-blue-700 dark:text-blue-400 mb-2 px-1">
            {importFeedback}
          </p>
        )}
        <div className="flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={onExportJson}
            className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-md text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>پشتیبان</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-md text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>بازیابی</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              onCloseMobile();
            }}
            title="تنظیمات"
            aria-label="تنظیمات"
            className="inline-flex items-center justify-center w-8 h-7 rounded-md text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenShortcuts();
              onCloseMobile();
            }}
            title="میانبرهای صفحه‌کلید (?)"
            aria-label="میانبرهای صفحه‌کلید"
            className="inline-flex items-center justify-center w-8 h-7 rounded-md text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <Keyboard className="w-3.5 h-3.5" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onImportJson(file);
                e.target.value = '';
              }
            }}
          />
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[296px] shrink-0 h-full overflow-hidden">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[312px] max-w-[88vw] h-full shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
