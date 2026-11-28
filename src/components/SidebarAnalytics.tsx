import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Clock, Flag, Layers, PieChart as PieChartIcon, TrendingUp } from 'lucide-react';
import type { JalaliDate, PlannerItem } from '../types/planner';
import {
  JALALI_MONTHS,
  PERSIAN_WEEKDAYS,
  PERSIAN_WEEKDAYS_SHORT,
  addDaysJalali,
  formatJalaliKey,
  formatJalaliShort,
  getPersianWeekday,
  jalaaliMonthLength,
  parseJalaliKey,
  toPersianDigits,
} from '../utils/jalali';
import {
  expandItemsForDateKeys,
  getUpcomingCountdowns,
} from '../utils/recurrence';
import {
  getMonthlyCategoryTaskStats,
  type CategoryMonthlyTaskStat,
} from '../utils/monthlyTaskStats';

interface SidebarAnalyticsProps {
  items: PlannerItem[];
  today: JalaliDate;
  todayKey: string;
  selectedDateKey: string;
  viewYear: number;
  viewMonth: number;
  onSelectDateKey: (dateKey: string) => void;
  onOpenAnalytics: () => void;
}

type BusynessScope = 'day' | 'week' | 'month';

function parseMinutes(hhmm?: string): number | null {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm)) return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

function getItemDurationMinutes(item: PlannerItem): number {
  const start = parseMinutes(item.startTime);
  const end = parseMinutes(item.endTime);
  if (start !== null && end !== null && end > start) {
    return end - start;
  }
  if (start !== null) {
    return 30;
  }
  return 0;
}

function formatDurationFa(totalMinutes: number): string {
  if (totalMinutes <= 0) return '۰ دقیقه';
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours > 0 && mins > 0) {
    return `${toPersianDigits(hours)} ساعت و ${toPersianDigits(mins)} دقیقه`;
  }
  if (hours > 0) {
    return `${toPersianDigits(hours)} ساعت`;
  }
  return `${toPersianDigits(mins)} دقیقه`;
}

function getBusynessStatus(score: number): {
  label: string;
  barClass: string;
  textClass: string;
} {
  if (score === 0) {
    return {
      label: 'آزاد',
      barClass: 'bg-slate-300 dark:bg-slate-700',
      textClass: 'text-slate-500 dark:text-slate-400',
    };
  }
  if (score < 35) {
    return {
      label: 'خلوت',
      barClass: 'bg-emerald-500 dark:bg-emerald-400',
      textClass: 'text-emerald-700 dark:text-emerald-400',
    };
  }
  if (score < 68) {
    return {
      label: 'متعادل',
      barClass: 'bg-blue-600 dark:bg-blue-400',
      textClass: 'text-blue-700 dark:text-blue-400',
    };
  }
  if (score < 88) {
    return {
      label: 'شلوغ',
      barClass: 'bg-amber-500 dark:bg-amber-400',
      textClass: 'text-amber-700 dark:text-amber-400',
    };
  }
  return {
    label: 'پرتراکم',
    barClass: 'bg-red-600 dark:bg-red-500',
    textClass: 'text-red-700 dark:text-red-400',
  };
}

interface WeeklyCompletionPoint {
  dateKey: string;
  shortLabel: string;
  fullLabel: string;
  percent: number;
  completed: number;
  total: number;
}

interface BusynessChartPoint {
  label: string;
  fullLabel: string;
  count: number;
  hours: number;
  minutes: number;
}

export function SidebarAnalytics({
  items,
  today,
  todayKey,
  selectedDateKey,
  viewYear,
  viewMonth,
  onSelectDateKey,
  onOpenAnalytics,
}: SidebarAnalyticsProps) {
  const [scope, setScope] = useState<BusynessScope>('week');

  // 0. Upcoming Countdowns for Important / Urgent Items
  const countdowns = useMemo(
    () => getUpcomingCountdowns(items, todayKey, 3),
    [items, todayKey],
  );

  // 0.5 Monthly Completed Tasks by Category (Recharts PieChart)
  const monthlyCategoryReport = useMemo(
    () => getMonthlyCategoryTaskStats(items, viewYear, viewMonth),
    [items, viewYear, viewMonth],
  );

  // 1. Last 7 Days Task Completion % (Recurrence-aware!)
  const last7DaysData = useMemo(() => {
    const dates: JalaliDate[] = [];
    const keys: string[] = [];
    for (let offset = -6; offset <= 0; offset += 1) {
      const d = addDaysJalali(today, offset);
      dates.push(d);
      keys.push(formatJalaliKey(d));
    }

    const occMap = expandItemsForDateKeys(items, keys);
    const points: WeeklyCompletionPoint[] = [];
    let sumCompleted = 0;
    let sumTotal = 0;

    dates.forEach((d, idx) => {
      const key = keys[idx];
      const dayOccs = occMap.get(key) ?? [];
      const tasks = dayOccs.filter((o) => o.item.kind === 'task');
      const completed = tasks.filter((t) => t.isCompletedOnDate).length;
      const total = tasks.length;
      const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

      sumCompleted += completed;
      sumTotal += total;

      const weekdayIdx = getPersianWeekday(d.jy, d.jm, d.jd);
      points.push({
        dateKey: key,
        shortLabel: PERSIAN_WEEKDAYS_SHORT[weekdayIdx],
        fullLabel: `${PERSIAN_WEEKDAYS[weekdayIdx]} ${toPersianDigits(d.jd)} ${JALALI_MONTHS[d.jm - 1]}`,
        percent,
        completed,
        total,
      });
    });

    const overallPercent = sumTotal > 0 ? Math.round((sumCompleted / sumTotal) * 100) : 0;
    return { points, sumCompleted, sumTotal, overallPercent };
  }, [items, today]);

  // 2. Busyness Metrics & Chart Data (including scheduled + Pomodoro focusedMinutes!)
  const busyness = useMemo(() => {
    const selectedJalali = parseJalaliKey(selectedDateKey);

    if (scope === 'day') {
      const occMap = expandItemsForDateKeys(items, [selectedDateKey]);
      const dayOccs = occMap.get(selectedDateKey) ?? [];
      const scheduledMinutes = dayOccs.reduce(
        (acc, o) => acc + getItemDurationMinutes(o.item),
        0,
      );
      const focusedMinutes = dayOccs.reduce(
        (acc, o) => acc + (o.isRecurringInstance ? 0 : o.item.focusedMinutes ?? 0),
        0,
      );
      const totalMinutes = scheduledMinutes + focusedMinutes;
      const eventsCount = dayOccs.filter((o) => o.item.kind === 'event').length;
      const tasksCount = dayOccs.filter((o) => o.item.kind === 'task').length;
      const urgentCount = dayOccs.filter((o) => o.item.priority === 'urgent').length;

      const volumeScore = (dayOccs.length / 6) * 55;
      const timeScore = (totalMinutes / 360) * 45;
      const score = Math.min(100, Math.round(volumeScore + timeScore));

      const slots = [
        { label: 'صبح', fullLabel: 'صبح (۰۰:۰۰ تا ۱۲:۰۰)', count: 0, minutes: 0 },
        { label: 'ظهر', fullLabel: 'ظهر (۱۲:۰۰ تا ۱۷:۰۰)', count: 0, minutes: 0 },
        { label: 'شب', fullLabel: 'عصر و شب (۱۷:۰۰ تا ۲۴:۰۰)', count: 0, minutes: 0 },
        { label: 'آزاد', fullLabel: 'بدون ساعت مشخص', count: 0, minutes: 0 },
      ];

      for (const occ of dayOccs) {
        const start = parseMinutes(occ.item.startTime);
        const dur = getItemDurationMinutes(occ.item) + (occ.isRecurringInstance ? 0 : occ.item.focusedMinutes ?? 0);
        if (start === null) {
          slots[3].count += 1;
          slots[3].minutes += occ.isRecurringInstance ? 0 : occ.item.focusedMinutes ?? 0;
        } else if (start < 12 * 60) {
          slots[0].count += 1;
          slots[0].minutes += dur;
        } else if (start < 17 * 60) {
          slots[1].count += 1;
          slots[1].minutes += dur;
        } else {
          slots[2].count += 1;
          slots[2].minutes += dur;
        }
      }

      return {
        title: formatJalaliShort(selectedJalali),
        totalCount: dayOccs.length,
        eventsCount,
        tasksCount,
        urgentCount,
        totalMinutes,
        focusedMinutes,
        score,
        peakLabel:
          dayOccs.length === 0
            ? 'برنامه‌ای ثبت نشده'
            : slots.reduce((best, cur) => (cur.count > best.count ? cur : best), slots[0]).label,
        chartData: slots.map((s) => ({
          ...s,
          hours: Number((s.minutes / 60).toFixed(1)),
        })),
      };
    }

    if (scope === 'week') {
      const weekdayIdx = getPersianWeekday(
        selectedJalali.jy,
        selectedJalali.jm,
        selectedJalali.jd,
      );
      const weekStart = addDaysJalali(selectedJalali, -weekdayIdx);
      const dates = Array.from({ length: 7 }, (_, i) => addDaysJalali(weekStart, i));
      const keys = dates.map((d) => formatJalaliKey(d));
      const occMap = expandItemsForDateKeys(items, keys);

      let totalCount = 0;
      let eventsCount = 0;
      let tasksCount = 0;
      let urgentCount = 0;
      let totalMinutes = 0;
      let focusedMinutes = 0;
      let peakDayName = '—';
      let peakDayCount = 0;

      const chartData: BusynessChartPoint[] = [];

      dates.forEach((d, i) => {
        const key = keys[i];
        const dayOccs = occMap.get(key) ?? [];
        const daySched = dayOccs.reduce((acc, o) => acc + getItemDurationMinutes(o.item), 0);
        const dayFocus = dayOccs.reduce(
          (acc, o) => acc + (o.isRecurringInstance ? 0 : o.item.focusedMinutes ?? 0),
          0,
        );
        const dayMinutes = daySched + dayFocus;

        totalCount += dayOccs.length;
        eventsCount += dayOccs.filter((o) => o.item.kind === 'event').length;
        tasksCount += dayOccs.filter((o) => o.item.kind === 'task').length;
        urgentCount += dayOccs.filter((o) => o.item.priority === 'urgent').length;
        totalMinutes += dayMinutes;
        focusedMinutes += dayFocus;

        if (dayOccs.length > peakDayCount) {
          peakDayCount = dayOccs.length;
          peakDayName = PERSIAN_WEEKDAYS[i];
        }

        chartData.push({
          label: PERSIAN_WEEKDAYS_SHORT[i],
          fullLabel: `${PERSIAN_WEEKDAYS[i]} ${toPersianDigits(d.jd)} ${JALALI_MONTHS[d.jm - 1]}`,
          count: dayOccs.length,
          minutes: dayMinutes,
          hours: Number((dayMinutes / 60).toFixed(1)),
        });
      });

      const volumeScore = (totalCount / 21) * 60;
      const timeScore = (totalMinutes / 1200) * 40;
      const score = Math.min(100, Math.round(volumeScore + timeScore));
      const weekEnd = dates[6];

      return {
        title: `${toPersianDigits(weekStart.jd)} ${JALALI_MONTHS[weekStart.jm - 1]} تا ${toPersianDigits(weekEnd.jd)} ${JALALI_MONTHS[weekEnd.jm - 1]}`,
        totalCount,
        eventsCount,
        tasksCount,
        urgentCount,
        totalMinutes,
        focusedMinutes,
        score,
        peakLabel: peakDayCount > 0 ? `${peakDayName} (${toPersianDigits(peakDayCount)})` : 'بدون ترافیک',
        chartData,
      };
    }

    // Active Month
    const daysInMonth = jalaaliMonthLength(viewYear, viewMonth);
    const keys = Array.from({ length: daysInMonth }, (_, i) =>
      formatJalaliKey({ jy: viewYear, jm: viewMonth, jd: i + 1 }),
    );
    const occMap = expandItemsForDateKeys(items, keys);

    let totalCount = 0;
    let eventsCount = 0;
    let tasksCount = 0;
    let urgentCount = 0;
    let totalMinutes = 0;
    let focusedMinutes = 0;
    let peakDayNum = 0;
    let peakDayCount = 0;

    const buckets = [
      { label: 'ه۱', fullLabel: 'روز ۱ تا ۷', count: 0, minutes: 0 },
      { label: 'ه۲', fullLabel: 'روز ۸ تا ۱۴', count: 0, minutes: 0 },
      { label: 'ه۳', fullLabel: 'روز ۱۵ تا ۲۱', count: 0, minutes: 0 },
      { label: 'ه۴', fullLabel: 'روز ۲۲ تا ۲۸', count: 0, minutes: 0 },
      { label: 'ه۵', fullLabel: `روز ۲۹ تا ${toPersianDigits(daysInMonth)}`, count: 0, minutes: 0 },
    ];

    keys.forEach((key, idx) => {
      const jd = idx + 1;
      const dayOccs = occMap.get(key) ?? [];
      const daySched = dayOccs.reduce((acc, o) => acc + getItemDurationMinutes(o.item), 0);
      const dayFocus = dayOccs.reduce(
        (acc, o) => acc + (o.isRecurringInstance ? 0 : o.item.focusedMinutes ?? 0),
        0,
      );
      const dayMinutes = daySched + dayFocus;

      totalCount += dayOccs.length;
      eventsCount += dayOccs.filter((o) => o.item.kind === 'event').length;
      tasksCount += dayOccs.filter((o) => o.item.kind === 'task').length;
      urgentCount += dayOccs.filter((o) => o.item.priority === 'urgent').length;
      totalMinutes += dayMinutes;
      focusedMinutes += dayFocus;

      if (dayOccs.length > peakDayCount) {
        peakDayCount = dayOccs.length;
        peakDayNum = jd;
      }

      const bucketIdx = Math.min(4, Math.floor((jd - 1) / 7));
      buckets[bucketIdx].count += dayOccs.length;
      buckets[bucketIdx].minutes += dayMinutes;
    });

    const volumeScore = (totalCount / 60) * 60;
    const timeScore = (totalMinutes / 3600) * 40;
    const score = Math.min(100, Math.round(volumeScore + timeScore));

    return {
      title: `${JALALI_MONTHS[viewMonth - 1]} ${toPersianDigits(viewYear)}`,
      totalCount,
      eventsCount,
      tasksCount,
      urgentCount,
      totalMinutes,
      focusedMinutes,
      score,
      peakLabel:
        peakDayCount > 0
          ? `${toPersianDigits(peakDayNum)} ${JALALI_MONTHS[viewMonth - 1]} (${toPersianDigits(peakDayCount)})`
          : 'بدون ترافیک',
      chartData: buckets.map((b) => ({
        ...b,
        hours: Number((b.minutes / 60).toFixed(1)),
      })),
    };
  }, [items, scope, selectedDateKey, viewYear, viewMonth]);

  const statusMeta = getBusynessStatus(busyness.score);

  return (
    <div className="space-y-5">
      {/* 0. Countdown for Upcoming Important / Urgent Events */}
      {countdowns.length > 0 && (
        <section className="pb-4 border-b border-slate-200/80 dark:border-slate-800">
          <h2 className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5 mb-2">
            <Flag className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>شمارشگر رویدادهای مهم</span>
          </h2>
          <ul className="space-y-1.5">
            {countdowns.map((entry) => {
              const countdownText =
                entry.daysRemaining === 0
                  ? 'امروز'
                  : entry.daysRemaining === 1
                    ? 'فردا'
                    : `${toPersianDigits(entry.daysRemaining)} روز مانده`;
              const isUrgent = entry.item.priority === 'urgent';
              return (
                <li key={`${entry.item.id}-${entry.occurrenceDateKey}`}>
                  <button
                    type="button"
                    onClick={() => onSelectDateKey(entry.occurrenceDateKey)}
                    className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors text-right"
                  >
                    <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                      {entry.item.title}
                    </span>
                    <span
                      className={`text-[11px] font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                        isUrgent
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {countdownText}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* 1. Weekly Task Completion Percentage Bar Chart (Recharts) */}
      <section>
        <div className="flex items-center justify-between gap-2 mb-1">
          <h2 className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>انجام وظایف هفته اخیر</span>
          </h2>
          <span className="text-xs font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
            {toPersianDigits(last7DaysData.overallPercent)}٪
          </span>
        </div>

        <p className="text-[11px] text-slate-400 dark:text-slate-500 mb-2.5 tabular-nums">
          {last7DaysData.sumTotal > 0
            ? `${toPersianDigits(last7DaysData.sumCompleted)} از ${toPersianDigits(last7DaysData.sumTotal)} وظیفه در ۷ روز گذشته`
            : 'در ۷ روز گذشته وظیفه‌ای ثبت نشده است'}
        </p>

        <div className="h-[132px] w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={last7DaysData.points}
              margin={{ top: 6, right: 4, left: -24, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="rgba(148,163,184,0.22)"
              />
              <XAxis
                dataKey="shortLabel"
                tick={{ fontSize: 10, fill: '#94a3b8' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                domain={[0, 100]}
                ticks={[0, 50, 100]}
                tick={{ fontSize: 10, fill: '#94a3b8' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => `${toPersianDigits(v)}٪`}
              />
              <Tooltip
                cursor={{ fill: 'rgba(148,163,184,0.12)' }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const point = payload[0].payload as WeeklyCompletionPoint;
                  return (
                    <div
                      dir="rtl"
                      className="rounded-lg bg-slate-900 dark:bg-slate-800 text-white px-2.5 py-2 text-[11px] shadow-lg border border-slate-700/70"
                    >
                      <p className="font-semibold mb-0.5">{point.fullLabel}</p>
                      {point.total > 0 ? (
                        <p className="text-slate-300 tabular-nums">
                          {toPersianDigits(point.completed)} از {toPersianDigits(point.total)} وظیفه ({toPersianDigits(point.percent)}٪)
                        </p>
                      ) : (
                        <p className="text-slate-400">بدون وظیفه ثبت‌شده</p>
                      )}
                    </div>
                  );
                }}
              />
              <Bar dataKey="percent" radius={[5, 5, 0, 0]} maxBarSize={20}>
                {last7DaysData.points.map((entry) => {
                  const fill =
                    entry.total === 0
                      ? '#cbd5e1'
                      : entry.percent >= 80
                        ? '#10b981'
                        : entry.percent >= 40
                          ? '#2563eb'
                          : '#f59e0b';
                  return <Cell key={entry.dateKey} fill={fill} />;
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* 1.5 Monthly Completed Tasks by Category Pie Chart (Recharts) */}
      <section className="pt-4 border-t border-slate-200/80 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2 mb-1">
          <h2 className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            <PieChartIcon className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
            <span>تکمیل ماه (دسته‌بندی)</span>
          </h2>
          <button
            type="button"
            onClick={onOpenAnalytics}
            className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
          >
            گزارش کامل
          </button>
        </div>

        <p className="text-[11px] text-slate-400 dark:text-slate-500 mb-2 tabular-nums">
          {monthlyCategoryReport.monthLabel} ·{' '}
          {monthlyCategoryReport.totalTasks > 0
            ? `${toPersianDigits(monthlyCategoryReport.totalCompleted)} از ${toPersianDigits(monthlyCategoryReport.totalTasks)} تسک تکمیل‌شده`
            : 'بدون تسک ثبت‌شده'}
        </p>

        {monthlyCategoryReport.completedSlices.length === 0 ? (
          <div className="py-3 px-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800/80 text-center">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {monthlyCategoryReport.totalTasks > 0
                ? 'هنوز تسکی در این ماه تکمیل نشده است.'
                : 'با ثبت و تکمیل تسک، نمودار دایره‌ای نمایش داده می‌شود.'}
            </p>
          </div>
        ) : (
          <div>
            <div className="relative h-[144px] w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={monthlyCategoryReport.completedSlices}
                    dataKey="completed"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    innerRadius={38}
                    outerRadius={58}
                    paddingAngle={monthlyCategoryReport.completedSlices.length > 1 ? 3 : 0}
                    cornerRadius={4}
                    stroke="none"
                  >
                    {monthlyCategoryReport.completedSlices.map((slice) => (
                      <Cell key={slice.categoryId} fill={slice.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const s = payload[0].payload as CategoryMonthlyTaskStat;
                      return (
                        <div
                          dir="rtl"
                          className="rounded-lg bg-slate-900 dark:bg-slate-800 text-white px-2.5 py-2 text-[11px] shadow-lg border border-slate-700/70"
                        >
                          <p className="font-semibold mb-0.5">{s.label}</p>
                          <p className="text-slate-300 tabular-nums">
                            {toPersianDigits(s.completed)} از {toPersianDigits(s.total)} تسک ({toPersianDigits(s.shareOfCompleted)}٪ از تکمیل‌شده‌ها)
                          </p>
                        </div>
                      );
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums leading-none">
                  {toPersianDigits(monthlyCategoryReport.overallCompletionRate)}٪
                </span>
                <span className="text-[9.5px] text-slate-400 dark:text-slate-500 mt-0.5">
                  تکمیل کل
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-2.5 gap-y-1.5 mt-1.5">
              {monthlyCategoryReport.completedSlices.map((slice) => (
                <div
                  key={slice.categoryId}
                  className="flex items-center justify-between gap-1 text-[11px] min-w-0"
                >
                  <span className="flex items-center gap-1.5 min-w-0 text-slate-600 dark:text-slate-300">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span className="truncate">{slice.label}</span>
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums shrink-0">
                    {toPersianDigits(slice.shareOfCompleted)}٪
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 2. Workload & Busyness Meter (Day / Week / Month — Volume + Time + Focus + Chart) */}
      <section className="pt-4 border-t border-slate-200/80 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2 mb-2">
          <h2 className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            میزان شلوغی برنامه
          </h2>
          <span className={`text-xs font-semibold tabular-nums ${statusMeta.textClass}`}>
            {statusMeta.label} · {toPersianDigits(busyness.score)}٪
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 mb-3">
          {(
            [
              { id: 'day', label: 'روز' },
              { id: 'week', label: 'هفته' },
              { id: 'month', label: 'ماه' },
            ] as const
          ).map((tab) => {
            const active = scope === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScope(tab.id)}
                className={`py-1 px-2 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="mb-3">
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1.5">
            <span className="truncate">{busyness.title}</span>
            <span className="tabular-nums shrink-0">اوج: {busyness.peakLabel}</span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              style={{ width: `${busyness.score}%` }}
              className={`h-full rounded-full transition-all duration-300 ${statusMeta.barClass}`}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 py-2.5 border-y border-slate-100 dark:border-slate-800/80 mb-3">
          <div>
            <div className="flex items-center gap-1 text-[11px] text-slate-400 dark:text-slate-500 mb-0.5">
              <Layers className="w-3 h-3" />
              <span>حجم برنامه</span>
            </div>
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {toPersianDigits(busyness.totalCount)} مورد
            </p>
            <p className="text-[10.5px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
              {toPersianDigits(busyness.eventsCount)} رویداد · {toPersianDigits(busyness.tasksCount)} وظیفه
            </p>
          </div>

          <div>
            <div className="flex items-center gap-1 text-[11px] text-slate-400 dark:text-slate-500 mb-0.5">
              <Clock className="w-3 h-3" />
              <span>بار زمانی</span>
            </div>
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums truncate">
              {formatDurationFa(busyness.totalMinutes)}
            </p>
            <p className="text-[10.5px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5 truncate">
              {busyness.focusedMinutes > 0
                ? `${toPersianDigits(busyness.focusedMinutes)} د تمرکز ثبت‌شده`
                : busyness.urgentCount > 0
                  ? `${toPersianDigits(busyness.urgentCount)} مورد فوری`
                  : 'بدون مورد فوری'}
            </p>
          </div>
        </div>

        <div className="h-[118px] w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            {scope === 'day' ? (
              <BarChart
                data={busyness.chartData}
                margin={{ top: 6, right: 4, left: -28, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="rgba(148,163,184,0.2)"
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => toPersianDigits(v)}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(148,163,184,0.12)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const p = payload[0].payload as BusynessChartPoint;
                    return (
                      <div
                        dir="rtl"
                        className="rounded-lg bg-slate-900 dark:bg-slate-800 text-white px-2.5 py-2 text-[11px] shadow-lg border border-slate-700/70"
                      >
                        <p className="font-semibold mb-0.5">{p.fullLabel}</p>
                        <p className="text-slate-300 tabular-nums">
                          حجم: {toPersianDigits(p.count)} مورد
                        </p>
                        {p.minutes > 0 && (
                          <p className="text-slate-300 tabular-nums">
                            زمان: {formatDurationFa(p.minutes)}
                          </p>
                        )}
                      </div>
                    );
                  }}
                />
                <Bar dataKey="count" fill="#2563eb" radius={[5, 5, 0, 0]} maxBarSize={22} />
              </BarChart>
            ) : (
              <AreaChart
                data={busyness.chartData}
                margin={{ top: 6, right: 4, left: -28, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="busynessAreaFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="rgba(148,163,184,0.2)"
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => toPersianDigits(v)}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const p = payload[0].payload as BusynessChartPoint;
                    return (
                      <div
                        dir="rtl"
                        className="rounded-lg bg-slate-900 dark:bg-slate-800 text-white px-2.5 py-2 text-[11px] shadow-lg border border-slate-700/70"
                      >
                        <p className="font-semibold mb-0.5">{p.fullLabel}</p>
                        <p className="text-slate-300 tabular-nums">
                          حجم: {toPersianDigits(p.count)} مورد
                        </p>
                        <p className="text-slate-300 tabular-nums">
                          زمان: {formatDurationFa(p.minutes)}
                        </p>
                      </div>
                    );
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke="#2563eb"
                  strokeWidth={2}
                  fill="url(#busynessAreaFill)"
                  activeDot={{ r: 4, fill: '#2563eb' }}
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
