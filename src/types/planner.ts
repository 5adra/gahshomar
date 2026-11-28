export type ItemKind = 'event' | 'task';

export type CategoryId = 'work' | 'personal' | 'education' | 'finance' | 'birthday';

export type PriorityLevel = 'normal' | 'important' | 'urgent';

export type ViewMode = 'month' | 'week' | 'year' | 'agenda' | 'analytics';

export type OccasionSource = 'national' | 'international' | 'religious';

export type OccasionType =
  | 'celebration'
  | 'commemoration'
  | 'official'
  | 'international'
  | 'mourning';

export type RecurrenceFrequency = 'none' | 'daily' | 'weekly' | 'biweekly' | 'monthly' | 'yearly';

export interface RecurrenceRule {
  frequency: RecurrenceFrequency;
  /** Persian weekday indices: 0 = Saturday .. 6 = Friday (used when frequency === 'weekly' or 'biweekly') */
  daysOfWeek?: number[];
  /** Optional inclusive end Jalali date YYYY-MM-DD */
  untilDateKey?: string;
}

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface PlannerItem {
  id: string;
  userId?: string;
  kind: ItemKind;
  title: string;
  /** Canonical Jalali date key in YYYY-MM-DD format (ASCII digits, e.g. "1405-08-29") */
  dateKey: string;
  /** Optional start time in HH:MM 24h format */
  startTime?: string;
  /** Optional end time in HH:MM 24h format */
  endTime?: string;
  /** Completion status (for non-recurring tasks) */
  completed: boolean;
  category: CategoryId;
  priority: PriorityLevel;
  notes?: string;
  /** Optional recurrence schedule */
  recurrence?: RecurrenceRule;
  /** Per-date completion keys for recurring tasks (YYYY-MM-DD) */
  completedOccurrenceKeys?: string[];
  /** Optional checklist of subtasks */
  subtasks?: Subtask[];
  /** Actual Pomodoro focus minutes logged on this item */
  focusedMinutes?: number;
  /** Original Jalali dateKey when manually postponed to tomorrow */
  postponedFromDateKey?: string;
  /** Optional reminder lead time in minutes before start (-1 = disabled, 0..10080 = minutes before) */
  reminderMinutesBefore?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ResolvedOccurrence {
  item: PlannerItem;
  occurrenceDateKey: string;
  isRecurringInstance: boolean;
  isCompletedOnDate: boolean;
}

export interface CalendarOccasion {
  id: string;
  title: string;
  type: OccasionType;
  source: OccasionSource;
  isHoliday: boolean;
  gregorianDate?: string;
  hijriDay?: number;
}

export interface JalaliDate {
  jy: number;
  jm: number;
  jd: number;
}

export interface GregorianDate {
  gy: number;
  gm: number;
  gd: number;
}

export interface HijriDate {
  hy: number;
  hm: number;
  hd: number;
}

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  chartColor: string;
  dotClass: string;
  textClass: string;
  softBgClass: string;
  ringClass: string;
}

export interface PriorityMeta {
  id: PriorityLevel;
  label: string;
  textClass: string;
  dotClass: string;
}

export const CATEGORIES: Record<CategoryId, CategoryMeta> = {
  work: {
    id: 'work',
    label: 'کاری',
    chartColor: '#2563eb',
    dotClass: 'bg-blue-600 dark:bg-blue-400',
    textClass: 'text-blue-700 dark:text-blue-300',
    softBgClass: 'bg-blue-50/90 dark:bg-blue-950/45',
    ringClass: 'ring-blue-600/20 dark:ring-blue-400/25',
  },
  personal: {
    id: 'personal',
    label: 'شخصی',
    chartColor: '#059669',
    dotClass: 'bg-emerald-600 dark:bg-emerald-400',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    softBgClass: 'bg-emerald-50/90 dark:bg-emerald-950/45',
    ringClass: 'ring-emerald-600/20 dark:ring-emerald-400/25',
  },
  education: {
    id: 'education',
    label: 'آموزشی',
    chartColor: '#7c3aed',
    dotClass: 'bg-violet-600 dark:bg-violet-400',
    textClass: 'text-violet-700 dark:text-violet-300',
    softBgClass: 'bg-violet-50/90 dark:bg-violet-950/45',
    ringClass: 'ring-violet-600/20 dark:ring-violet-400/25',
  },
  finance: {
    id: 'finance',
    label: 'مالی',
    chartColor: '#d97706',
    dotClass: 'bg-amber-600 dark:bg-amber-400',
    textClass: 'text-amber-700 dark:text-amber-300',
    softBgClass: 'bg-amber-50/90 dark:bg-amber-950/45',
    ringClass: 'ring-amber-600/20 dark:ring-amber-400/25',
  },
  birthday: {
    id: 'birthday',
    label: 'تولد و مناسبت',
    chartColor: '#e11d48',
    dotClass: 'bg-rose-600 dark:bg-rose-400',
    textClass: 'text-rose-700 dark:text-rose-300',
    softBgClass: 'bg-rose-50/90 dark:bg-rose-950/45',
    ringClass: 'ring-rose-600/20 dark:ring-rose-400/25',
  },
};

export const CATEGORY_LIST: CategoryMeta[] = [
  CATEGORIES.work,
  CATEGORIES.personal,
  CATEGORIES.education,
  CATEGORIES.finance,
  CATEGORIES.birthday,
];

export const PRIORITIES: Record<PriorityLevel, PriorityMeta> = {
  normal: {
    id: 'normal',
    label: 'عادی',
    textClass: 'text-slate-600 dark:text-slate-400',
    dotClass: 'bg-slate-400 dark:bg-slate-500',
  },
  important: {
    id: 'important',
    label: 'مهم',
    textClass: 'text-amber-700 dark:text-amber-400',
    dotClass: 'bg-amber-500 dark:bg-amber-400',
  },
  urgent: {
    id: 'urgent',
    label: 'فوری',
    textClass: 'text-red-700 dark:text-red-400',
    dotClass: 'bg-red-600 dark:bg-red-400',
  },
};

export const PRIORITY_LIST: PriorityMeta[] = [
  PRIORITIES.normal,
  PRIORITIES.important,
  PRIORITIES.urgent,
];

export const RECURRENCE_LABELS: Record<RecurrenceFrequency, string> = {
  none: 'بدون تکرار',
  daily: 'روزانه',
  weekly: 'هفتگی',
  biweekly: 'یک هفته در میان',
  monthly: 'ماهانه (شمسی)',
  yearly: 'سالانه (شمسی)',
};
