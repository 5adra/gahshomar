import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Bell, Check, Clock, Plus, Repeat, Trash2, X } from 'lucide-react';
import { REMINDER_LEAD_PRESETS } from '../types/notifications';
import {
  CATEGORY_LIST,
  RECURRENCE_LABELS,
  type CategoryId,
  type ItemKind,
  type PlannerItem,
  type PriorityLevel,
  type RecurrenceFrequency,
  type RecurrenceRule,
  type Subtask,
} from '../types/planner';
import { makeSafeId } from '../services/firestorePlanner';
import {
  JALALI_MONTHS,
  PERSIAN_WEEKDAYS_SHORT,
  formatGregorianLong,
  formatJalaliKey,
  getPersianWeekday,
  jalaaliMonthLength,
  parseJalaliKey,
  toGregorian,
  toPersianDigits,
} from '../utils/jalali';

export interface ItemFormPayload {
  id?: string;
  kind: ItemKind;
  title: string;
  dateKey: string;
  startTime?: string;
  endTime?: string;
  completed: boolean;
  category: CategoryId;
  priority: PriorityLevel;
  notes?: string;
  recurrence?: RecurrenceRule;
  subtasks?: Subtask[];
  reminderMinutesBefore?: number;
}

interface ItemModalProps {
  open: boolean;
  initialDateKey: string;
  initialStartTime?: string;
  initialEndTime?: string;
  defaultLeadMinutes?: number;
  editingItem: PlannerItem | null;
  onClose: () => void;
  onSave: (payload: ItemFormPayload) => void;
  onDelete?: (id: string) => void;
}

const YEAR_OPTIONS = Array.from({ length: 71 }, (_, idx) => 1380 + idx);

interface PriorityStage {
  id: PriorityLevel;
  label: string;
  stepPercent: number;
  fillClass: string;
  knobBorderClass: string;
  knobDotClass: string;
  labelClass: string;
  trackTintClass: string;
  ringClass: string;
}

const PRIORITY_STAGES: PriorityStage[] = [
  {
    id: 'normal',
    label: 'عادی',
    stepPercent: 0,
    fillClass: 'bg-emerald-500 dark:bg-emerald-400',
    knobBorderClass: 'border-emerald-500 dark:border-emerald-400',
    knobDotClass: 'bg-emerald-500 dark:bg-emerald-400',
    labelClass: 'text-emerald-700 dark:text-emerald-400',
    trackTintClass: 'bg-emerald-100/80 dark:bg-emerald-950/50',
    ringClass: 'ring-emerald-500/25',
  },
  {
    id: 'important',
    label: 'مهم',
    stepPercent: 50,
    fillClass: 'bg-amber-500 dark:bg-amber-400',
    knobBorderClass: 'border-amber-500 dark:border-amber-400',
    knobDotClass: 'bg-amber-500 dark:bg-amber-400',
    labelClass: 'text-amber-700 dark:text-amber-400',
    trackTintClass: 'bg-amber-100/80 dark:bg-amber-950/50',
    ringClass: 'ring-amber-500/25',
  },
  {
    id: 'urgent',
    label: 'فوری',
    stepPercent: 100,
    fillClass: 'bg-red-600 dark:bg-red-500',
    knobBorderClass: 'border-red-600 dark:border-red-500',
    knobDotClass: 'bg-red-600 dark:bg-red-500',
    labelClass: 'text-red-700 dark:text-red-400',
    trackTintClass: 'bg-red-100/80 dark:bg-red-950/50',
    ringClass: 'ring-red-600/25',
  },
];

const RECURRENCE_OPTIONS: RecurrenceFrequency[] = [
  'none',
  'daily',
  'weekly',
  'biweekly',
  'monthly',
  'yearly',
];

function priorityToIndex(level: PriorityLevel): number {
  if (level === 'urgent') return 2;
  if (level === 'important') return 1;
  return 0;
}

const PRESET_VALUES = new Set(REMINDER_LEAD_PRESETS.map((p) => p.value));

export function ItemModal({
  open,
  initialDateKey,
  initialStartTime,
  initialEndTime,
  defaultLeadMinutes = 15,
  editingItem,
  onClose,
  onSave,
  onDelete,
}: ItemModalProps) {
  const [kind, setKind] = useState<ItemKind>('event');
  const [title, setTitle] = useState('');
  const [jy, setJy] = useState(1405);
  const [jm, setJm] = useState(1);
  const [jd, setJd] = useState(1);
  const [hasTime, setHasTime] = useState(false);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:00');
  const [reminderSelect, setReminderSelect] = useState<string>('15');
  const [customReminderMin, setCustomReminderMin] = useState<string>('20');
  const [category, setCategory] = useState<CategoryId>('work');
  const [priority, setPriority] = useState<PriorityLevel>('normal');
  const [notes, setNotes] = useState('');
  const [completed, setCompleted] = useState(false);
  const [recurrenceFreq, setRecurrenceFreq] = useState<RecurrenceFrequency>('none');
  const [weeklyDays, setWeeklyDays] = useState<number[]>([]);
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragPercent, setDragPercent] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setConfirmDelete(false);
    setDragPercent(null);
    setNewSubtaskTitle('');

    if (editingItem) {
      const parsed = parseJalaliKey(editingItem.dateKey);
      const itemHasTime = Boolean(editingItem.startTime || editingItem.endTime);
      setKind(editingItem.kind);
      setTitle(editingItem.title);
      setJy(parsed.jy);
      setJm(parsed.jm);
      setJd(parsed.jd);
      setHasTime(itemHasTime);
      setStartTime(editingItem.startTime ?? '10:00');
      setEndTime(editingItem.endTime ?? '11:00');
      const rawLead =
        typeof editingItem.reminderMinutesBefore === 'number'
          ? editingItem.reminderMinutesBefore
          : itemHasTime
            ? defaultLeadMinutes
            : -1;
      if (PRESET_VALUES.has(rawLead)) {
        setReminderSelect(String(rawLead));
        setCustomReminderMin('20');
      } else if (rawLead >= 0) {
        setReminderSelect('custom');
        setCustomReminderMin(String(rawLead));
      } else {
        setReminderSelect('-1');
        setCustomReminderMin('20');
      }
      setCategory(editingItem.category);
      setPriority(editingItem.priority);
      setNotes(editingItem.notes ?? '');
      setCompleted(editingItem.completed);
      setRecurrenceFreq(editingItem.recurrence?.frequency ?? 'none');
      setWeeklyDays(
        editingItem.recurrence?.daysOfWeek ?? [
          getPersianWeekday(parsed.jy, parsed.jm, parsed.jd),
        ],
      );
      setSubtasks(editingItem.subtasks ? editingItem.subtasks.map((s) => ({ ...s })) : []);
    } else {
      const parsed = parseJalaliKey(initialDateKey);
      const slotProvided = Boolean(initialStartTime);
      setKind('event');
      setTitle('');
      setJy(parsed.jy);
      setJm(parsed.jm);
      setJd(parsed.jd);
      setHasTime(slotProvided);
      setStartTime(initialStartTime ?? '10:00');
      setEndTime(initialEndTime ?? '11:00');
      if (PRESET_VALUES.has(defaultLeadMinutes)) {
        setReminderSelect(String(defaultLeadMinutes));
        setCustomReminderMin('20');
      } else if (defaultLeadMinutes >= 0) {
        setReminderSelect('custom');
        setCustomReminderMin(String(defaultLeadMinutes));
      } else {
        setReminderSelect('-1');
        setCustomReminderMin('20');
      }
      setCategory('work');
      setPriority('normal');
      setNotes('');
      setCompleted(false);
      setRecurrenceFreq('none');
      setWeeklyDays([getPersianWeekday(parsed.jy, parsed.jm, parsed.jd)]);
      setSubtasks([]);
    }
  }, [open, editingItem, initialDateKey, initialStartTime, initialEndTime, defaultLeadMinutes]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const maxDay = jalaaliMonthLength(jy, jm);
  const safeDay = Math.min(jd, maxDay);
  const gregorianPreview = toGregorian(jy, jm, safeDay);

  const priorityIndex = priorityToIndex(priority);
  const activeStage = PRIORITY_STAGES[priorityIndex];
  const visualPercent = dragPercent !== null ? dragPercent : activeStage.stepPercent;

  const updatePriorityFromClientX = (clientX: number, snap: boolean) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;

    const rawRatio = (rect.right - clientX) / rect.width;
    const clampedRatio = Math.max(0, Math.min(1, rawRatio));
    const nextIdx = clampedRatio < 0.28 ? 0 : clampedRatio < 0.72 ? 1 : 2;
    setPriority(PRIORITY_STAGES[nextIdx].id);
    setDragPercent(snap ? null : clampedRatio * 100);
  };

  const handleTrackPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    updatePriorityFromClientX(e.clientX, false);
  };

  const handleTrackPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragPercent === null) return;
    updatePriorityFromClientX(e.clientX, false);
  };

  const handleTrackPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragPercent === null) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    updatePriorityFromClientX(e.clientX, true);
  };

  const handleSliderKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      setPriority(PRIORITY_STAGES[Math.min(2, priorityIndex + 1)].id);
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      setPriority(PRIORITY_STAGES[Math.max(0, priorityIndex - 1)].id);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setPriority('normal');
    } else if (e.key === 'End') {
      e.preventDefault();
      setPriority('urgent');
    }
  };

  const handleToggleTime = () => {
    setHasTime((prev) => {
      const next = !prev;
      if (next) {
        if (!startTime) setStartTime('10:00');
        if (!endTime) setEndTime('11:00');
      } else if (error?.includes('ساعت')) {
        setError(null);
      }
      return next;
    });
  };

  const handleAddSubtask = () => {
    const t = newSubtaskTitle.trim();
    if (!t || subtasks.length >= 30) return;
    setSubtasks((prev) => [...prev, { id: makeSafeId('sub'), title: t.slice(0, 200), done: false }]);
    setNewSubtaskTitle('');
  };

  const handleToggleWeeklyDay = (dayIdx: number) => {
    setWeeklyDays((prev) => {
      if (prev.includes(dayIdx)) {
        if (prev.length === 1) return prev;
        return prev.filter((d) => d !== dayIdx);
      }
      return [...prev, dayIdx].sort((a, b) => a - b);
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('لطفاً عنوان رویداد یا وظیفه را وارد کنید.');
      return;
    }

    if (hasTime && kind === 'event' && startTime && endTime && endTime < startTime) {
      setError('ساعت پایان نمی‌تواند پیش از ساعت شروع باشد.');
      return;
    }

    const dateKey = formatJalaliKey({ jy, jm, jd: safeDay });
    const recurrence: RecurrenceRule | undefined =
      recurrenceFreq === 'none'
        ? undefined
        : recurrenceFreq === 'weekly' || recurrenceFreq === 'biweekly'
          ? { frequency: recurrenceFreq, daysOfWeek: weeklyDays }
          : { frequency: recurrenceFreq };

    let reminderMinutesBefore: number | undefined;
    if (hasTime) {
      if (reminderSelect === 'custom') {
        const parsedCustom = Math.round(Number(customReminderMin));
        if (!Number.isFinite(parsedCustom) || parsedCustom < 0 || parsedCustom > 10080) {
          setError('زمان یادآوری دلخواه باید بین ۰ تا ۱۰۰۸۰ دقیقه (۷ روز) باشد.');
          return;
        }
        reminderMinutesBefore = parsedCustom;
      } else {
        const parsedPreset = Number(reminderSelect);
        reminderMinutesBefore = Number.isFinite(parsedPreset) ? parsedPreset : -1;
      }
    } else {
      reminderMinutesBefore = -1;
    }

    onSave({
      id: editingItem?.id,
      kind,
      title: trimmedTitle.slice(0, 200),
      dateKey,
      startTime: hasTime ? startTime.trim() || undefined : undefined,
      endTime: hasTime && kind === 'event' ? endTime.trim() || undefined : undefined,
      completed: kind === 'task' ? completed : false,
      category,
      priority,
      notes: notes.trim().slice(0, 2000) || undefined,
      recurrence,
      subtasks: kind === 'task' && subtasks.length > 0 ? subtasks : undefined,
      reminderMinutesBefore,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2
            id="item-modal-title"
            className="text-base font-bold text-slate-900 dark:text-slate-100"
          >
            {editingItem ? 'ویرایش مورد' : 'ثبت مورد جدید'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پنجره"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto custom-scrollbar">
          {/* Kind Switcher */}
          <div>
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              نوع مورد
            </span>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-slate-950">
              <button
                type="button"
                onClick={() => setKind('event')}
                className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors ${
                  kind === 'event'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                رویداد
              </button>
              <button
                type="button"
                onClick={() => setKind('task')}
                className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors ${
                  kind === 'task'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                وظیفه (چک‌لیست)
              </button>
            </div>
          </div>

          {/* Title */}
          <div>
            <label
              htmlFor="item-title"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
            >
              عنوان
            </label>
            <input
              id="item-title"
              type="text"
              autoFocus
              maxLength={200}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              placeholder={
                kind === 'event'
                  ? 'مثلاً: جلسه بررسی طراحی رابط کاربری'
                  : 'مثلاً: ارسال گزارش ماهانه پروژه'
              }
              className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 dark:focus:border-blue-500"
            />
          </div>

          {/* Exact Jalali Date Picker */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                تاریخ جلالی
              </span>
              <span
                dir="ltr"
                className="font-mono text-[11px] text-slate-400 dark:text-slate-500 tabular-nums"
              >
                {formatGregorianLong(gregorianPreview)}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select
                aria-label="روز"
                value={safeDay}
                onChange={(e) => setJd(Number(e.target.value))}
                className="px-2.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-blue-600"
              >
                {Array.from({ length: maxDay }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    {toPersianDigits(d)}
                  </option>
                ))}
              </select>

              <select
                aria-label="ماه"
                value={jm}
                onChange={(e) => {
                  const nextMonth = Number(e.target.value);
                  setJm(nextMonth);
                  const nextMax = jalaaliMonthLength(jy, nextMonth);
                  if (jd > nextMax) setJd(nextMax);
                }}
                className="px-2.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
              >
                {JALALI_MONTHS.map((name, idx) => (
                  <option key={name} value={idx + 1}>
                    {name}
                  </option>
                ))}
              </select>

              <select
                aria-label="سال"
                value={jy}
                onChange={(e) => {
                  const nextYear = Number(e.target.value);
                  setJy(nextYear);
                  const nextMax = jalaaliMonthLength(nextYear, jm);
                  if (jd > nextMax) setJd(nextMax);
                }}
                className="px-2.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-blue-600"
              >
                {YEAR_OPTIONS.map((y) => (
                  <option key={y} value={y}>
                    {toPersianDigits(y)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Recurrence Selector */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                <Repeat className="w-3.5 h-3.5" />
                <span>تکرار خودکار</span>
              </span>
              <select
                aria-label="الگوی تکرار"
                value={recurrenceFreq}
                onChange={(e) => {
                  const next = e.target.value as RecurrenceFrequency;
                  setRecurrenceFreq(next);
                  if ((next === 'weekly' || next === 'biweekly') && weeklyDays.length === 0) {
                    setWeeklyDays([getPersianWeekday(jy, jm, safeDay)]);
                  }
                }}
                className="text-xs font-medium px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-blue-600"
              >
                {RECURRENCE_OPTIONS.map((freq) => (
                  <option key={freq} value={freq}>
                    {RECURRENCE_LABELS[freq]}
                  </option>
                ))}
              </select>
            </div>

            {(recurrenceFreq === 'weekly' || recurrenceFreq === 'biweekly') && (
              <div className="space-y-1.5 pt-1">
                <div className="grid grid-cols-7 gap-1.5">
                  {PERSIAN_WEEKDAYS_SHORT.map((letter, idx) => {
                    const active = weeklyDays.includes(idx);
                    return (
                      <button
                        key={`${letter}-${idx}`}
                        type="button"
                        onClick={() => handleToggleWeeklyDay(idx)}
                        className={`py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                          active
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {letter}
                      </button>
                    );
                  })}
                </div>
                {recurrenceFreq === 'biweekly' && (
                  <p className="text-[11px] text-slate-400 dark:text-slate-500">
                    از تاریخ شروع، هر دو هفته یک‌بار در روزهای انتخاب‌شده تکرار می‌شود.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Optional Time Toggle & Inputs */}
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleToggleTime}
                className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
              >
                <Clock
                  className={`w-3.5 h-3.5 transition-colors ${
                    hasTime ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'
                  }`}
                />
                <span>
                  {kind === 'event' ? 'تعیین ساعت شروع و پایان' : 'تعیین ساعت یادآوری'}
                </span>
                <span className="text-[11px] font-normal text-slate-400 dark:text-slate-500">
                  {hasTime ? '· فعال' : '· غیرفعال'}
                </span>
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={hasTime}
                aria-label="فعال‌سازی انتخاب ساعت"
                onClick={handleToggleTime}
                className={`relative inline-flex h-5.5 w-10 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 ${
                  hasTime ? 'bg-blue-600' : 'bg-slate-200 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                    hasTime ? '-translate-x-5' : '-translate-x-1'
                  }`}
                />
              </button>
            </div>

            {kind === 'event' ? (
              <div
                className={`grid grid-cols-2 gap-3 transition-opacity ${
                  hasTime ? 'opacity-100' : 'opacity-45'
                }`}
              >
                <div>
                  <label
                    htmlFor="item-start-time"
                    className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
                  >
                    ساعت شروع
                  </label>
                  <input
                    id="item-start-time"
                    type="time"
                    dir="ltr"
                    disabled={!hasTime}
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600 disabled:cursor-not-allowed"
                  />
                </div>
                <div>
                  <label
                    htmlFor="item-end-time"
                    className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
                  >
                    ساعت پایان
                  </label>
                  <input
                    id="item-end-time"
                    type="time"
                    dir="ltr"
                    disabled={!hasTime}
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600 disabled:cursor-not-allowed"
                  />
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-4">
                <div className={`flex-1 transition-opacity ${hasTime ? 'opacity-100' : 'opacity-45'}`}>
                  <label
                    htmlFor="task-reminder-time"
                    className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
                  >
                    ساعت یادآوری
                  </label>
                  <input
                    id="task-reminder-time"
                    type="time"
                    dir="ltr"
                    disabled={!hasTime}
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600 disabled:cursor-not-allowed"
                  />
                </div>
                {editingItem && (
                  <label className="pt-5 inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={completed}
                      onChange={(e) => setCompleted(e.target.checked)}
                      className="w-4 h-4 rounded accent-blue-600"
                    />
                    <span>انجام شده</span>
                  </label>
                )}
              </div>
            )}

            {/* Reminder Lead-Time Selector */}
            {hasTime ? (
              <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                  <Bell className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>زمان یادآوری قبل از شروع</span>
                </span>
                <div className="flex items-center gap-2">
                  <select
                    aria-label="زمان یادآوری قبل از شروع"
                    value={reminderSelect}
                    onChange={(e) => setReminderSelect(e.target.value)}
                    className="text-xs font-medium px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-blue-600"
                  >
                    {REMINDER_LEAD_PRESETS.map((preset) => (
                      <option key={preset.value} value={String(preset.value)}>
                        {preset.label}
                      </option>
                    ))}
                    <option value="custom">زمان دلخواه (دقیقه قبل)</option>
                  </select>

                  {reminderSelect === 'custom' && (
                    <div className="inline-flex items-center gap-1">
                      <input
                        type="number"
                        dir="ltr"
                        min={0}
                        max={10080}
                        aria-label="تعداد دقیقه قبل از شروع"
                        value={customReminderMin}
                        onChange={(e) => setCustomReminderMin(e.target.value)}
                        className="w-16 px-2 py-1.5 text-xs font-mono tabular-nums rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                      />
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">دقیقه</span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              category === 'birthday' && (
                <p className="text-[11px] text-rose-600 dark:text-rose-400 flex items-center gap-1.5 pt-0.5">
                  <Bell className="w-3.5 h-3.5 shrink-0" />
                  <span>یادآور تولد و مناسبت به‌صورت خودکار در صبح همان روز و روز قبل ارسال می‌شود.</span>
                </p>
              )
            )}
          </div>

          {/* Subtasks Editor (for Tasks) */}
          {kind === 'task' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  زیرمجموعه کارها (چک‌لیست)
                </span>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {toPersianDigits(subtasks.length)} / ۳۰
                </span>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={200}
                  value={newSubtaskTitle}
                  onChange={(e) => setNewSubtaskTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSubtask();
                    }
                  }}
                  placeholder="افزودن زیرکار جدید..."
                  className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                />
                <button
                  type="button"
                  onClick={handleAddSubtask}
                  disabled={!newSubtaskTitle.trim() || subtasks.length >= 30}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium disabled:opacity-35"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>افزودن</span>
                </button>
              </div>

              {subtasks.length > 0 && (
                <ul className="space-y-1 max-h-32 overflow-y-auto custom-scrollbar">
                  {subtasks.map((sub) => (
                    <li
                      key={sub.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setSubtasks((prev) =>
                            prev.map((s) => (s.id === sub.id ? { ...s, done: !s.done } : s)),
                          )
                        }
                        className="flex items-center gap-2 min-w-0 flex-1 text-right"
                      >
                        <span
                          className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                            sub.done
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {sub.done && <Check className="w-3 h-3 stroke-[3]" />}
                        </span>
                        <span
                          className={`text-xs truncate ${
                            sub.done
                              ? 'line-through text-slate-400'
                              : 'text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {sub.title}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSubtasks((prev) => prev.filter((s) => s.id !== sub.id))
                        }
                        aria-label="حذف زیرکار"
                        className="text-slate-400 hover:text-red-600 p-0.5"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Category Selector */}
          <div>
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              دسته‌بندی رنگی
            </span>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_LIST.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      active
                        ? `${cat.softBgClass} border-current ${cat.textClass}`
                        : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${cat.dotClass}`} />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3-Stage Draggable Priority Slider Bar */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                اولویت
              </span>
              <span
                className={`text-xs font-semibold transition-colors duration-150 ${activeStage.labelClass}`}
              >
                {activeStage.label}
              </span>
            </div>

            <div className="px-3 pt-1 pb-0.5 select-none">
              <div
                ref={trackRef}
                role="slider"
                tabIndex={0}
                aria-label="سطح اولویت"
                aria-valuemin={0}
                aria-valuemax={2}
                aria-valuenow={priorityIndex}
                aria-valuetext={activeStage.label}
                onPointerDown={handleTrackPointerDown}
                onPointerMove={handleTrackPointerMove}
                onPointerUp={handleTrackPointerUp}
                onPointerCancel={handleTrackPointerUp}
                onKeyDown={handleSliderKeyDown}
                className="relative h-7 flex items-center cursor-pointer touch-none focus-visible:outline-none group"
              >
                <div
                  className={`relative w-full h-2.5 rounded-full overflow-hidden transition-colors duration-200 ${activeStage.trackTintClass}`}
                >
                  <div
                    style={{ width: `${Math.max(visualPercent, 6)}%` }}
                    className={`absolute inset-y-0 right-0 rounded-full ${activeStage.fillClass} ${
                      dragPercent === null
                        ? 'transition-all duration-200 ease-out'
                        : 'transition-colors duration-150'
                    }`}
                  />
                </div>

                {PRIORITY_STAGES.map((stage, idx) => {
                  const passed = visualPercent >= stage.stepPercent - 1;
                  return (
                    <span
                      key={stage.id}
                      style={{ right: `${stage.stepPercent}%` }}
                      className={`pointer-events-none absolute top-1/2 -translate-y-1/2 translate-x-1/2 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-slate-900 transition-colors duration-150 ${
                        passed
                          ? activeStage.fillClass
                          : 'bg-slate-300 dark:bg-slate-700'
                      } ${idx === priorityIndex ? 'opacity-0' : 'opacity-100'}`}
                    />
                  );
                })}

                <div
                  style={{ right: `${visualPercent}%` }}
                  className={`absolute top-1/2 -translate-y-1/2 translate-x-1/2 w-6 h-6 rounded-full bg-white dark:bg-slate-950 border-2 ${activeStage.knobBorderClass} shadow-md flex items-center justify-center cursor-grab active:cursor-grabbing group-focus-visible:ring-4 ${activeStage.ringClass} ${
                    dragPercent === null
                      ? 'transition-all duration-200 ease-out'
                      : 'scale-110 transition-colors duration-150'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full transition-colors duration-150 ${activeStage.knobDotClass}`}
                  />
                </div>
              </div>

              <div className="mt-1.5 flex items-center justify-between text-[11px]">
                {PRIORITY_STAGES.map((stage, idx) => {
                  const isCurrent = idx === priorityIndex;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      onClick={() => setPriority(stage.id)}
                      className={`px-1 py-0.5 rounded transition-colors ${
                        isCurrent
                          ? `font-semibold ${stage.labelClass}`
                          : 'text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                      }`}
                    >
                      {stage.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label
              htmlFor="item-notes"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
            >
              توضیحات و یادداشت تکمیلی
            </label>
            <textarea
              id="item-notes"
              rows={3}
              maxLength={2000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="جزئیات، لینک جلسه، آدرس یا یادداشت مرتبط..."
              className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 resize-none"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
              {error}
            </p>
          )}

          {/* Footer */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              {editingItem &&
                onDelete &&
                (confirmDelete ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onDelete(editingItem.id);
                        onClose();
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-red-600 hover:bg-red-700 text-white"
                    >
                      تأیید حذف
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-2.5 py-1.5 rounded-lg text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      انصراف
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف</span>
                  </button>
                ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white transition-colors"
              >
                {editingItem ? 'ذخیره تغییرات' : 'افزودن به تقویم'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
