import { useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Check, PieChart as PieChartIcon, Plus, Repeat } from 'lucide-react';
import {
  CATEGORIES,
  PRIORITIES,
  type CategoryId,
  type PlannerItem,
} from '../types/planner';
import {
  formatJalaliShort,
  parseJalaliKey,
  toPersianDigits,
} from '../utils/jalali';
import {
  getMonthlyCategoryTaskStats,
  type CategoryMonthlyTaskStat,
} from '../utils/monthlyTaskStats';

interface MonthlyAnalyticsViewProps {
  year: number;
  month: number;
  items: PlannerItem[];
  onToggleTaskComplete: (itemId: string, occurrenceDateKey: string) => void;
  onEditItem: (item: PlannerItem) => void;
  onJumpToDate: (dateKey: string) => void;
  onOpenNewTaskForMonth: () => void;
}

type PieDisplayMode = 'share' | 'rate';
type TaskStatusFilter = 'all' | 'completed' | 'pending';

interface PieDatum {
  categoryId: CategoryId;
  label: string;
  color: string;
  value: number;
  completed: number;
  total: number;
  pending: number;
  shareOfCompleted: number;
  completionRate: number;
}

export function MonthlyAnalyticsView({
  year,
  month,
  items,
  onToggleTaskComplete,
  onEditItem,
  onJumpToDate,
  onOpenNewTaskForMonth,
}: MonthlyAnalyticsViewProps) {
  const [pieMode, setPieMode] = useState<PieDisplayMode>('share');
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | 'all'>('all');
  const [hoveredCategory, setHoveredCategory] = useState<CategoryId | null>(null);
  const [statusFilter, setStatusFilter] = useState<TaskStatusFilter>('all');

  const report = useMemo(
    () => getMonthlyCategoryTaskStats(items, year, month),
    [items, year, month],
  );

  // Build Recharts Pie data based on active display mode
  const pieData: PieDatum[] = useMemo(() => {
    const source =
      pieMode === 'share'
        ? report.completedSlices
        : report.categories
            .filter((c) => c.total > 0 && c.completionRate > 0)
            .sort((a, b) => b.completionRate - a.completionRate);

    return source.map((stat) => ({
      categoryId: stat.categoryId,
      label: stat.label,
      color: stat.color,
      value: pieMode === 'share' ? stat.completed : stat.completionRate,
      completed: stat.completed,
      total: stat.total,
      pending: stat.pending,
      shareOfCompleted: stat.shareOfCompleted,
      completionRate: stat.completionRate,
    }));
  }, [report, pieMode]);

  // Center readout reflects hovered slice, or selected category, or monthly total
  const focusedStat: CategoryMonthlyTaskStat | null = useMemo(() => {
    const targetId = hoveredCategory ?? (selectedCategory !== 'all' ? selectedCategory : null);
    if (!targetId) return null;
    return report.categories.find((c) => c.categoryId === targetId) ?? null;
  }, [hoveredCategory, selectedCategory, report.categories]);

  const filteredTasks = useMemo(() => {
    return report.allTaskOccurrences.filter((occ) => {
      if (selectedCategory !== 'all' && occ.item.category !== selectedCategory) {
        return false;
      }
      if (statusFilter === 'completed' && !occ.isCompletedOnDate) return false;
      if (statusFilter === 'pending' && occ.isCompletedOnDate) return false;
      return true;
    });
  }, [report.allTaskOccurrences, selectedCategory, statusFilter]);

  const handleToggleCategoryFocus = (catId: CategoryId) => {
    setSelectedCategory((prev) => (prev === catId ? 'all' : catId));
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar bg-slate-100/75 dark:bg-slate-950 p-4 lg:p-6">
      <div className="max-w-5xl mx-auto space-y-5">
        {/* Top KPI Strip: Single-elevation flat surface with clean hairline dividers */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-slate-200/80 dark:divide-slate-800">
          <div className="p-4 sm:p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">
              تسک‌های تکمیل‌شده ماه
            </p>
            <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {toPersianDigits(report.totalCompleted)}
              <span className="text-sm font-normal text-slate-400 dark:text-slate-500 mr-1.5">
                از {toPersianDigits(report.totalTasks)}
              </span>
            </p>
          </div>

          <div className="p-4 sm:p-5 border-r lg:border-r-0 border-slate-200/80 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">
              نرخ کل تکمیل در {report.monthLabel}
            </p>
            <p className="text-2xl font-bold text-blue-700 dark:text-blue-400 tabular-nums">
              {toPersianDigits(report.overallCompletionRate)}٪
            </p>
          </div>

          <div className="p-4 sm:p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">
              تسک‌های باقی‌مانده
            </p>
            <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {toPersianDigits(report.totalPending)}
              <span className="text-xs font-normal text-slate-400 dark:text-slate-500 mr-1.5">
                مورد
              </span>
            </p>
          </div>

          <div className="p-4 sm:p-5 border-r lg:border-r-0 border-slate-200/80 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">
              بیشترین تکمیل‌شده
            </p>
            {report.topCategory ? (
              <div className="flex items-center gap-2 mt-1">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: report.topCategory.color }}
                />
                <p className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                  {report.topCategory.label}
                </p>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums mr-auto">
                  {toPersianDigits(report.topCategory.shareOfCompleted)}٪
                </span>
              </div>
            ) : (
              <p className="text-sm font-medium text-slate-400 dark:text-slate-500 mt-1.5">
                هنوز تکمیلی ثبت نشده
              </p>
            )}
          </div>
        </section>

        {/* Main 2-Column Split: Recharts Pie Chart + Category Breakdown Table */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
          {/* Pie Chart Card */}
          <section className="xl:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <PieChartIcon className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span>نمودار دایره‌ای تسک‌های تکمیل‌شده</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {report.monthLabel} · تفکیک بر اساس دسته‌بندی
                </p>
              </div>

              {/* Interactive Mode Switch */}
              <div
                role="tablist"
                aria-label="نوع محاسبه نمودار دایره‌ای"
                className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={pieMode === 'share'}
                  onClick={() => setPieMode('share')}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                    pieMode === 'share'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  سهم از تکمیل‌شده‌ها
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={pieMode === 'rate'}
                  onClick={() => setPieMode('rate')}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                    pieMode === 'rate'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  درصد تکمیل هر دسته
                </button>
              </div>
            </div>

            {report.totalTasks === 0 ? (
              <div className="flex-1 min-h-[260px] flex flex-col items-center justify-center text-center px-4 py-8">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 dark:text-slate-500 mb-3">
                  <PieChartIcon className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1">
                  در {report.monthLabel} وظیفه‌ای ثبت نشده است
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mb-4 leading-relaxed">
                  با ثبت وظایف در دسته‌بندی‌های کاری، شخصی، آموزشی یا مالی و تکمیل آن‌ها، نمودار دایره‌ای این ماه ساخته می‌شود.
                </p>
                <button
                  type="button"
                  onClick={onOpenNewTaskForMonth}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>ثبت اولین وظیفه در این ماه</span>
                </button>
              </div>
            ) : pieData.length === 0 ? (
              <div className="flex-1 min-h-[260px] flex flex-col items-center justify-center text-center px-4 py-6">
                <div className="relative w-44 h-44 flex items-center justify-center mb-3">
                  <div className="w-full h-full rounded-full border-[18px] border-slate-100 dark:border-slate-800" />
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-bold text-slate-400 dark:text-slate-500 tabular-nums">
                      ۰٪
                    </span>
                    <span className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 tabular-nums">
                      ۰ از {toPersianDigits(report.totalTasks)} تسک
                    </span>
                  </div>
                </div>
                <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  هنوز هیچ تسکی در {report.monthLabel} تکمیل نشده است
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  با تیک زدن وظایف از فهرست پایین، سهم هر دسته‌بندی در نمودار نمایش داده می‌شود.
                </p>
              </div>
            ) : (
              <div className="flex-1 flex flex-col justify-center">
                <div className="relative h-[280px] sm:h-[300px] w-full" dir="ltr">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="value"
                        nameKey="label"
                        cx="50%"
                        cy="50%"
                        innerRadius="56%"
                        outerRadius="84%"
                        paddingAngle={pieData.length > 1 ? 3 : 0}
                        cornerRadius={6}
                        stroke="none"
                        isAnimationActive={true}
                        animationDuration={450}
                        onMouseEnter={(_, index) => {
                          const target = pieData[index];
                          if (target) setHoveredCategory(target.categoryId);
                        }}
                        onMouseLeave={() => setHoveredCategory(null)}
                        onClick={(_, index) => {
                          const target = pieData[index];
                          if (target) {
                            handleToggleCategoryFocus(target.categoryId);
                          }
                        }}
                      >
                        {pieData.map((entry) => {
                          const isDimmed =
                            (hoveredCategory !== null && hoveredCategory !== entry.categoryId) ||
                            (hoveredCategory === null &&
                              selectedCategory !== 'all' &&
                              selectedCategory !== entry.categoryId);
                          return (
                            <Cell
                              key={entry.categoryId}
                              fill={entry.color}
                              fillOpacity={isDimmed ? 0.3 : 1}
                              style={{ cursor: 'pointer', transition: 'fill-opacity 180ms ease' }}
                            />
                          );
                        })}
                      </Pie>
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const d = payload[0].payload as PieDatum;
                          return (
                            <div
                              dir="rtl"
                              className="rounded-xl bg-slate-900 dark:bg-slate-800 text-white px-3 py-2.5 text-xs shadow-xl border border-slate-700/80 space-y-1"
                            >
                              <div className="flex items-center gap-2 font-semibold">
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{ backgroundColor: d.color }}
                                />
                                <span>{d.label}</span>
                              </div>
                              <p className="text-slate-200 tabular-nums">
                                تکمیل‌شده: {toPersianDigits(d.completed)} از {toPersianDigits(d.total)} تسک
                              </p>
                              <p className="text-slate-300 text-[11px] tabular-nums">
                                سهم از کل تکمیل‌شده‌ها: {toPersianDigits(d.shareOfCompleted)}٪
                              </p>
                              <p className="text-slate-300 text-[11px] tabular-nums">
                                درصد تکمیل این دسته: {toPersianDigits(d.completionRate)}٪
                              </p>
                            </div>
                          );
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>

                  {/* Center KPI Readout */}
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
                    {focusedStat ? (
                      <>
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          {focusedStat.label}
                        </span>
                        <span
                          className="text-3xl font-bold tabular-nums leading-tight mt-0.5"
                          style={{ color: focusedStat.color }}
                        >
                          {toPersianDigits(
                            pieMode === 'share'
                              ? focusedStat.shareOfCompleted
                              : focusedStat.completionRate,
                          )}
                          ٪
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                          {toPersianDigits(focusedStat.completed)} از {toPersianDigits(focusedStat.total)} تسک
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          نرخ تکمیل ماه
                        </span>
                        <span className="text-3xl font-bold text-slate-900 dark:text-slate-100 tabular-nums leading-tight mt-0.5">
                          {toPersianDigits(report.overallCompletionRate)}٪
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                          {toPersianDigits(report.totalCompleted)} تسک تکمیل‌شده
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Compact Legend Footer */}
                <div className="mt-2 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs">
                  {pieData.map((slice) => {
                    const isActive = selectedCategory === slice.categoryId;
                    return (
                      <button
                        key={slice.categoryId}
                        type="button"
                        onClick={() => handleToggleCategoryFocus(slice.categoryId)}
                        onMouseEnter={() => setHoveredCategory(slice.categoryId)}
                        onMouseLeave={() => setHoveredCategory(null)}
                        className={`inline-flex items-center gap-1.5 transition-opacity ${
                          selectedCategory !== 'all' && !isActive
                            ? 'opacity-45 hover:opacity-80'
                            : 'opacity-100'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: slice.color }}
                        />
                        <span className="text-slate-700 dark:text-slate-300 font-medium">
                          {slice.label}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                          {toPersianDigits(
                            pieMode === 'share' ? slice.shareOfCompleted : slice.completionRate,
                          )}
                          ٪
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Category Breakdown Table */}
          <section className="xl:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  جزئیات عملکرد هر دسته‌بندی
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  برای فیلتر کردن فهرست تسک‌ها روی هر دسته‌بندی کلیک کنید
                </p>
              </div>
              {selectedCategory !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
                >
                  نمایش همه
                </button>
              )}
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/80 flex-1 flex flex-col justify-center">
              {report.categories.map((cat) => {
                const isSelected = selectedCategory === cat.categoryId;
                return (
                  <button
                    key={cat.categoryId}
                    type="button"
                    onClick={() => handleToggleCategoryFocus(cat.categoryId)}
                    onMouseEnter={() => setHoveredCategory(cat.categoryId)}
                    onMouseLeave={() => setHoveredCategory(null)}
                    className={`w-full py-3.5 px-2.5 -mx-2.5 rounded-xl text-right transition-colors ${
                      isSelected
                        ? 'bg-blue-50/70 dark:bg-blue-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/45'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 mb-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {cat.label}
                        </span>
                        <span className="text-xs text-slate-400 dark:text-slate-500 tabular-nums whitespace-nowrap">
                          {toPersianDigits(cat.completed)} از {toPersianDigits(cat.total)} تسک
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-xs tabular-nums shrink-0">
                        <span className="font-bold text-slate-900 dark:text-slate-100">
                          سهم {toPersianDigits(cat.shareOfCompleted)}٪
                        </span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                          ·
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          تکمیل {toPersianDigits(cat.completionRate)}٪
                        </span>
                      </div>
                    </div>

                    {/* Completion progress bar for this category */}
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${cat.completionRate}%`,
                          backgroundColor: cat.color,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Monthly Tasks Interactive Checklist (Updates Pie Chart Live) */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
              <span>
                فهرست تسک‌های {report.monthLabel}
                {selectedCategory !== 'all' ? ` · ${CATEGORIES[selectedCategory].label}` : ''}
              </span>
              <span className="text-xs font-normal text-slate-400 dark:text-slate-500 tabular-nums">
                ({toPersianDigits(filteredTasks.length)})
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950">
                {(
                  [
                    { id: 'all', label: 'همه' },
                    { id: 'completed', label: 'تکمیل‌شده' },
                    { id: 'pending', label: 'در انتظار' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                      statusFilter === tab.id
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredTasks.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400 dark:text-slate-500">
              موردی با این فیلتر در {report.monthLabel} وجود ندارد.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredTasks.map((occ) => {
                const { item } = occ;
                const cat = CATEGORIES[item.category];
                const pri = PRIORITIES[item.priority];
                const dateObj = parseJalaliKey(occ.occurrenceDateKey);
                return (
                  <li
                    key={`${item.id}-${occ.occurrenceDateKey}`}
                    className="py-2.5 flex items-center gap-3 group"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleTaskComplete(item.id, occ.occurrenceDateKey)}
                      aria-label={occ.isCompletedOnDate ? 'لغو تکمیل وظیفه' : 'تکمیل وظیفه'}
                      className={`w-4.5 h-4.5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                        occ.isCompletedOnDate
                          ? 'bg-blue-600 border-blue-600 text-white'
                          : 'border-slate-300 dark:border-slate-600 hover:border-blue-600 dark:hover:border-blue-400 bg-transparent'
                      }`}
                    >
                      {occ.isCompletedOnDate && <Check className="w-3 h-3 stroke-[3]" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => onEditItem(item)}
                      className="flex-1 min-w-0 text-right"
                    >
                      <p
                        className={`text-sm truncate transition-colors ${
                          occ.isCompletedOnDate
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100 font-medium group-hover:text-blue-700 dark:group-hover:text-blue-400'
                        }`}
                      >
                        {item.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        <span className="inline-flex items-center gap-1">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: cat.chartColor }}
                          />
                          <span>{cat.label}</span>
                        </span>
                        {item.priority !== 'normal' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className={pri.textClass}>{pri.label}</span>
                          </>
                        )}
                        {occ.isRecurringInstance && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-0.5">
                              <Repeat className="w-3 h-3" />
                              <span>تکرارشونده</span>
                            </span>
                          </>
                        )}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onJumpToDate(occ.occurrenceDateKey)}
                      className="text-xs text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 tabular-nums whitespace-nowrap shrink-0"
                    >
                      {formatJalaliShort(dateObj)}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
