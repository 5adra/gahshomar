import { Capacitor } from '@capacitor/core';
import {
  LocalNotifications,
  type LocalNotificationSchema,
} from '@capacitor/local-notifications';
import { formatLeadMinutesLabel, type NotificationSettings } from '../types/notifications';
import type { PlannerItem } from '../types/planner';
import { getOccasionsForJalaliDate, type OccasionVisibility } from '../utils/eventsEngine';
import {
  JALALI_MONTHS,
  addDaysJalali,
  formatJalaliKey,
  parseJalaliKey,
  toGregorian,
  toJalaali,
  toPersianDigits,
} from '../utils/jalali';
import { getOccurrencesForSingleDate } from '../utils/recurrence';

const ACTION_TYPE_REMINDER = 'GAHSHOMAR_REMINDER_ACTIONS';
const CHANNEL_REMINDERS = 'gahshomar_reminders';
const CHANNEL_BIRTHDAYS = 'gahshomar_birthdays';
const CHANNEL_DIGEST = 'gahshomar_digest';

// Stable 32-bit positive integer hash for deterministic Android notification IDs
function stableNotificationId(key: string): number {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  // Keep in range [1000, 2147480000]
  return 1000 + (Math.abs(hash) % 2147470000);
}

function parseTimeToMinutes(hhmm: string): number | null {
  if (!/^\d{2}:\d{2}$/.test(hhmm)) return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

function jalaliAndMinutesToDate(dateKey: string, minutesOfDay: number): Date {
  const j = parseJalaliKey(dateKey);
  const g = toGregorian(j.jy, j.jm, j.jd);
  const h = Math.floor(minutesOfDay / 60);
  const m = minutesOfDay % 60;
  return new Date(g.gy, g.gm - 1, g.gd, h, m, 0, 0);
}

export function isNativeAndroidPlatform(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

export type ExactAlarmStatus = 'granted' | 'denied' | 'unknown';

export async function getNativeNotificationPermission(): Promise<NotificationPermission> {
  if (!isNativePlatform()) return 'default';
  try {
    const res = await LocalNotifications.checkPermissions();
    if (res.display === 'granted') return 'granted';
    if (res.display === 'denied') return 'denied';
    return 'default';
  } catch {
    return 'default';
  }
}

export async function requestNativeNotificationPermission(): Promise<NotificationPermission> {
  if (!isNativePlatform()) return 'default';
  try {
    const res = await LocalNotifications.requestPermissions();
    if (res.display === 'granted') return 'granted';
    if (res.display === 'denied') return 'denied';
    return 'default';
  } catch {
    return 'default';
  }
}

export async function checkNativeExactAlarmStatus(): Promise<ExactAlarmStatus> {
  if (!isNativeAndroidPlatform()) return 'unknown';
  try {
    const res = await LocalNotifications.checkExactNotificationSetting();
    if (res.exact_alarm === 'granted') return 'granted';
    if (res.exact_alarm === 'denied') return 'denied';
    return 'unknown';
  } catch {
    return 'unknown';
  }
}

export async function openNativeExactAlarmSettings(): Promise<void> {
  if (!isNativeAndroidPlatform()) return;
  try {
    await LocalNotifications.changeExactNotificationSetting();
  } catch {
    // Ignore on Android versions below 12 where exact alarm settings don't exist
  }
}

export async function scheduleNativeSnooze(
  title: string,
  body: string,
  dateKey: string,
  minutes: number,
): Promise<void> {
  if (!isNativePlatform()) return;
  const triggerAt = new Date(Date.now() + Math.max(1, minutes) * 60_000);
  const id = stableNotificationId(`snooze:${title}:${dateKey}:${triggerAt.getTime()}`);

  try {
    await LocalNotifications.schedule({
      notifications: [
        {
          id,
          title: `یادآوری مجدد: ${title}`,
          body,
          channelId: CHANNEL_REMINDERS,
          actionTypeId: ACTION_TYPE_REMINDER,
          schedule: {
            at: triggerAt,
            allowWhileIdle: true,
          },
          extra: {
            dateKey,
            originalTitle: title,
            originalBody: body,
            kind: 'snooze',
          },
        },
      ],
    });
  } catch {
    // Ignore scheduling failure if permission revoked
  }
}

export async function scheduleNativeTestNotification(): Promise<void> {
  if (!isNativePlatform()) return;
  const now = new Date();
  const todayJalali = toJalaali(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const todayKey = formatJalaliKey(todayJalali);
  const triggerAt = new Date(Date.now() + 3000);

  try {
    await LocalNotifications.schedule({
      notifications: [
        {
          id: stableNotificationId(`test:${Date.now()}`),
          title: 'اعلان آزمایشی آفلاین گاه‌شمار',
          body: 'زمان‌بند بومی اندروید (AlarmManager) فعال است؛ حتی در حالت بسته و آفلاین اعلان ارسال می‌شود.',
          channelId: CHANNEL_REMINDERS,
          actionTypeId: ACTION_TYPE_REMINDER,
          schedule: {
            at: triggerAt,
            allowWhileIdle: true,
          },
          extra: {
            dateKey: todayKey,
            originalTitle: 'اعلان آزمایشی آفلاین گاه‌شمار',
            originalBody: 'یادآور بومی اندروید آماده کار است.',
            kind: 'test',
          },
        },
      ],
    });
  } catch {
    // Ignore if permissions denied
  }
}

let initialized = false;

export async function initNativeAndroidNotifications(
  onJumpToDate?: (dateKey: string) => void,
): Promise<() => void> {
  if (!isNativePlatform()) return () => {};

  if (!initialized) {
    initialized = true;

    if (isNativeAndroidPlatform()) {
      try {
        await LocalNotifications.createChannel({
          id: CHANNEL_REMINDERS,
          name: 'یادآوری رویدادها و تسک‌ها',
          description: 'اعلان‌های زمان‌بندی‌شده پیش از شروع رویدادها و وظایف روزانه',
          importance: 4,
          visibility: 1,
          vibration: true,
          lights: true,
          lightColor: '#2563eb',
        });

        await LocalNotifications.createChannel({
          id: CHANNEL_BIRTHDAYS,
          name: 'تولدها و مناسبت‌های مهم',
          description: 'یادآور صبحگاهی تولدها، سالگردها و کارهای فوری',
          importance: 4,
          visibility: 1,
          vibration: true,
          lights: true,
          lightColor: '#e11d48',
        });

        await LocalNotifications.createChannel({
          id: CHANNEL_DIGEST,
          name: 'خلاصه روزانه صبحگاهی',
          description: 'گزارش صبحگاهی تعداد رویدادها، کارها و مناسبت روز',
          importance: 3,
          visibility: 1,
          vibration: true,
        });
      } catch {
        // Channel creation may fail on non-Android platforms
      }
    }

    try {
      await LocalNotifications.registerActionTypes({
        types: [
          {
            id: ACTION_TYPE_REMINDER,
            actions: [
              { id: 'snooze_5', title: 'تعویق ۵ دقیقه' },
              { id: 'snooze_15', title: 'تعویق ۱۵ دقیقه' },
              { id: 'snooze_60', title: 'تعویق ۱ ساعت' },
            ],
          },
        ],
      });
    } catch {
      // Action registration optional fallback
    }
  }

  const handle = await LocalNotifications.addListener(
    'localNotificationActionPerformed',
    (event) => {
      const extra = (event.notification.extra ?? {}) as {
        dateKey?: string;
        originalTitle?: string;
        originalBody?: string;
      };
      const title = extra.originalTitle || event.notification.title || 'یادآور گاه‌شمار';
      const body = extra.originalBody || event.notification.body || '';
      const dateKey = extra.dateKey || '';

      if (event.actionId === 'snooze_5') {
        void scheduleNativeSnooze(title, body, dateKey, 5);
        return;
      }
      if (event.actionId === 'snooze_15') {
        void scheduleNativeSnooze(title, body, dateKey, 15);
        return;
      }
      if (event.actionId === 'snooze_60') {
        void scheduleNativeSnooze(title, body, dateKey, 60);
        return;
      }

      if (dateKey && onJumpToDate) {
        onJumpToDate(dateKey);
      }
    },
  );

  return () => {
    void handle.remove();
  };
}

/**
 * Schedules up to 30 days of exact offline Android AlarmManager notifications
 * for timed items (recurring + one-off), birthdays/occasions, and daily morning digests.
 * Returns the number of scheduled native alarms.
 */
export async function syncNativeScheduledNotifications(
  items: PlannerItem[],
  settings: NotificationSettings,
  occasionVisibility: OccasionVisibility,
): Promise<number> {
  if (!isNativePlatform()) return 0;

  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') return 0;

    // Cancel previously synced non-snooze alarms before rescheduling
    const pending = await LocalNotifications.getPending();
    const toCancel = pending.notifications.filter(
      (n) => (n.extra as { kind?: string } | undefined)?.kind !== 'snooze',
    );
    if (toCancel.length > 0) {
      await LocalNotifications.cancel({
        notifications: toCancel.map((n) => ({ id: n.id })),
      });
    }

    if (!settings.enabled) return 0;

    const now = new Date();
    const nowMs = now.getTime();
    const minFutureMs = nowMs + 5_000;
    const todayJalali = toJalaali(now.getFullYear(), now.getMonth() + 1, now.getDate());
    const morningMinutes = parseTimeToMinutes(settings.morningDigestTime) ?? 8 * 60 + 30;

    const scheduled: LocalNotificationSchema[] = [];
    const seenIds = new Set<number>();

    const pushAlarm = (alarm: LocalNotificationSchema) => {
      if (seenIds.has(alarm.id)) return;
      seenIds.add(alarm.id);
      scheduled.push(alarm);
    };

    const LOOKAHEAD_DAYS = 30;
    const DIGEST_DAYS = 14;

    for (let offset = 0; offset <= LOOKAHEAD_DAYS; offset++) {
      const targetJalali = addDaysJalali(todayJalali, offset);
      const dateKey = formatJalaliKey(targetJalali);
      const occs = getOccurrencesForSingleDate(items, dateKey);

      // 1) Pre-event & timed task reminders
      for (const occ of occs) {
        if (occ.isCompletedOnDate) continue;
        const item = occ.item;
        if (!item.startTime) continue;

        const leadMinutes =
          typeof item.reminderMinutesBefore === 'number'
            ? item.reminderMinutesBefore
            : settings.defaultLeadMinutes;
        if (leadMinutes < 0) continue;

        const startMin = parseTimeToMinutes(item.startTime);
        if (startMin === null) continue;

        const startDate = jalaliAndMinutesToDate(dateKey, startMin);
        const triggerMs = startDate.getTime() - leadMinutes * 60_000;
        if (triggerMs < minFutureMs) continue;

        const kindLabel = item.kind === 'task' ? 'وظیفه' : 'رویداد';
        const leadDesc =
          leadMinutes === 0
            ? 'هم‌اکنون زمان شروع است'
            : `${formatLeadMinutesLabel(leadMinutes)} از ساعت ${toPersianDigits(item.startTime)}`;
        const title = `${kindLabel}: ${item.title}`;
        const body = `${toPersianDigits(targetJalali.jd)} ${JALALI_MONTHS[targetJalali.jm - 1]} · ${leadDesc}`;

        pushAlarm({
          id: stableNotificationId(`item:${item.id}:${dateKey}:${item.startTime}:${leadMinutes}`),
          title,
          body,
          channelId: CHANNEL_REMINDERS,
          actionTypeId: ACTION_TYPE_REMINDER,
          schedule: {
            at: new Date(triggerMs),
            allowWhileIdle: true,
          },
          extra: {
            dateKey,
            itemId: item.id,
            originalTitle: title,
            originalBody: body,
            kind: 'item',
          },
        });
      }

      // 2) Birthdays & important untimed urgent items
      if (settings.birthdayRemindersEnabled) {
        const morningDate = jalaliAndMinutesToDate(dateKey, morningMinutes);
        if (morningDate.getTime() >= minFutureMs) {
          for (const occ of occs) {
            if (occ.isCompletedOnDate) continue;
            const item = occ.item;
            const isBirthday = item.category === 'birthday';
            const isUntimedUrgent = !item.startTime && item.priority === 'urgent';
            if (!isBirthday && !isUntimedUrgent) continue;

            const title = isBirthday
              ? `تولد و مناسبت امروز: ${item.title}`
              : `مورد فوری امروز: ${item.title}`;
            const body = `${toPersianDigits(targetJalali.jd)} ${JALALI_MONTHS[targetJalali.jm - 1]} ${toPersianDigits(targetJalali.jy)}`;

            pushAlarm({
              id: stableNotificationId(`bday:${item.id}:${dateKey}`),
              title,
              body,
              channelId: CHANNEL_BIRTHDAYS,
              actionTypeId: ACTION_TYPE_REMINDER,
              schedule: {
                at: morningDate,
                allowWhileIdle: true,
              },
              extra: {
                dateKey,
                itemId: item.id,
                originalTitle: title,
                originalBody: body,
                kind: 'birthday',
              },
            });
          }
        }

        // Day-before birthday reminder
        if (settings.birthdayDayBeforeEnabled && offset >= 1) {
          const prevJalali = addDaysJalali(targetJalali, -1);
          const prevDateKey = formatJalaliKey(prevJalali);
          const prevMorningDate = jalaliAndMinutesToDate(prevDateKey, morningMinutes);
          if (prevMorningDate.getTime() >= minFutureMs) {
            for (const occ of occs) {
              if (occ.item.category !== 'birthday') continue;
              const title = `یادآوری فردا: ${occ.item.title}`;
              const body = `فردا ${toPersianDigits(targetJalali.jd)} ${JALALI_MONTHS[targetJalali.jm - 1]} است — یادت نره آماده باشی!`;

              pushAlarm({
                id: stableNotificationId(`bday_prev:${occ.item.id}:${dateKey}`),
                title,
                body,
                channelId: CHANNEL_BIRTHDAYS,
                actionTypeId: ACTION_TYPE_REMINDER,
                schedule: {
                  at: prevMorningDate,
                  allowWhileIdle: true,
                },
                extra: {
                  dateKey,
                  itemId: occ.item.id,
                  originalTitle: title,
                  originalBody: body,
                  kind: 'birthday',
                },
              });
            }
          }
        }
      }

      // 3) Daily Morning Digest (next 14 days)
      if (settings.morningDigestEnabled && offset <= DIGEST_DAYS) {
        const digestDate = jalaliAndMinutesToDate(dateKey, morningMinutes);
        if (digestDate.getTime() >= minFutureMs) {
          const eventCount = occs.filter((o) => o.item.kind === 'event').length;
          const pendingTaskCount = occs.filter(
            (o) => o.item.kind === 'task' && !o.isCompletedOnDate,
          ).length;
          const bdayCount = occs.filter((o) => o.item.category === 'birthday').length;
          const officialOccasions = getOccasionsForJalaliDate(targetJalali, occasionVisibility);

          const parts: string[] = [];
          if (eventCount > 0) parts.push(`${toPersianDigits(eventCount)} رویداد`);
          if (pendingTaskCount > 0) parts.push(`${toPersianDigits(pendingTaskCount)} وظیفه`);
          if (bdayCount > 0) parts.push(`${toPersianDigits(bdayCount)} تولد و مناسبت`);

          const summaryCore =
            parts.length > 0
              ? `امروز ${parts.join('، ')} دارید.`
              : 'امروز برنامه ثبت‌شده‌ای ندارید؛ روز آرامی پیش رو است.';
          const occasionLine =
            officialOccasions.length > 0 ? ` مناسبت امروز: ${officialOccasions[0].title}` : '';
          const title = `خلاصه روزانه · ${toPersianDigits(targetJalali.jd)} ${JALALI_MONTHS[targetJalali.jm - 1]}`;
          const body = `${summaryCore}${occasionLine}`;

          pushAlarm({
            id: stableNotificationId(`digest:${dateKey}`),
            title,
            body,
            channelId: CHANNEL_DIGEST,
            schedule: {
              at: digestDate,
              allowWhileIdle: true,
            },
            extra: {
              dateKey,
              originalTitle: title,
              originalBody: body,
              kind: 'digest',
            },
          });
        }
      }
    }

    // Sort chronologically and keep top 120 alarms (safe for Android AlarmManager OEM limits)
    scheduled.sort((a, b) => {
      const ta = a.schedule?.at ? new Date(a.schedule.at).getTime() : 0;
      const tb = b.schedule?.at ? new Date(b.schedule.at).getTime() : 0;
      return ta - tb;
    });

    const batch = scheduled.slice(0, 120);
    if (batch.length > 0) {
      await LocalNotifications.schedule({ notifications: batch });
    }
    return batch.length;
  } catch {
    return 0;
  }
}
