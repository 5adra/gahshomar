import { toPersianDigits } from '../utils/jalali';

export interface NotificationSettings {
  enabled: boolean;
  soundEnabled: boolean;
  /** Default lead time in minutes for timed items without explicit override (-1 = off) */
  defaultLeadMinutes: number;
  morningDigestEnabled: boolean;
  /** 24h HH:MM format, e.g. "08:30" */
  morningDigestTime: string;
  birthdayRemindersEnabled: boolean;
  birthdayDayBeforeEnabled: boolean;
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: true,
  soundEnabled: true,
  defaultLeadMinutes: 15,
  morningDigestEnabled: true,
  morningDigestTime: '08:30',
  birthdayRemindersEnabled: true,
  birthdayDayBeforeEnabled: true,
};

export type ReminderAlertType = 'item' | 'birthday' | 'digest' | 'snooze' | 'test';

export interface ActiveReminderAlert {
  id: string;
  type: ReminderAlertType;
  title: string;
  body: string;
  dateKey: string;
  itemId?: string;
  timeLabel?: string;
  triggeredAt: number;
}

export interface SnoozedReminder {
  id: string;
  type: ReminderAlertType;
  title: string;
  body: string;
  dateKey: string;
  itemId?: string;
  dueAtMs: number;
}

export const REMINDER_LEAD_PRESETS: { value: number; label: string }[] = [
  { value: -1, label: 'بدون یادآور' },
  { value: 0, label: 'در زمان شروع' },
  { value: 5, label: '۵ دقیقه قبل' },
  { value: 10, label: '۱۰ دقیقه قبل' },
  { value: 15, label: '۱۵ دقیقه قبل' },
  { value: 30, label: '۳۰ دقیقه قبل' },
  { value: 60, label: '۱ ساعت قبل' },
  { value: 1440, label: '۱ روز قبل' },
];

export function formatLeadMinutesLabel(minutes?: number): string {
  if (minutes === undefined || minutes < 0) return 'بدون یادآور';
  if (minutes === 0) return 'در زمان شروع';
  if (minutes === 1440) return '۱ روز قبل';
  if (minutes % 1440 === 0) {
    return `${toPersianDigits(minutes / 1440)} روز قبل`;
  }
  if (minutes % 60 === 0) {
    return `${toPersianDigits(minutes / 60)} ساعت قبل`;
  }
  return `${toPersianDigits(minutes)} دقیقه قبل`;
}
