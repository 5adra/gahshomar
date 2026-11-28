import { useMemo } from 'react';
import { CATEGORIES, type PlannerItem } from '../types/planner';
import {
  getOccasionsForParts,
  hasOfficialHoliday,
  type OccasionVisibility,
} from '../utils/eventsEngine';
import {
  JALALI_MONTHS,
  PERSIAN_WEEKDAYS_SHORT,
  formatJalaliKey,
  getMonthGregorianSpan,
  getPersianWeekday,
  jalaaliMonthLength,
  toGregorian,
  toHijri,
  toPersianDigits,
} from '../utils/jalali';
import { expandItemsForDateKeys } from '../utils/recurrence';

interface YearViewProps {
  year: number;
  todayKey: string;
  selectedDateKey: string;
  items: PlannerItem[];
  occasionVisibility: OccasionVisibility;
  onSelectMonth: (month: number) => void;
  onSelectDayInYear: (month: number, day: number) => void;
}

export function YearView({
  year,
  todayKey,
  selectedDateKey,
  items,
  occasionVisibility,
  onSelectMonth,
  onSelectDayInYear,
}: YearViewProps) {
  const allYearKeys = useMemo(() => {
    const keys: string[] = [];
    for (let jm = 1; jm <= 12; jm += 1) {
      const len = jalaaliMonthLength(year, jm);
      for (let jd = 1; jd <= len; jd += 1) {
        keys.push(formatJalaliKey({ jy: year, jm, jd }));
      }
    }
    return keys;
  }, [year]);

  const occurrencesByDate = useMemo(
    () => expandItemsForDateKeys(items, allYearKeys),
    [items, allYearKeys],
  );

  return (
    <div className="flex-1 overflow-y-auto custom-scrollbar p-4 lg:p-6 bg-slate-100/80 dark:bg-slate-950/70">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4 lg:gap-5 max-w-[1440px] mx-auto">
        {JALALI_MONTHS.map((monthName, idx) => {
          const jm = idx + 1;
          const daysCount = jalaaliMonthLength(year, jm);
          const firstWeekday = getPersianWeekday(year, jm, 1);
          const gregSpan = getMonthGregorianSpan(year, jm);

          let monthItemCount = 0;
          const dayElements: {
            day: number;
            dateKey: string;
            isToday: boolean;
            isSelected: boolean;
            isHoliday: boolean;
            firstCategory?: PlannerItem['category'];
          }[] = [];

          for (let jd = 1; jd <= daysCount; jd += 1) {
            const jalali = { jy: year, jm, jd };
            const dateKey = formatJalaliKey(jalali);
            const gregorian = toGregorian(year, jm, jd);
            const hijri = toHijri(gregorian.gy, gregorian.gm, gregorian.gd);
            const occasions = getOccasionsForParts(
              jalali,
              gregorian,
              hijri,
              occasionVisibility,
            );
            const weekday = (firstWeekday + jd - 1) % 7;
            const isHoliday = weekday === 6 || hasOfficialHoliday(occasions);
            const dayOccs = occurrencesByDate.get(dateKey) ?? [];
            monthItemCount += dayOccs.length;

            dayElements.push({
              day: jd,
              dateKey,
              isToday: dateKey === todayKey,
              isSelected: dateKey === selectedDateKey,
              isHoliday,
              firstCategory: dayOccs[0]?.item.category,
            });
          }

          return (
            <section
              key={monthName}
              className="bg-white dark:bg-slate-900 border border-slate-200/85 dark:border-slate-800 rounded-2xl p-4 flex flex-col"
            >
              {/* Month Header */}
              <div className="flex items-baseline justify-between gap-2 pb-3 mb-2.5 border-b border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => onSelectMonth(jm)}
                  className="text-sm font-bold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                >
                  {monthName}
                </button>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                  <span className="truncate">{gregSpan}</span>
                  {monthItemCount > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-blue-600 dark:text-blue-400 font-medium tabular-nums shrink-0">
                        {toPersianDigits(monthItemCount)} مورد
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Weekday Letters */}
              <div className="grid grid-cols-7 gap-1 mb-1.5">
                {PERSIAN_WEEKDAYS_SHORT.map((letter, wIdx) => (
                  <div
                    key={`${monthName}-${letter}-${wIdx}`}
                    className={`text-center text-[10px] font-medium py-1 rounded-md ${
                      wIdx === 6
                        ? 'text-red-500 dark:text-red-400 bg-rose-50/70 dark:bg-rose-950/30'
                        : 'text-slate-400 dark:text-slate-500 bg-slate-50/80 dark:bg-slate-950/60'
                    }`}
                  >
                    {letter}
                  </div>
                ))}
              </div>

              {/* Month Days Grid */}
              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: firstWeekday }).map((_, emptyIdx) => (
                  <div key={`empty-${jm}-${emptyIdx}`} />
                ))}

                {dayElements.map((d) => (
                  <button
                    key={d.dateKey}
                    type="button"
                    onClick={() => onSelectDayInYear(jm, d.day)}
                    className={`relative h-8 rounded-lg flex flex-col items-center justify-center text-xs tabular-nums transition-colors ${
                      d.isToday
                        ? 'bg-blue-600 text-white font-bold'
                        : d.isSelected
                          ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 ring-1 ring-blue-600/60 font-semibold'
                          : d.isHoliday
                            ? 'text-red-600 dark:text-red-400 bg-rose-50/45 dark:bg-rose-950/20 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-medium'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>{toPersianDigits(d.day)}</span>
                    {d.firstCategory && (
                      <span
                        className={`w-1 h-1 rounded-full mt-0.5 ${
                          d.isToday ? 'bg-white' : CATEGORIES[d.firstCategory].dotClass
                        }`}
                      />
                    )}
                  </button>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
