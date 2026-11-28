import { useEffect, useMemo, useState } from 'react';
import { Check, Plus, Repeat } from 'lucide-react';
import {
  CATEGORIES,
  type PlannerItem,
  type ResolvedOccurrence,
} from '../types/planner';
import {
  getOccasionsForParts,
  hasOfficialHoliday,
  type OccasionVisibility,
} from '../utils/eventsEngine';
import {
  GREGORIAN_MONTHS_SHORT,
  PERSIAN_WEEKDAYS,
  addDaysJalali,
  formatJalaliKey,
  getPersianWeekday,
  pad2,
  parseJalaliKey,
  toGregorian,
  toHijri,
  toPersianDigits,
} from '../utils/jalali';
import { expandItemsForDateKeys } from '../utils/recurrence';

interface WeekViewProps {
  selectedDateKey: string;
  todayKey: string;
  items: PlannerItem[];
  occasionVisibility: OccasionVisibility;
  onSelectDate: (dateKey: string) => void;
  onQuickAddAtSlot: (dateKey: string, startTime?: string, endTime?: string) => void;
  onEditItem: (item: PlannerItem) => void;
  onToggleTaskComplete: (itemId: string, occurrenceDateKey: string) => void;
  onDropItemOnDate: (itemId: string, targetDateKey: string, targetHour?: number) => void;
}

const START_HOUR = 6;
const END_HOUR = 24;
const HOUR_HEIGHT = 54; // px per hour
const HOURS = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i);

function parseTimeToMinutes(hhmm?: string): number | null {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm)) return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

export function WeekView({
  selectedDateKey,
  todayKey,
  items,
  occasionVisibility,
  onSelectDate,
  onQuickAddAtSlot,
  onEditItem,
  onToggleTaskComplete,
  onDropItemOnDate,
}: WeekViewProps) {
  const [dragOverSlot, setDragOverSlot] = useState<string | null>(null);
  const [nowMinutes, setNowMinutes] = useState<number>(() => {
    const n = new Date();
    return n.getHours() * 60 + n.getMinutes();
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      const n = new Date();
      setNowMinutes(n.getHours() * 60 + n.getMinutes());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const weekDays = useMemo(() => {
    const anchor = parseJalaliKey(selectedDateKey);
    const wIdx = getPersianWeekday(anchor.jy, anchor.jm, anchor.jd);
    const saturday = addDaysJalali(anchor, -wIdx);

    return Array.from({ length: 7 }, (_, i) => {
      const jalali = addDaysJalali(saturday, i);
      const gregorian = toGregorian(jalali.jy, jalali.jm, jalali.jd);
      const hijri = toHijri(gregorian.gy, gregorian.gm, gregorian.gd);
      const dateKey = formatJalaliKey(jalali);
      const occasions = getOccasionsForParts(jalali, gregorian, hijri, occasionVisibility);
      const isHoliday = i === 6 || hasOfficialHoliday(occasions);
      return {
        jalali,
        gregorian,
        hijri,
        dateKey,
        weekdayName: PERSIAN_WEEKDAYS[i],
        occasions,
        isHoliday,
        isToday: dateKey === todayKey,
        isSelected: dateKey === selectedDateKey,
      };
    });
  }, [selectedDateKey, todayKey, occasionVisibility]);

  const occurrencesByDate = useMemo(
    () => expandItemsForDateKeys(items, weekDays.map((d) => d.dateKey)),
    [items, weekDays],
  );

  const nowTopPx =
    nowMinutes >= START_HOUR * 60 && nowMinutes <= END_HOUR * 60
      ? ((nowMinutes - START_HOUR * 60) / 60) * HOUR_HEIGHT
      : null;

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-100/80 dark:bg-slate-950 p-3 sm:p-4 overflow-hidden">
      <div className="flex-1 flex flex-col min-h-0 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {/* Scrollable horizontal wrapper on narrow viewports */}
        <div className="flex-1 flex flex-col min-h-0 overflow-auto custom-scrollbar">
          <div className="min-w-[780px] flex flex-col">
            {/* Sticky Day Columns Header */}
            <div className="sticky top-0 z-20 grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs">
              <div className="py-2.5 px-1 text-center text-[10px] font-medium text-slate-400 border-l border-slate-200/80 dark:border-slate-800 flex items-end justify-center">
                ساعت
              </div>
              {weekDays.map((day) => (
                <button
                  key={day.dateKey}
                  type="button"
                  onClick={() => onSelectDate(day.dateKey)}
                  className={`py-2.5 px-2 text-center border-l last:border-l-0 border-slate-200/80 dark:border-slate-800 transition-colors ${
                    day.isSelected
                      ? 'bg-blue-50/70 dark:bg-blue-950/35'
                      : day.isHoliday
                        ? 'bg-rose-50/50 dark:bg-rose-950/20'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div
                    className={`text-[11px] font-medium ${
                      day.isHoliday
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {day.weekdayName}
                  </div>
                  <div className="mt-1 flex items-center justify-center gap-1.5">
                    <span
                      className={`inline-flex items-center justify-center w-7 h-7 rounded-xl text-sm font-bold tabular-nums ${
                        day.isToday
                          ? 'bg-blue-600 text-white'
                          : day.isHoliday
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {toPersianDigits(day.jalali.jd)}
                    </span>
                    <span dir="ltr" className="font-mono text-[10px] text-slate-400 tabular-nums">
                      {day.gregorian.gd} {GREGORIAN_MONTHS_SHORT[day.gregorian.gm - 1]}
                    </span>
                  </div>
                  {day.occasions[0] && (
                    <p
                      title={day.occasions.map((o) => o.title).join(' | ')}
                      className={`mt-1 text-[10px] truncate ${
                        day.occasions[0].isHoliday
                          ? 'text-red-600 dark:text-red-400 font-medium'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {day.occasions[0].title}
                    </p>
                  )}
                </button>
              ))}
            </div>

            {/* All-Day / Untimed Strip */}
            <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50">
              <div className="p-2 text-center text-[10px] font-medium text-slate-400 border-l border-slate-200/80 dark:border-slate-800 flex items-center justify-center">
                کل روز
              </div>
              {weekDays.map((day) => {
                const occs = occurrencesByDate.get(day.dateKey) ?? [];
                const untimed = occs.filter((o) => !o.item.startTime);
                const dropKey = `allday-${day.dateKey}`;

                return (
                  <div
                    key={dropKey}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverSlot(dropKey);
                    }}
                    onDragLeave={() => setDragOverSlot(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOverSlot(null);
                      const draggedId = e.dataTransfer.getData('text/plain');
                      if (draggedId) onDropItemOnDate(draggedId, day.dateKey);
                    }}
                    className={`min-h-[44px] p-1.5 border-l last:border-l-0 border-slate-200/80 dark:border-slate-800 flex flex-col gap-1 transition-colors ${
                      dragOverSlot === dropKey ? 'bg-blue-50 dark:bg-blue-950/40' : ''
                    }`}
                  >
                    {untimed.map((occ) => {
                      const cat = CATEGORIES[occ.item.category];
                      return (
                        <div
                          key={`${occ.item.id}-${occ.occurrenceDateKey}`}
                          draggable={!occ.isRecurringInstance}
                          onDragStart={(e) => {
                            e.dataTransfer.setData('text/plain', occ.item.id);
                          }}
                          onClick={() => onEditItem(occ.item)}
                          className={`flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] cursor-pointer ${cat.softBgClass} hover:brightness-95`}
                        >
                          {occ.item.kind === 'task' ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleTaskComplete(occ.item.id, occ.occurrenceDateKey);
                              }}
                              aria-label="تغییر وضعیت وظیفه"
                              className={`w-3.5 h-3.5 rounded-[3px] border flex items-center justify-center shrink-0 ${
                                occ.isCompletedOnDate
                                  ? 'bg-blue-600 border-blue-600 text-white'
                                  : 'border-slate-400 bg-white dark:bg-slate-900'
                              }`}
                            >
                              {occ.isCompletedOnDate && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                            </button>
                          ) : (
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cat.dotClass}`} />
                          )}
                          <span
                            className={`truncate ${
                              occ.isCompletedOnDate
                                ? 'line-through text-slate-400'
                                : 'text-slate-800 dark:text-slate-200 font-medium'
                            }`}
                          >
                            {occ.item.title}
                          </span>
                          {occ.isRecurringInstance && (
                            <Repeat className="w-2.5 h-2.5 text-slate-400 shrink-0 mr-auto" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {/* Hourly Timeline Grid (06:00 -> 24:00) */}
            <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] relative">
              {/* Time Axis Column */}
              <div className="border-l border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/30">
                {HOURS.map((h) => (
                  <div
                    key={h}
                    style={{ height: `${HOUR_HEIGHT}px` }}
                    className="relative pr-1.5 text-center border-b border-slate-100 dark:border-slate-800/70"
                  >
                    <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500 tabular-nums -top-2 relative bg-slate-50 dark:bg-slate-900 px-1 rounded">
                      {toPersianDigits(`${pad2(h)}:00`)}
                    </span>
                  </div>
                ))}
              </div>

              {/* 7 Day Columns */}
              {weekDays.map((day) => {
                const occs = occurrencesByDate.get(day.dateKey) ?? [];
                const timed: ResolvedOccurrence[] = occs.filter((o) => Boolean(o.item.startTime));

                return (
                  <div
                    key={day.dateKey}
                    className={`relative border-l last:border-l-0 border-slate-200/80 dark:border-slate-800 ${
                      day.isHoliday ? 'bg-rose-50/20 dark:bg-rose-950/10' : ''
                    }`}
                  >
                    {/* Clickable & Droppable Hour Slots */}
                    {HOURS.map((h) => {
                      const slotKey = `${day.dateKey}-${h}`;
                      return (
                        <div
                          key={slotKey}
                          style={{ height: `${HOUR_HEIGHT}px` }}
                          onClick={() =>
                            onQuickAddAtSlot(
                              day.dateKey,
                              `${pad2(h)}:00`,
                              `${pad2(Math.min(23, h + 1))}:00`,
                            )
                          }
                          onDragOver={(e) => {
                            e.preventDefault();
                            setDragOverSlot(slotKey);
                          }}
                          onDragLeave={() => setDragOverSlot(null)}
                          onDrop={(e) => {
                            e.preventDefault();
                            setDragOverSlot(null);
                            const draggedId = e.dataTransfer.getData('text/plain');
                            if (draggedId) onDropItemOnDate(draggedId, day.dateKey, h);
                          }}
                          className={`group border-b border-slate-100 dark:border-slate-800/70 transition-colors cursor-pointer relative ${
                            dragOverSlot === slotKey
                              ? 'bg-blue-100/70 dark:bg-blue-950/50'
                              : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/30'
                          }`}
                        >
                          <span className="opacity-0 group-hover:opacity-100 absolute top-1 left-1 text-slate-400 pointer-events-none">
                            <Plus className="w-3 h-3" />
                          </span>
                        </div>
                      );
                    })}

                    {/* Current Time Indicator Line on Today */}
                    {day.isToday && nowTopPx !== null && (
                      <div
                        style={{ top: `${nowTopPx}px` }}
                        className="pointer-events-none absolute inset-x-0 z-10 flex items-center"
                      >
                        <span className="w-2 h-2 rounded-full bg-blue-600 -mr-1 shrink-0" />
                        <span className="h-[1.5px] w-full bg-blue-600" />
                      </div>
                    )}

                    {/* Positioned Time Blocks */}
                    {timed.map((occ, idx) => {
                      const startMin = parseTimeToMinutes(occ.item.startTime) ?? START_HOUR * 60;
                      const rawEnd = parseTimeToMinutes(occ.item.endTime);
                      const endMin =
                        rawEnd !== null && rawEnd > startMin ? rawEnd : startMin + 45;

                      const clampedStart = Math.max(START_HOUR * 60, startMin);
                      const clampedEnd = Math.min(END_HOUR * 60, Math.max(clampedStart + 30, endMin));
                      const topPx = ((clampedStart - START_HOUR * 60) / 60) * HOUR_HEIGHT;
                      const heightPx = Math.max(28, ((clampedEnd - clampedStart) / 60) * HOUR_HEIGHT - 2);
                      const cat = CATEGORIES[occ.item.category];

                      return (
                        <div
                          key={`${occ.item.id}-${occ.occurrenceDateKey}-${idx}`}
                          draggable={!occ.isRecurringInstance}
                          onDragStart={(e) => {
                            e.dataTransfer.setData('text/plain', occ.item.id);
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditItem(occ.item);
                          }}
                          style={{ top: `${topPx + 1}px`, height: `${heightPx}px` }}
                          className={`absolute inset-x-1 z-10 rounded-xl px-2 py-1 border border-slate-200/80 dark:border-slate-700/80 ${cat.softBgClass} cursor-pointer overflow-hidden flex flex-col justify-start shadow-xs hover:brightness-95 dark:hover:brightness-110 transition-all`}
                        >
                          <div className="flex items-center gap-1 min-w-0">
                            {occ.item.kind === 'task' ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onToggleTaskComplete(occ.item.id, occ.occurrenceDateKey);
                                }}
                                aria-label="تکمیل وظیفه"
                                className={`w-3.5 h-3.5 rounded-[3px] border flex items-center justify-center shrink-0 ${
                                  occ.isCompletedOnDate
                                    ? 'bg-blue-600 border-blue-600 text-white'
                                    : 'border-slate-400 bg-white dark:bg-slate-900'
                                }`}
                              >
                                {occ.isCompletedOnDate && (
                                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                                )}
                              </button>
                            ) : (
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cat.dotClass}`} />
                            )}
                            <span
                              className={`text-[11px] font-semibold truncate ${
                                occ.isCompletedOnDate
                                  ? 'line-through text-slate-400'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {occ.item.title}
                            </span>
                          </div>
                          {heightPx >= 42 && (
                            <div className="mt-0.5 flex items-center gap-1 text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              <span>
                                {toPersianDigits(occ.item.startTime ?? '')}
                                {occ.item.endTime ? ` – ${toPersianDigits(occ.item.endTime)}` : ''}
                              </span>
                              {occ.isRecurringInstance && <Repeat className="w-2.5 h-2.5" />}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
