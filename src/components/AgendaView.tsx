import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Clock,
  Pencil,
  Plus,
  Repeat,
  Timer,
  Trash2,
} from 'lucide-react';
import {
  CATEGORIES,
  PRIORITIES,
  RECURRENCE_LABELS,
  type PlannerItem,
  type PriorityLevel,
} from '../types/planner';
import {
  JALALI_MONTHS,
  compareJalaliKeys,
  formatJalaliLong,
  parseJalaliKey,
  toPersianDigits,
} from '../utils/jalali';

interface AgendaViewProps {
  items: PlannerItem[];
  todayKey: string;
  onToggleTaskComplete: (itemId: string, occurrenceDateKey: string) => void;
  onEditItem: (item: PlannerItem) => void;
  onDeleteItem: (id: string) => void;
  onJumpToDate: (dateKey: string) => void;
  onOpenNewItem: () => void;
  onPostponeToTomorrow: (itemId: string) => void;
  onStartFocus: (item: PlannerItem) => void;
}

const PRIORITY_WEIGHT: Record<PriorityLevel, number> = {
  urgent: 0,
  important: 1,
  normal: 2,
};

function formatShortDayMonth(dateKey: string): string {
  const p = parseJalaliKey(dateKey);
  return `${toPersianDigits(p.jd)} ${JALALI_MONTHS[p.jm - 1] ?? ''}`;
}

export function AgendaView({
  items,
  todayKey,
  onToggleTaskComplete,
  onEditItem,
  onDeleteItem,
  onJumpToDate,
  onOpenNewItem,
  onPostponeToTomorrow,
  onStartFocus,
}: AgendaViewProps) {
  const [priorityFilter, setPriorityFilter] = useState<'all' | PriorityLevel>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'done'>('all');
  const [sortBy, setSortBy] = useState<'date' | 'priority'>('date');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    return items
      .filter((item) => {
        if (priorityFilter !== 'all' && item.priority !== priorityFilter) {
          return false;
        }
        if (statusFilter === 'pending' && item.completed) return false;
        if (statusFilter === 'done' && !item.completed) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'priority') {
          const pDiff = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
          if (pDiff !== 0) return pDiff;
        }
        const dateDiff = compareJalaliKeys(a.dateKey, b.dateKey);
        if (dateDiff !== 0) return dateDiff;
        if (a.startTime && b.startTime) {
          return a.startTime.localeCompare(b.startTime);
        }
        return a.kind === 'event' ? -1 : 1;
      });
  }, [items, priorityFilter, statusFilter, sortBy]);

  const groupedByDate = useMemo(() => {
    if (sortBy === 'priority') {
      return [{ key: 'all', label: 'مرتب‌سازی بر اساس اولویت', items: filteredItems }];
    }
    const groups = new Map<string, PlannerItem[]>();
    for (const item of filteredItems) {
      const list = groups.get(item.dateKey);
      if (list) list.push(item);
      else groups.set(item.dateKey, [item]);
    }
    return Array.from(groups.entries()).map(([dateKey, groupItems]) => {
      const parsed = parseJalaliKey(dateKey);
      const isToday = dateKey === todayKey;
      return {
        key: dateKey,
        dateKey,
        label: `${formatJalaliLong(parsed)}${isToday ? ' — امروز' : ''}`,
        items: groupItems,
      };
    });
  }, [filteredItems, sortBy, todayKey]);

  const totalTasks = items.filter((i) => i.kind === 'task').length;
  const completedTasks = items.filter((i) => i.kind === 'task' && i.completed).length;
  const totalEvents = items.filter((i) => i.kind === 'event').length;

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-white dark:bg-slate-900">
      {/* Sub-toolbar */}
      <div className="px-4 lg:px-6 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900/80">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          <span>{toPersianDigits(totalEvents)} رویداد</span>
          <span aria-hidden="true">·</span>
          <span>
            {toPersianDigits(completedTasks)} از {toPersianDigits(totalTasks)} وظیفه انجام‌شده
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800">
            {(
              [
                { id: 'all', label: 'همه اولویت‌ها' },
                { id: 'urgent', label: 'فوری' },
                { id: 'important', label: 'مهم' },
                { id: 'normal', label: 'عادی' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPriorityFilter(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  priorityFilter === opt.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            aria-label="فیلتر وضعیت انجام"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'pending' | 'done')}
            className="text-xs font-medium px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-600"
          >
            <option value="all">همه وضعیت‌ها</option>
            <option value="pending">انجام‌نشده</option>
            <option value="done">انجام‌شده</option>
          </select>

          <select
            aria-label="مرتب‌سازی"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'date' | 'priority')}
            className="text-xs font-medium px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-600"
          >
            <option value="date">مرتب‌سازی: تاریخ</option>
            <option value="priority">مرتب‌سازی: اولویت</option>
          </select>
        </div>
      </div>

      {/* Items List */}
      <div className="flex-1 overflow-y-auto custom-scrollbar px-4 lg:px-6 py-5">
        {filteredItems.length === 0 ? (
          <div className="max-w-md mx-auto py-16 text-center">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1.5">
              موردی با فیلترهای فعلی پیدا نشد
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-5 leading-relaxed">
              می‌توانید فیلترهای دسته‌بندی و جستجو را تغییر دهید یا یک رویداد و وظیفه جدید ثبت کنید.
            </p>
            <button
              type="button"
              onClick={onOpenNewItem}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>افزودن مورد جدید</span>
            </button>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto space-y-7">
            {groupedByDate.map((group) => (
              <section key={group.key}>
                <div className="flex items-center justify-between pb-2 mb-1 border-b border-slate-200 dark:border-slate-800">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {group.label}
                  </h3>
                  {'dateKey' in group && group.dateKey && (
                    <button
                      type="button"
                      onClick={() => onJumpToDate(group.dateKey!)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>مشاهده در تقویم</span>
                    </button>
                  )}
                </div>

                <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {group.items.map((item) => {
                    const cat = CATEGORIES[item.category];
                    const pri = PRIORITIES[item.priority];
                    const isDeleting = confirmDeleteId === item.id;
                    const recFreq = item.recurrence?.frequency;
                    const isRecurring = Boolean(recFreq && recFreq !== 'none');
                    const subtasks = item.subtasks ?? [];
                    const doneSub = subtasks.filter((s) => s.done).length;

                    return (
                      <li
                        key={item.id}
                        className="py-3 flex items-start justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/35 px-2 -mx-2 rounded-lg transition-colors"
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          {item.kind === 'task' ? (
                            <button
                              type="button"
                              onClick={() => onToggleTaskComplete(item.id, item.dateKey)}
                              aria-label={item.completed ? 'لغو تکمیل' : 'تکمیل وظیفه'}
                              className={`mt-0.5 w-4.5 h-4.5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                                item.completed
                                  ? 'bg-blue-600 border-blue-600 text-white'
                                  : 'border-slate-300 dark:border-slate-600 hover:border-blue-600'
                              }`}
                            >
                              {item.completed && <Check className="w-3 h-3 stroke-[3]" />}
                            </button>
                          ) : (
                            <span
                              className={`mt-1.5 w-2.5 h-2.5 rounded-full shrink-0 ${cat.dotClass}`}
                            />
                          )}

                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-sm font-medium leading-snug ${
                                item.completed
                                  ? 'line-through text-slate-400 dark:text-slate-500'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {item.title}
                            </p>

                            {/* Unboxed Metadata */}
                            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                              <span>{item.kind === 'event' ? 'رویداد' : 'وظیفه'}</span>
                              <span aria-hidden="true">·</span>
                              <span className={cat.textClass}>{cat.label}</span>
                              {item.priority !== 'normal' && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className={`font-medium ${pri.textClass}`}>
                                    اولویت {pri.label}
                                  </span>
                                </>
                              )}
                              {sortBy === 'priority' && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{toPersianDigits(item.dateKey.replace(/-/g, '/'))}</span>
                                </>
                              )}
                              {item.startTime && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                                    <Clock className="w-3 h-3" />
                                    {toPersianDigits(item.startTime)}
                                    {item.endTime ? ` تا ${toPersianDigits(item.endTime)}` : ''}
                                  </span>
                                </>
                              )}
                              {isRecurring && recFreq && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-0.5">
                                    <Repeat className="w-3 h-3" />
                                    {RECURRENCE_LABELS[recFreq]}
                                  </span>
                                </>
                              )}
                              {subtasks.length > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>
                                    زیرکار: {toPersianDigits(doneSub)}/{toPersianDigits(subtasks.length)}
                                  </span>
                                </>
                              )}
                              {(item.focusedMinutes ?? 0) > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-blue-600 dark:text-blue-400">
                                    {toPersianDigits(item.focusedMinutes ?? 0)} د تمرکز
                                  </span>
                                </>
                              )}
                            </div>

                            {item.postponedFromDateKey && (
                              <p className="mt-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                                منتقل‌شده از {formatShortDayMonth(item.postponedFromDateKey)}
                              </p>
                            )}

                            {item.notes && (
                              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2">
                                {item.notes}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-1 shrink-0">
                          {isDeleting ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteItem(item.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2 py-1 rounded text-xs font-medium bg-red-600 text-white hover:bg-red-700"
                              >
                                حذف شود
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 rounded text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                انصراف
                              </button>
                            </div>
                          ) : (
                            <>
                              {item.kind === 'task' && !item.completed && (
                                <button
                                  type="button"
                                  onClick={() => onStartFocus(item)}
                                  title="شروع تمرکز پومودورو"
                                  aria-label={`شروع تمرکز برای ${item.title}`}
                                  className="inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                                >
                                  <Timer className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {!isRecurring && !item.completed && (
                                <button
                                  type="button"
                                  onClick={() => onPostponeToTomorrow(item.id)}
                                  title="انتقال به فردا"
                                  aria-label={`انتقال ${item.title} به فردا`}
                                  className="inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-400 hover:text-amber-700 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors"
                                >
                                  <ArrowLeft className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onEditItem(item)}
                                aria-label={`ویرایش ${item.title}`}
                                className="inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(item.id)}
                                aria-label={`حذف ${item.title}`}
                                className="inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
