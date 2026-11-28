import { useMemo, useState } from 'react';
import { Check, Plus, Repeat } from 'lucide-react';
import { CATEGORIES, type PlannerItem } from '../types/planner';
import {
  getOccasionsForParts,
  hasOfficialHoliday,
  type OccasionVisibility,
} from '../utils/eventsEngine';
import {
  GREGORIAN_MONTHS_SHORT,
  PERSIAN_WEEKDAYS,
  PERSIAN_WEEKDAYS_SHORT,
  buildMonthGrid,
  formatJalaliShort,
  parseJalaliKey,
  toPersianDigits,
} from '../utils/jalali';
import { expandItemsForDateKeys } from '../utils/recurrence';

interface MonthViewProps {
  year: number;
  month: number;
  todayKey: string;
  selectedDateKey: string;
  items: PlannerItem[];
  occasionVisibility: OccasionVisibility;
  centeredDayMode: boolean;
  onSelectDate: (dateKey: string) => void;
  onQuickAddForDate: (dateKey: string) => void;
  onToggleTaskComplete: (itemId: string, occurrenceDateKey: string) => void;
  onEditItem: (item: PlannerItem) => void;
  onDropItemOnDate: (itemId: string, targetDateKey: string) => void;
}

export function MonthView({
  year,
  month,
  todayKey,
  selectedDateKey,
  items,
  occasionVisibility,
  centeredDayMode,
  onSelectDate,
  onQuickAddForDate,
  onToggleTaskComplete,
  onEditItem,
  onDropItemOnDate,
}: MonthViewProps) {
  const [dragOverDateKey, setDragOverDateKey] = useState<string | null>(null);
  const [draggingItemId, setDraggingItemId] = useState<string | null>(null);

  const cells = useMemo(() => buildMonthGrid(year, month, todayKey), [year, month, todayKey]);

  const occurrencesByDate = useMemo(
    () => expandItemsForDateKeys(items, cells.map((c) => c.dateKey)),
    [items, cells],
  );

  return (
    <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar bg-slate-100/80 dark:bg-slate-950 p-3 sm:p-4 lg:p-5">
      <div className="min-h-full flex flex-col gap-2.5 sm:gap-3">
        {/* Weekday Header Row (Saturday -> Friday) as separated rounded boxes */}
        <div className="grid grid-cols-7 gap-2 sm:gap-3 shrink-0">
          {PERSIAN_WEEKDAYS.map((dayName, idx) => {
            const isFriday = idx === 6;
            return (
              <div
                key={dayName}
                className={`min-w-0 py-2 px-1.5 sm:px-2 rounded-xl border text-center text-xs font-semibold truncate transition-colors ${
                  isFriday
                    ? 'bg-rose-50/85 dark:bg-rose-950/35 border-rose-200/75 dark:border-rose-900/60 text-red-600 dark:text-red-400'
                    : 'bg-white/95 dark:bg-slate-900/90 border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                <span className="hidden sm:inline">{dayName}</span>
                <span className="sm:hidden">{PERSIAN_WEEKDAYS_SHORT[idx]}</span>
              </div>
            );
          })}
        </div>

        {/* Calendar Cells Grid: strict minimum row height guarantees zero overlap */}
        <div className="flex-1 grid grid-cols-7 gap-2 sm:gap-3 auto-rows-[minmax(96px,1fr)] sm:auto-rows-[minmax(122px,1fr)]">
          {cells.map((cell, index) => {
            const occasions = getOccasionsForParts(
              cell.jalali,
              cell.gregorian,
              cell.hijri,
              occasionVisibility,
            );
            const isOfficialHoliday = hasOfficialHoliday(occasions);
            const isHoliday = cell.isFriday || isOfficialHoliday;
            const isSelected = cell.dateKey === selectedDateKey;
            const isDragOver = dragOverDateKey === cell.dateKey;
            const dayOccurrences = occurrencesByDate.get(cell.dateKey) ?? [];
            const visibleOccurrences = dayOccurrences.slice(0, 3);
            const overflowCount = dayOccurrences.length - visibleOccurrences.length;
            const primaryOccasion = occasions[0];
            const showGregMonth = cell.gregorian.gd === 1 || index === 0;
            const gregText = showGregMonth
              ? `${cell.gregorian.gd} ${GREGORIAN_MONTHS_SHORT[cell.gregorian.gm - 1]}`
              : String(cell.gregorian.gd);

            return (
              <div
                key={cell.dateKey}
                role="button"
                tabIndex={0}
                onClick={() => onSelectDate(cell.dateKey)}
                onDoubleClick={() => onQuickAddForDate(cell.dateKey)}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverDateKey !== cell.dateKey) {
                    setDragOverDateKey(cell.dateKey);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverDateKey === cell.dateKey) {
                    setDragOverDateKey(null);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverDateKey(null);
                  setDraggingItemId(null);
                  const droppedId = e.dataTransfer.getData('text/plain');
                  if (droppedId) {
                    onDropItemOnDate(droppedId, cell.dateKey);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectDate(cell.dateKey);
                  }
                }}
                aria-label={`${toPersianDigits(cell.jalali.jd)} — ${cell.gregorian.gd} ${GREGORIAN_MONTHS_SHORT[cell.gregorian.gm - 1]}`}
                className={`group relative h-full min-w-0 overflow-hidden flex flex-col p-1.5 sm:p-2.5 rounded-xl sm:rounded-2xl border text-right transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  isDragOver
                    ? 'bg-blue-50/90 dark:bg-blue-950/50 border-blue-500 ring-2 ring-blue-500/30'
                    : !cell.inCurrentMonth
                      ? 'bg-slate-50/60 dark:bg-slate-900/35 border-slate-200/55 dark:border-slate-800/50 text-slate-400 dark:text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-900/60'
                      : isHoliday
                        ? 'bg-rose-50/65 dark:bg-rose-950/25 border-rose-200/75 dark:border-rose-900/50 hover:border-rose-300 dark:hover:border-rose-800 hover:bg-rose-50/90 dark:hover:bg-rose-950/35'
                        : 'bg-white dark:bg-slate-900 border-slate-200/85 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-white dark:hover:bg-slate-800/55'
                } ${
                  isSelected && !isDragOver
                    ? 'border-blue-600 dark:border-blue-500 ring-2 ring-blue-600/20 dark:ring-blue-500/25'
                    : ''
                }`}
              >
                {/* Resting Centered Layer (shown when centeredDayMode is ON and mouse is NOT hovering) */}
                {centeredDayMode && (
                  <div
                    className={`absolute inset-0 z-10 p-2 sm:p-2.5 flex flex-col items-center justify-between transition-all duration-200 ease-out ${
                      isDragOver
                        ? 'opacity-0 scale-95 pointer-events-none'
                        : 'opacity-100 scale-100 group-hover:opacity-0 group-hover:scale-95 group-hover:pointer-events-none'
                    }`}
                  >
                    {/* Quiet top indicator dots when items exist on this day */}
                    <div className="w-full h-3 flex items-center justify-end gap-1">
                      {dayOccurrences.length > 0 && (
                        <>
                          {dayOccurrences.slice(0, 4).map((occ) => (
                            <span
                              key={`dot-${occ.item.id}-${occ.occurrenceDateKey}`}
                              className={`w-1.5 h-1.5 rounded-full ${
                                CATEGORIES[occ.item.category].dotClass
                              } ${!cell.inCurrentMonth ? 'opacity-50' : ''}`}
                            />
                          ))}
                          {dayOccurrences.length > 4 && (
                            <span className="text-[9px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                              +{toPersianDigits(dayOccurrences.length - 4)}
                            </span>
                          )}
                        </>
                      )}
                    </div>

                    {/* Center: Large Jalali Numeral + Small Gregorian tucked below-left */}
                    <div className="flex-1 flex items-center justify-center">
                      <div className="inline-flex flex-col items-center min-w-[42px] sm:min-w-[52px]">
                        <span
                          className={`inline-flex items-center justify-center tabular-nums leading-none transition-colors ${
                            cell.isToday
                              ? 'min-w-[40px] sm:min-w-[46px] h-[40px] sm:h-[46px] px-2 rounded-2xl bg-blue-600 text-white text-xl sm:text-2xl font-bold'
                              : !cell.inCurrentMonth
                                ? isHoliday
                                  ? 'text-2xl sm:text-[30px] font-bold text-red-300 dark:text-red-500/45'
                                  : 'text-2xl sm:text-[30px] font-bold text-slate-300 dark:text-slate-600'
                                : isHoliday
                                  ? 'text-2xl sm:text-[30px] font-bold text-red-600 dark:text-red-400'
                                  : 'text-2xl sm:text-[30px] font-bold text-slate-800 dark:text-slate-100'
                          }`}
                        >
                          {toPersianDigits(cell.jalali.jd)}
                        </span>

                        {/* Gregorian numeral small, underneath on the left side (RTL end) */}
                        <div className="w-full flex justify-end mt-1">
                          <span
                            dir="ltr"
                            className={`font-mono text-[10px] sm:text-[11px] leading-none tabular-nums select-none ${
                              !cell.inCurrentMonth
                                ? 'text-slate-300 dark:text-slate-700'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {gregText}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Occasion Caption: always visible cleanly at rest */}
                    <div className="w-full min-h-[15px] flex items-center justify-center px-0.5">
                      {primaryOccasion && (
                        <p
                          title={occasions.map((o) => o.title).join(' | ')}
                          className={`max-w-full text-[9.5px] sm:text-[10.5px] leading-tight truncate text-center ${
                            primaryOccasion.isHoliday
                              ? 'text-red-600 dark:text-red-400 font-medium'
                              : 'text-slate-500 dark:text-slate-400'
                          } ${!cell.inCurrentMonth ? 'opacity-50' : ''}`}
                        >
                          {primaryOccasion.title}
                          {occasions.length > 1
                            ? ` (+${toPersianDigits(occasions.length - 1)})`
                            : ''}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Classic / Hover Detailed Layer */}
                <div
                  className={`flex flex-col flex-1 min-h-0 transition-all duration-200 ease-out ${
                    centeredDayMode
                      ? isDragOver
                        ? 'opacity-100 scale-100'
                        : 'opacity-0 scale-[0.97] pointer-events-none group-hover:opacity-100 group-hover:scale-100 group-hover:pointer-events-auto'
                      : 'opacity-100'
                  }`}
                >
                  {/* Top Row: Jalali Numeral (Right) + Quick Add + Gregorian Equivalent (Left) */}
                  <div className="flex items-start justify-between gap-1 mb-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-flex items-center justify-center w-7 h-7 rounded-xl text-sm font-semibold tabular-nums transition-colors ${
                          cell.isToday
                            ? 'bg-blue-600 text-white'
                            : !cell.inCurrentMonth
                              ? isHoliday
                                ? 'text-red-400/70 dark:text-red-500/50'
                                : 'text-slate-400 dark:text-slate-600'
                              : isHoliday
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {toPersianDigits(cell.jalali.jd)}
                      </span>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onQuickAddForDate(cell.dateKey);
                        }}
                        title="افزودن مورد در این روز"
                        aria-label="افزودن مورد در این روز"
                        className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 inline-flex items-center justify-center w-5.5 h-5.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/60 transition-all"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <span
                      dir="ltr"
                      className={`font-mono text-[10px] sm:text-[11px] tabular-nums pt-1 select-none ${
                        !cell.inCurrentMonth
                          ? 'text-slate-300 dark:text-slate-700'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {gregText}
                    </span>
                  </div>

                  {/* Official Occasion Preview */}
                  {primaryOccasion && (
                    <p
                      title={occasions.map((o) => o.title).join(' | ')}
                      className={`hidden sm:block text-[10.5px] leading-snug truncate mb-1 px-0.5 ${
                        primaryOccasion.isHoliday
                          ? 'text-red-600 dark:text-red-400 font-medium'
                          : 'text-slate-500 dark:text-slate-400'
                      } ${!cell.inCurrentMonth ? 'opacity-55' : ''}`}
                    >
                      {primaryOccasion.title}
                    </p>
                  )}

                  {/* User Events & Tasks Preview (Draggable) */}
                  <div className="flex-1 flex flex-col gap-1 overflow-hidden">
                    {visibleOccurrences.map((occ) => {
                      const { item } = occ;
                      const cat = CATEGORIES[item.category];
                      const postponedLabel = item.postponedFromDateKey
                        ? ` (منتقل‌شده از ${formatJalaliShort(parseJalaliKey(item.postponedFromDateKey))})`
                        : '';
                      return (
                        <div
                          key={`${item.id}-${occ.occurrenceDateKey}`}
                          draggable={!occ.isRecurringInstance}
                          onDragStart={(e) => {
                            e.stopPropagation();
                            e.dataTransfer.setData('text/plain', item.id);
                            e.dataTransfer.effectAllowed = 'move';
                            setDraggingItemId(item.id);
                          }}
                          onDragEnd={() => {
                            setDraggingItemId(null);
                            setDragOverDateKey(null);
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditItem(item);
                          }}
                          title={`${item.title}${postponedLabel}${!occ.isRecurringInstance ? ' — برای جابه‌جایی بکشید' : ''}`}
                          className={`flex items-center gap-1.5 px-1.5 py-0.5 rounded-md text-[11px] leading-tight transition-all ${cat.softBgClass} hover:brightness-95 dark:hover:brightness-110 ${
                            !occ.isRecurringInstance
                              ? 'cursor-grab active:cursor-grabbing'
                              : 'cursor-pointer'
                          } ${draggingItemId === item.id ? 'opacity-45' : ''}`}
                        >
                          {item.kind === 'task' ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleTaskComplete(item.id, occ.occurrenceDateKey);
                              }}
                              aria-label={
                                occ.isCompletedOnDate ? 'لغو تکمیل وظیفه' : 'تکمیل وظیفه'
                              }
                              className={`w-3.5 h-3.5 rounded-[3px] border flex items-center justify-center shrink-0 transition-colors ${
                                occ.isCompletedOnDate
                                  ? 'bg-slate-600 border-slate-600 text-white dark:bg-slate-400 dark:border-slate-400 dark:text-slate-950'
                                  : 'border-slate-400 dark:border-slate-500 bg-white/80 dark:bg-slate-900/70'
                              }`}
                            >
                              {occ.isCompletedOnDate && (
                                <Check className="w-2.5 h-2.5 stroke-[3]" />
                              )}
                            </button>
                          ) : (
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${cat.dotClass}`}
                            />
                          )}

                          {item.kind === 'event' && item.startTime && (
                            <span className="hidden md:inline text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                              {toPersianDigits(item.startTime)}
                            </span>
                          )}

                          <span
                            className={`truncate ${
                              occ.isCompletedOnDate
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-800 dark:text-slate-200 font-medium'
                            }`}
                          >
                            {item.title}
                          </span>

                          {occ.isRecurringInstance && (
                            <Repeat className="w-2.5 h-2.5 text-slate-400 shrink-0 mr-auto" />
                          )}
                        </div>
                      );
                    })}

                    {overflowCount > 0 && (
                      <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 px-1 pt-0.5 tabular-nums">
                        +{toPersianDigits(overflowCount)} مورد دیگر
                      </span>
                    )}
                  </div>

                  {/* Compact mobile indicator dots (only needed when centeredDayMode is OFF) */}
                  {!centeredDayMode && dayOccurrences.length > 0 && (
                    <div className="flex sm:hidden items-center gap-0.5 mt-auto pt-1">
                      {dayOccurrences.slice(0, 4).map((occ) => (
                        <span
                          key={`${occ.item.id}-${occ.occurrenceDateKey}`}
                          className={`w-1.5 h-1.5 rounded-full ${CATEGORIES[occ.item.category].dotClass}`}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
