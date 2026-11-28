import { AlarmClock, BellRing, Cake, CalendarArrowUp, Sunrise, X } from 'lucide-react';
import type { ActiveReminderAlert } from '../types/notifications';

interface ReminderToastStackProps {
  alerts: ActiveReminderAlert[];
  onSnooze: (alertId: string, minutes: number) => void;
  onDismiss: (alertId: string) => void;
  onJumpToDate: (dateKey: string) => void;
}

const SNOOZE_OPTIONS = [
  { minutes: 5, label: '۵ دقیقه' },
  { minutes: 15, label: '۱۵ دقیقه' },
  { minutes: 60, label: '۱ ساعت' },
];

export function ReminderToastStack({
  alerts,
  onSnooze,
  onDismiss,
  onJumpToDate,
}: ReminderToastStackProps) {
  if (alerts.length === 0) return null;

  return (
    <div
      aria-live="assertive"
      className="fixed bottom-16 md:bottom-5 left-4 z-[60] w-[calc(100vw-2rem)] max-w-sm space-y-2.5 pointer-events-none"
    >
      {alerts.map((alert) => {
        const Icon =
          alert.type === 'birthday'
            ? Cake
            : alert.type === 'digest'
              ? Sunrise
              : alert.type === 'snooze'
                ? AlarmClock
                : BellRing;

        const accentClass =
          alert.type === 'birthday'
            ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400'
            : alert.type === 'digest'
              ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400'
              : 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400';

        return (
          <div
            key={alert.id}
            role="alert"
            className="pointer-events-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden"
          >
            <div className="p-3.5 flex items-start gap-3">
              <span
                className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 ${accentClass}`}
              >
                <Icon className="w-4.5 h-4.5" />
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug">
                    {alert.title}
                  </h4>
                  <button
                    type="button"
                    onClick={() => onDismiss(alert.id)}
                    aria-label="بستن یادآور"
                    className="p-1 -m-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <p className="mt-1 text-[11.5px] leading-relaxed text-slate-600 dark:text-slate-300">
                  {alert.body}
                </p>

                {/* Snooze & Action Bar */}
                <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <span className="text-[10.5px] text-slate-400 dark:text-slate-500 ml-1">
                      تعویق:
                    </span>
                    {SNOOZE_OPTIONS.map((opt) => (
                      <button
                        key={opt.minutes}
                        type="button"
                        onClick={() => onSnooze(alert.id, opt.minutes)}
                        className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:border-blue-300 dark:hover:border-blue-700 hover:text-blue-700 dark:hover:text-blue-300 text-[11px] font-medium text-slate-700 dark:text-slate-200 transition-colors"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onJumpToDate(alert.dateKey);
                      onDismiss(alert.id);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    <CalendarArrowUp className="w-3.5 h-3.5" />
                    <span>مشاهده</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
