import { useMemo, useState, type FormEvent, type RefObject } from 'react';
import { CornerDownLeft, Sparkles } from 'lucide-react';
import { CATEGORIES, PRIORITIES, RECURRENCE_LABELS, type JalaliDate } from '../types/planner';
import { toPersianDigits } from '../utils/jalali';
import { parseSmartPersianInput, type ParsedQuickInput } from '../utils/smartPersianParser';

interface SmartQuickBarProps {
  today: JalaliDate;
  selectedDateKey: string;
  inputRef: RefObject<HTMLInputElement | null>;
  onCreateFromParsed: (parsed: ParsedQuickInput) => void;
}

export function SmartQuickBar({
  today,
  selectedDateKey,
  inputRef,
  onCreateFromParsed,
}: SmartQuickBarProps) {
  const [value, setValue] = useState('');

  const parsed = useMemo(
    () => parseSmartPersianInput(value, today, selectedDateKey),
    [value, today, selectedDateKey],
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!parsed) return;
    onCreateFromParsed(parsed);
    setValue('');
  };

  return (
    <div className="shrink-0 px-4 lg:px-6 py-2 bg-slate-50/90 dark:bg-slate-900/70 border-b border-slate-200/80 dark:border-slate-800">
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="ثبت هوشمند فارسی: مثلاً «فردا ساعت ۱۷ تا ۱۸ جلسه با علی فوری #کاری» (میانبر Q)"
            className="w-full pr-9 pl-20 py-1.5 text-xs sm:text-sm rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-600 dark:focus:border-blue-500 transition-colors"
          />
          <button
            type="submit"
            disabled={!parsed}
            className="absolute left-1.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-35 text-white text-[11px] font-medium transition-colors"
          >
            <span>ثبت</span>
            <CornerDownLeft className="w-3 h-3" />
          </button>
        </div>
      </form>

      {/* Clean unboxed live parsed preview */}
      {parsed && (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 px-1 tabular-nums">
          <span className="font-medium text-slate-800 dark:text-slate-200 truncate max-w-[240px]">
            {parsed.title}
          </span>
          <span aria-hidden="true">·</span>
          <span>{parsed.kind === 'event' ? 'رویداد' : 'وظیفه'}</span>
          <span aria-hidden="true">·</span>
          <span className="text-blue-700 dark:text-blue-400 font-medium">
            {parsed.matchedDateLabel} ({toPersianDigits(parsed.dateKey.replace(/-/g, '/'))})
          </span>
          {parsed.startTime && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono">
                {toPersianDigits(parsed.startTime)}
                {parsed.endTime ? ` تا ${toPersianDigits(parsed.endTime)}` : ''}
              </span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span className={CATEGORIES[parsed.category].textClass}>
            {CATEGORIES[parsed.category].label}
          </span>
          {parsed.priority !== 'normal' && (
            <>
              <span aria-hidden="true">·</span>
              <span className={`font-medium ${PRIORITIES[parsed.priority].textClass}`}>
                اولویت {PRIORITIES[parsed.priority].label}
              </span>
            </>
          )}
          {parsed.recurrenceFrequency !== 'none' && (
            <>
              <span aria-hidden="true">·</span>
              <span>تکرار {RECURRENCE_LABELS[parsed.recurrenceFrequency]}</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
