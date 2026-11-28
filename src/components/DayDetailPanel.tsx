import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Pencil,
  Plus,
  Repeat,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  PRIORITIES,
  RECURRENCE_LABELS,
  type PlannerItem,
  type ResolvedOccurrence,
} from '../types/planner';
import {
  OCCASION_SOURCE_LABELS,
  getOccasionsForParts,
  hasOfficialHoliday,
  type OccasionVisibility,
} from '../utils/eventsEngine';
import {
  JALALI_MONTHS,
  formatGregorianLong,
  formatHijriLong,
  formatJalaliLong,
  getPersianWeekday,
  parseJalaliKey,
  toGregorian,
  toHijri,
  toPersianDigits,
} from '../utils/jalali';

interface DayDetailPanelProps {
  selectedDateKey: string;
  todayKey: string;
  occurrences: ResolvedOccurrence[];
  occasionVisibility: OccasionVisibility;
  onQuickAddTask: (dateKey: string, title: string) => void;
  onOpenAddModal: (dateKey: string) => void;
  onEditItem: (item: PlannerItem) => void;
  onDeleteItem: (id: string) => void;
  onToggleTaskComplete: (itemId: string, occurrenceDateKey: string) => void;
  onToggleSubtask: (itemId: string, subtaskId: string) => void;
  onPostponeToTomorrow: (itemId: string) => void;
  onStartFocus: (item: PlannerItem) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

function formatShortDayMonth(dateKey: string): string {
  const p = parseJalaliKey(dateKey);
  return `${toPersianDigits(p.jd)} ${JALALI_MONTHS[p.jm - 1] ?? ''}`;
}

export function DayDetailPanel({
  selectedDateKey,
  todayKey,
  occurrences,
  occasionVisibility,
  onQuickAddTask,
  onOpenAddModal,
  onEditItem,
  onDeleteItem,
  onToggleTaskComplete,
  onToggleSubtask,
  onPostponeToTomorrow,
  onStartFocus,
  mobileOpen,
  onCloseMobile,
}: DayDetailPanelProps) {
  const [quickTitle, setQuickTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const jalali = parseJalaliKey(selectedDateKey);
  const gregorian = toGregorian(jalali.jy, jalali.jm, jalali.jd);
  const hijri = toHijri(gregorian.gy, gregorian.gm, gregorian.gd);
  const weekday = getPersianWeekday(jalali.jy, jalali.jm, jalali.jd);
  const isFriday = weekday === 6;
  const isToday = selectedDateKey === todayKey;

  const occasions = getOccasionsForParts(
    jalali,
    gregorian,
    hijri,
    occasionVisibility,
  );
  const isOfficialHoliday = hasOfficialHoliday(occasions);

  const events = occurrences.filter((o) => o.item.kind === 'event');
  const tasks = occurrences.filter((o) => o.item.kind === 'task');
  const completedTasksCount = tasks.filter((t) => t.isCompletedOnDate).length;

  const handleQuickSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed) return;
    onQuickAddTask(selectedDateKey, trimmed);
    setQuickTitle('');
  };

  const panelBody = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      {/* Header: Selected Date + Gregorian + Hijri + Holiday Status */}
      <div className="p-4 lg:p-5 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
              <span>جزئیات روز</span>
              {isToday && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-blue-600 dark:text-blue-400 font-medium">
                    امروز
                  </span>
                </>
              )}
              {(isOfficialHoliday || isFriday) && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-red-600 dark:text-red-400 font-medium">
                    {isOfficialHoliday ? 'تعطیل رسمی' : 'تعطیل پایان هفته'}
                  </span>
                </>
              )}
            </div>
            <h2
              className={`text-base font-bold leading-snug ${
                isOfficialHoliday || isFriday
                  ? 'text-red-700 dark:text-red-400'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {formatJalaliLong(jalali)}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span dir="ltr" className="font-mono text-[11px]">
                {formatGregorianLong(gregorian)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{formatHijriLong(hijri)}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="بستن جزئیات روز"
            className="xl:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Inline Quick Add Task */}
        <form onSubmit={handleQuickSubmit} className="mt-4 flex items-center gap-2">
          <input
            type="text"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder="افزودن سریع وظیفه برای این روز..."
            className="flex-1 min-w-0 px-3 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 dark:focus:border-blue-500"
          />
          <button
            type="submit"
            disabled={!quickTitle.trim()}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 disabled:opacity-40 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            ثبت
          </button>
        </form>
      </div>

      {/* Scrollable Sections */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 lg:p-5 space-y-6">
        {/* 1. Official Occasions */}
        {occasions.length > 0 && (
          <section>
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">
              مناسبت‌های تقویمی ({toPersianDigits(occasions.length)})
            </h3>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {occasions.map((occ) => (
                <li key={`${occ.source}-${occ.id}`} className="py-2 first:pt-0 last:pb-0">
                  <p
                    className={`text-xs font-medium leading-relaxed ${
                      occ.isHoliday
                        ? 'text-red-700 dark:text-red-400'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {occ.title}
                  </p>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                    <span>{OCCASION_SOURCE_LABELS[occ.source]}</span>
                    {occ.isHoliday && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-red-600 dark:text-red-400 font-medium">
                          تعطیل رسمی
                        </span>
                      </>
                    )}
                    {occ.gregorianDate && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span dir="ltr" className="font-mono text-[10.5px]">
                          {occ.gregorianDate}
                        </span>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* 2. Scheduled Events */}
        <section
          className={
            occasions.length > 0
              ? 'pt-4 border-t border-slate-200/80 dark:border-slate-800'
              : ''
          }
        >
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              رویدادها ({toPersianDigits(events.length)})
            </h3>
            <button
              type="button"
              onClick={() => onOpenAddModal(selectedDateKey)}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>رویداد جدید</span>
            </button>
          </div>

          {events.length === 0 ? (
            <p className="text-xs text-slate-400 dark:text-slate-500 py-1">
              رویدادی برای این روز ثبت نشده است.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {events.map((occ) => {
                const ev = occ.item;
                const cat = CATEGORIES[ev.category];
                const pri = PRIORITIES[ev.priority];
                const isDeleting = confirmDeleteId === ev.id;
                const recFreq = ev.recurrence?.frequency;

                return (
                  <li key={`${ev.id}-${occ.occurrenceDateKey}`} className="py-2.5 first:pt-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${cat.dotClass}`} />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug">
                            {ev.title}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {ev.startTime && (
                              <span className="inline-flex items-center gap-1 font-mono">
                                <Clock className="w-3 h-3" />
                                {toPersianDigits(ev.startTime)}
                                {ev.endTime ? ` – ${toPersianDigits(ev.endTime)}` : ''}
                              </span>
                            )}
                            {ev.startTime && <span aria-hidden="true">·</span>}
                            <span className={cat.textClass}>{cat.label}</span>
                            {ev.priority !== 'normal' && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className={`font-medium ${pri.textClass}`}>
                                  {pri.label}
                                </span>
                              </>
                            )}
                            {recFreq && recFreq !== 'none' && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-0.5 text-slate-500 dark:text-slate-400">
                                  <Repeat className="w-3 h-3" />
                                  {RECURRENCE_LABELS[recFreq]}
                                </span>
                              </>
                            )}
                          </div>

                          {/* Postponed Origin Tag */}
                          {ev.postponedFromDateKey && (
                            <p className="mt-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                              منتقل‌شده از {formatShortDayMonth(ev.postponedFromDateKey)}
                            </p>
                          )}

                          {ev.notes && (
                            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed whitespace-pre-line">
                              {ev.notes}
                            </p>
                          )}

                          {/* Quick Action Row: Manual Postpone to Tomorrow */}
                          {!occ.isRecurringInstance && (
                            <div className="mt-2 flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => onPostponeToTomorrow(ev.id)}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-amber-700 dark:hover:text-amber-400 transition-colors"
                              >
                                <ArrowLeft className="w-3 h-3" />
                                <span>انتقال به فردا</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        {isDeleting ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteItem(ev.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-0.5 rounded text-[11px] font-medium bg-red-600 text-white"
                            >
                              حذف
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-1.5 py-0.5 rounded text-[11px] text-slate-500"
                            >
                              لغو
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => onEditItem(ev)}
                              aria-label={`ویرایش ${ev.title}`}
                              className="w-7 h-7 inline-flex items-center justify-center rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(ev.id)}
                              aria-label={`حذف ${ev.title}`}
                              className="w-7 h-7 inline-flex items-center justify-center rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* 3. Checkable Tasks (with Subtasks, Focus Timer, and Manual Postpone to Tomorrow) */}
        <section className="pt-4 border-t border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              وظایف روز ({toPersianDigits(tasks.length)})
            </h3>
            {tasks.length > 0 && (
              <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                {toPersianDigits(completedTasksCount)} از {toPersianDigits(tasks.length)} انجام‌شده
              </span>
            )}
          </div>

          {tasks.length === 0 ? (
            <p className="text-xs text-slate-400 dark:text-slate-500 py-1">
              وظیفه‌ای برای این تاریخ ثبت نشده است.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {tasks.map((occ) => {
                const task = occ.item;
                const cat = CATEGORIES[task.category];
                const pri = PRIORITIES[task.priority];
                const isDeleting = confirmDeleteId === task.id;
                const recFreq = task.recurrence?.frequency;
                const subtasks = task.subtasks ?? [];
                const doneSubtasks = subtasks.filter((s) => s.done).length;

                return (
                  <li key={`${task.id}-${occ.occurrenceDateKey}`} className="py-2.5 first:pt-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => onToggleTaskComplete(task.id, occ.occurrenceDateKey)}
                          aria-label={occ.isCompletedOnDate ? 'لغو تکمیل وظیفه' : 'تکمیل وظیفه'}
                          className={`mt-0.5 w-4.5 h-4.5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                            occ.isCompletedOnDate
                              ? 'bg-blue-600 border-blue-600 text-white'
                              : 'border-slate-300 dark:border-slate-600 hover:border-blue-600'
                          }`}
                        >
                          {occ.isCompletedOnDate && <Check className="w-3 h-3 stroke-[3]" />}
                        </button>

                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-sm font-medium leading-snug ${
                              occ.isCompletedOnDate
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {task.title}
                          </p>

                          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            <span className={cat.textClass}>{cat.label}</span>
                            {task.priority !== 'normal' && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className={`font-medium ${pri.textClass}`}>
                                  {pri.label}
                                </span>
                              </>
                            )}
                            {task.startTime && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono">{toPersianDigits(task.startTime)}</span>
                              </>
                            )}
                            {recFreq && recFreq !== 'none' && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-0.5">
                                  <Repeat className="w-3 h-3" />
                                  {RECURRENCE_LABELS[recFreq]}
                                </span>
                              </>
                            )}
                            {(task.focusedMinutes ?? 0) > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-blue-600 dark:text-blue-400">
                                  {toPersianDigits(task.focusedMinutes ?? 0)} د تمرکز
                                </span>
                              </>
                            )}
                          </div>

                          {/* Postponed Origin Tag */}
                          {task.postponedFromDateKey && (
                            <p className="mt-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                              منتقل‌شده از {formatShortDayMonth(task.postponedFromDateKey)}
                            </p>
                          )}

                          {task.notes && (
                            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed whitespace-pre-line">
                              {task.notes}
                            </p>
                          )}

                          {/* Interactive Subtasks Checklist */}
                          {subtasks.length > 0 && (
                            <div className="mt-2 pt-1.5 border-t border-slate-100 dark:border-slate-800/70 space-y-1">
                              <div className="flex items-center justify-between text-[10.5px] text-slate-400 dark:text-slate-500 tabular-nums">
                                <span>زیرکارها</span>
                                <span>
                                  {toPersianDigits(doneSubtasks)} از {toPersianDigits(subtasks.length)}
                                </span>
                              </div>
                              {subtasks.map((sub) => (
                                <button
                                  key={sub.id}
                                  type="button"
                                  onClick={() => onToggleSubtask(task.id, sub.id)}
                                  className="w-full flex items-center gap-2 py-0.5 text-right group"
                                >
                                  <span
                                    className={`w-3.5 h-3.5 rounded-[4px] border flex items-center justify-center shrink-0 transition-colors ${
                                      sub.done
                                        ? 'bg-emerald-600 border-emerald-600 text-white'
                                        : 'border-slate-300 dark:border-slate-600 group-hover:border-blue-600'
                                    }`}
                                  >
                                    {sub.done && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                  </span>
                                  <span
                                    className={`text-xs truncate ${
                                      sub.done
                                        ? 'line-through text-slate-400 dark:text-slate-500'
                                        : 'text-slate-700 dark:text-slate-300'
                                    }`}
                                  >
                                    {sub.title}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}

                          {/* Task Quick Actions: Pomodoro Focus + Manual Postpone to Tomorrow */}
                          {!occ.isCompletedOnDate && (
                            <div className="mt-2 flex flex-wrap items-center gap-3">
                              <button
                                type="button"
                                onClick={() => onStartFocus(task)}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
                              >
                                <Timer className="w-3 h-3" />
                                <span>شروع تمرکز</span>
                              </button>
                              {!occ.isRecurringInstance && (
                                <button
                                  type="button"
                                  onClick={() => onPostponeToTomorrow(task.id)}
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-amber-700 dark:hover:text-amber-400 transition-colors"
                                >
                                  <ArrowLeft className="w-3 h-3" />
                                  <span>انتقال به فردا</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        {isDeleting ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteItem(task.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-0.5 rounded text-[11px] font-medium bg-red-600 text-white"
                            >
                              حذف
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-1.5 py-0.5 rounded text-[11px] text-slate-500"
                            >
                              لغو
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => onEditItem(task)}
                              aria-label={`ویرایش ${task.title}`}
                              className="w-7 h-7 inline-flex items-center justify-center rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(task.id)}
                              aria-label={`حذف ${task.title}`}
                              className="w-7 h-7 inline-flex items-center justify-center rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Bottom Action */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => onOpenAddModal(selectedDateKey)}
          className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>افزودن رویداد یا وظیفه با جزئیات کامل</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden xl:block w-[360px] shrink-0 h-full overflow-hidden">
        {panelBody}
      </aside>

      {mobileOpen && (
        <div className="xl:hidden fixed inset-0 z-40 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[360px] max-w-[92vw] h-full shadow-xl">
            {panelBody}
          </aside>
        </div>
      )}
    </>
  );
}
