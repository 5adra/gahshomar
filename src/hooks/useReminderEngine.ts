import { useCallback, useEffect, useRef, useState } from 'react';
import {
  checkNativeExactAlarmStatus,
  getNativeNotificationPermission,
  initNativeAndroidNotifications,
  isNativeAndroidPlatform,
  isNativePlatform,
  openNativeExactAlarmSettings,
  requestNativeNotificationPermission,
  scheduleNativeSnooze,
  scheduleNativeTestNotification,
  syncNativeScheduledNotifications,
  type ExactAlarmStatus,
} from '../services/nativeAndroidNotifications';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  formatLeadMinutesLabel,
  type ActiveReminderAlert,
  type NotificationSettings,
  type ReminderAlertType,
  type SnoozedReminder,
} from '../types/notifications';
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
import { playGentleReminderChime } from '../utils/notificationSound';
import { getOccurrencesForSingleDate } from '../utils/recurrence';

const SETTINGS_STORAGE_KEY = 'gahshomar_notification_settings_v1';
const FIRED_STORAGE_KEY = 'gahshomar_fired_reminders_v1';
const SNOOZE_STORAGE_KEY = 'gahshomar_snoozed_reminders_v1';

export type PermissionStatus = NotificationPermission | 'unsupported';

function getInitialPermission(): PermissionStatus {
  if (isNativePlatform()) return 'default';
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

function loadSettings(): NotificationSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<NotificationSettings>;
      return {
        ...DEFAULT_NOTIFICATION_SETTINGS,
        ...parsed,
      };
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_NOTIFICATION_SETTINGS;
}

function loadFiredSet(): Set<string> {
  try {
    const raw = localStorage.getItem(FIRED_STORAGE_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        return new Set(arr.filter((v): v is string => typeof v === 'string'));
      }
    }
  } catch {
    // ignore
  }
  return new Set();
}

function persistFiredSet(set: Set<string>): void {
  try {
    const trimmed = Array.from(set).slice(-350);
    localStorage.setItem(FIRED_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore
  }
}

function loadSnoozes(): SnoozedReminder[] {
  try {
    const raw = localStorage.getItem(SNOOZE_STORAGE_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        return arr as SnoozedReminder[];
      }
    }
  } catch {
    // ignore
  }
  return [];
}

function persistSnoozes(list: SnoozedReminder[]): void {
  try {
    localStorage.setItem(SNOOZE_STORAGE_KEY, JSON.stringify(list.slice(-50)));
  } catch {
    // ignore
  }
}

function parseTimeToMinutes(hhmm: string): number | null {
  if (!/^\d{2}:\d{2}$/.test(hhmm)) return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

function jalaliAndTimeToTimestampMs(dateKey: string, hhmm: string): number | null {
  const mins = parseTimeToMinutes(hhmm);
  if (mins === null) return null;
  const j = parseJalaliKey(dateKey);
  const g = toGregorian(j.jy, j.jm, j.jd);
  const d = new Date(g.gy, g.gm - 1, g.gd, Math.floor(mins / 60), mins % 60, 0, 0);
  return d.getTime();
}

async function sendWebOSNotification(title: string, body: string, tag: string): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const options: NotificationOptions = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    dir: 'rtl',
    lang: 'fa',
    tag,
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(title, options);
        return;
      }
    }
    new Notification(title, options);
  } catch {
    try {
      new Notification(title, options);
    } catch {
      // OS notification blocked or unavailable
    }
  }
}

export interface UseReminderEngineOptions {
  items: PlannerItem[];
  occasionVisibility: OccasionVisibility;
  onJumpToDate?: (dateKey: string) => void;
}

export interface UseReminderEngineResult {
  settings: NotificationSettings;
  updateSettings: (patch: Partial<NotificationSettings>) => void;
  permission: PermissionStatus;
  requestPermission: () => Promise<PermissionStatus>;
  activeAlerts: ActiveReminderAlert[];
  snoozedCount: number;
  dismissAlert: (alertId: string) => void;
  snoozeAlert: (alertId: string, minutes: number) => void;
  sendTestNotification: () => void;
  isNativeAndroid: boolean;
  exactAlarmStatus: ExactAlarmStatus;
  nativeScheduledCount: number;
  openExactAlarmSettings: () => Promise<void>;
}

export function useReminderEngine({
  items,
  occasionVisibility,
  onJumpToDate,
}: UseReminderEngineOptions): UseReminderEngineResult {
  const nativeApp = isNativePlatform();
  const nativeAndroid = isNativeAndroidPlatform();

  const [settings, setSettings] = useState<NotificationSettings>(loadSettings);
  const [permission, setPermission] = useState<PermissionStatus>(getInitialPermission);
  const [exactAlarmStatus, setExactAlarmStatus] = useState<ExactAlarmStatus>('unknown');
  const [nativeScheduledCount, setNativeScheduledCount] = useState<number>(0);
  const [activeAlerts, setActiveAlerts] = useState<ActiveReminderAlert[]>([]);
  const [snoozedList, setSnoozedList] = useState<SnoozedReminder[]>(loadSnoozes);

  const firedRef = useRef<Set<string>>(loadFiredSet());
  const snoozedRef = useRef<SnoozedReminder[]>(snoozedList);
  snoozedRef.current = snoozedList;

  const itemsRef = useRef<PlannerItem[]>(items);
  itemsRef.current = items;

  const settingsRef = useRef<NotificationSettings>(settings);
  settingsRef.current = settings;

  const occasionVisRef = useRef<OccasionVisibility>(occasionVisibility);
  occasionVisRef.current = occasionVisibility;

  const onJumpToDateRef = useRef(onJumpToDate);
  onJumpToDateRef.current = onJumpToDate;

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  useEffect(() => {
    persistSnoozes(snoozedList);
  }, [snoozedList]);

  // Initialize native Android channels, Snooze shade actions, and check native permissions
  useEffect(() => {
    if (!nativeApp) return;
    let cleanup: (() => void) | null = null;
    let mounted = true;

    void (async () => {
      cleanup = await initNativeAndroidNotifications((dateKey) => {
        onJumpToDateRef.current?.(dateKey);
      });
      const perm = await getNativeNotificationPermission();
      const exact = await checkNativeExactAlarmStatus();
      if (!mounted) return;
      setPermission(perm);
      setExactAlarmStatus(exact);
    })();

    return () => {
      mounted = false;
      cleanup?.();
    };
  }, [nativeApp]);

  // Sync 30-day offline native Android AlarmManager queue whenever items/settings/permission change
  useEffect(() => {
    if (!nativeApp || permission !== 'granted') {
      if (nativeApp) setNativeScheduledCount(0);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      void (async () => {
        const count = await syncNativeScheduledNotifications(
          items,
          settings,
          occasionVisibility,
        );
        if (!cancelled) {
          setNativeScheduledCount(count);
        }
      })();
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [nativeApp, permission, items, settings, occasionVisibility]);

  const updateSettings = useCallback((patch: Partial<NotificationSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const triggerAlert = useCallback(
    (payload: {
      id: string;
      type: ReminderAlertType;
      title: string;
      body: string;
      dateKey: string;
      itemId?: string;
      timeLabel?: string;
    }) => {
      const cfg = settingsRef.current;
      const alert: ActiveReminderAlert = {
        ...payload,
        triggeredAt: Date.now(),
      };

      setActiveAlerts((prev) => {
        if (prev.some((a) => a.id === alert.id)) return prev;
        return [alert, ...prev].slice(0, 6);
      });

      if (cfg.soundEnabled) {
        playGentleReminderChime(payload.type === 'digest' ? 'morning' : 'reminder');
      }

      if (!nativeApp) {
        void sendWebOSNotification(alert.title, alert.body, alert.id);
      }
    },
    [nativeApp],
  );

  const requestPermission = useCallback(async (): Promise<PermissionStatus> => {
    if (nativeApp) {
      const result = await requestNativeNotificationPermission();
      setPermission(result);
      const exact = await checkNativeExactAlarmStatus();
      setExactAlarmStatus(exact);
      return result;
    }

    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermission('unsupported');
      return 'unsupported';
    }
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      return result;
    } catch {
      const current = Notification.permission;
      setPermission(current);
      return current;
    }
  }, [nativeApp]);

  const openExactAlarmSettings = useCallback(async () => {
    await openNativeExactAlarmSettings();
    const next = await checkNativeExactAlarmStatus();
    setExactAlarmStatus(next);
  }, []);

  const dismissAlert = useCallback((alertId: string) => {
    setActiveAlerts((prev) => prev.filter((a) => a.id !== alertId));
  }, []);

  const snoozeAlert = useCallback(
    (alertId: string, minutes: number) => {
      setActiveAlerts((prev) => {
        const target = prev.find((a) => a.id === alertId);
        if (target) {
          if (nativeApp) {
            void scheduleNativeSnooze(target.title, target.body, target.dateKey, minutes);
          } else {
            const snoozed: SnoozedReminder = {
              id: `snooze:${target.id}:${Date.now()}`,
              type: 'snooze',
              title: target.title,
              body: target.body,
              dateKey: target.dateKey,
              itemId: target.itemId,
              dueAtMs: Date.now() + minutes * 60_000,
            };
            setSnoozedList((curr) => [...curr, snoozed]);
          }
        }
        return prev.filter((a) => a.id !== alertId);
      });
    },
    [nativeApp],
  );

  const sendTestNotification = useCallback(() => {
    const now = new Date();
    const todayJalali = toJalaali(now.getFullYear(), now.getMonth() + 1, now.getDate());
    const todayKey = formatJalaliKey(todayJalali);

    if (nativeApp) {
      void scheduleNativeTestNotification();
    }

    triggerAlert({
      id: `test:${Date.now()}`,
      type: 'test',
      title: nativeApp ? 'اعلان آزمایشی آفلاین (۳ ثانیه دیگر)' : 'اعلان آزمایشی گاه‌شمار',
      body: nativeApp
        ? 'اعلان بومی اندروید برای ۳ ثانیه دیگر زمان‌بندی شد؛ حتی اگر برنامه را ببندید ارسال می‌شود.'
        : 'سیستم یادآور و صدای ملایم با موفقیت روی دستگاه شما فعال است. می‌توانید دکمه تعویق را هم امتحان کنید.',
      dateKey: todayKey,
      timeLabel: `${toPersianDigits(String(now.getHours()).padStart(2, '0'))}:${toPersianDigits(String(now.getMinutes()).padStart(2, '0'))}`,
    });
  }, [nativeApp, triggerAlert]);

  // Periodic in-app / PWA reminder evaluation loop (every 15 seconds)
  useEffect(() => {
    const evaluateReminders = () => {
      const cfg = settingsRef.current;
      if (!cfg.enabled) return;

      const now = new Date();
      const nowMs = now.getTime();
      const nowMinutesOfDay = now.getHours() * 60 + now.getMinutes();

      // 1) Process due in-app snoozed reminders (web/PWA)
      const currentSnoozes = snoozedRef.current;
      if (currentSnoozes.length > 0) {
        const due = currentSnoozes.filter((s) => nowMs >= s.dueAtMs);
        if (due.length > 0) {
          setSnoozedList((prev) => prev.filter((s) => nowMs < s.dueAtMs));
          for (const s of due) {
            triggerAlert({
              id: s.id,
              type: 'snooze',
              title: `یادآوری مجدد: ${s.title}`,
              body: s.body,
              dateKey: s.dateKey,
              itemId: s.itemId,
              timeLabel: 'به تعویق افتاده',
            });
          }
        }
      }

      const todayJalali = toJalaali(now.getFullYear(), now.getMonth() + 1, now.getDate());
      const todayKey = formatJalaliKey(todayJalali);
      const tomorrowJalali = addDaysJalali(todayJalali, 1);
      const tomorrowKey = formatJalaliKey(tomorrowJalali);

      const allItems = itemsRef.current;
      const todayOccs = getOccurrencesForSingleDate(allItems, todayKey);
      const tomorrowOccs = getOccurrencesForSingleDate(allItems, tomorrowKey);
      const fired = firedRef.current;
      let firedChanged = false;

      const markFired = (key: string): boolean => {
        if (fired.has(key)) return false;
        fired.add(key);
        firedChanged = true;
        return true;
      };

      // 2) Pre-event & timed task reminders
      const checkCandidates = [...todayOccs, ...tomorrowOccs];
      for (const occ of checkCandidates) {
        if (occ.isCompletedOnDate) continue;
        const item = occ.item;
        if (!item.startTime) continue;

        const leadMinutes =
          typeof item.reminderMinutesBefore === 'number'
            ? item.reminderMinutesBefore
            : cfg.defaultLeadMinutes;

        if (leadMinutes < 0) continue;

        const startMs = jalaliAndTimeToTimestampMs(occ.occurrenceDateKey, item.startTime);
        if (startMs === null) continue;

        const triggerMs = startMs - leadMinutes * 60_000;
        const expireMs = startMs + 10 * 60_000;

        if (nowMs >= triggerMs && nowMs <= expireMs) {
          const dedupeKey = `item:${item.id}:${occ.occurrenceDateKey}:${item.startTime}:${leadMinutes}`;
          if (markFired(dedupeKey)) {
            const kindLabel = item.kind === 'task' ? 'وظیفه' : 'رویداد';
            const isTomorrow = occ.occurrenceDateKey === tomorrowKey;
            const datePrefix = isTomorrow ? 'فردا ' : 'امروز ';
            const leadDesc =
              leadMinutes === 0
                ? 'هم‌اکنون زمان شروع است'
                : `${formatLeadMinutesLabel(leadMinutes)} از ساعت ${toPersianDigits(item.startTime)}`;

            triggerAlert({
              id: dedupeKey,
              type: 'item',
              title: `${kindLabel}: ${item.title}`,
              body: `${datePrefix}· ${leadDesc}`,
              dateKey: occ.occurrenceDateKey,
              itemId: item.id,
              timeLabel: toPersianDigits(item.startTime),
            });
          }
        }
      }

      const morningMinutes = parseTimeToMinutes(cfg.morningDigestTime) ?? 8 * 60 + 30;

      // 3) Birthday & Important Registered Occasion Reminders
      if (cfg.birthdayRemindersEnabled && nowMinutesOfDay >= morningMinutes) {
        for (const occ of todayOccs) {
          if (occ.isCompletedOnDate) continue;
          const item = occ.item;
          const isBirthday = item.category === 'birthday';
          const isUntimedUrgent = !item.startTime && item.priority === 'urgent';
          if (!isBirthday && !isUntimedUrgent) continue;

          const dedupeKey = `bday_today:${item.id}:${todayKey}`;
          if (markFired(dedupeKey)) {
            triggerAlert({
              id: dedupeKey,
              type: 'birthday',
              title: isBirthday
                ? `تولد و مناسبت امروز: ${item.title}`
                : `مورد فوری امروز: ${item.title}`,
              body: `${toPersianDigits(todayJalali.jd)} ${JALALI_MONTHS[todayJalali.jm - 1]} ${toPersianDigits(todayJalali.jy)}`,
              dateKey: todayKey,
              itemId: item.id,
              timeLabel: 'امروز',
            });
          }
        }

        if (cfg.birthdayDayBeforeEnabled) {
          for (const occ of tomorrowOccs) {
            const item = occ.item;
            if (item.category !== 'birthday') continue;
            const dedupeKey = `bday_tomorrow:${item.id}:${tomorrowKey}`;
            if (markFired(dedupeKey)) {
              triggerAlert({
                id: dedupeKey,
                type: 'birthday',
                title: `یادآوری فردا: ${item.title}`,
                body: `فردا ${toPersianDigits(tomorrowJalali.jd)} ${JALALI_MONTHS[tomorrowJalali.jm - 1]} است — یادت نره آماده باشی!`,
                dateKey: tomorrowKey,
                itemId: item.id,
                timeLabel: 'فردا',
              });
            }
          }
        }
      }

      // 4) Daily Morning Digest
      if (
        cfg.morningDigestEnabled &&
        nowMinutesOfDay >= morningMinutes &&
        nowMinutesOfDay < 23 * 60
      ) {
        const digestKey = `digest:${todayKey}`;
        if (markFired(digestKey)) {
          const eventCount = todayOccs.filter((o) => o.item.kind === 'event').length;
          const pendingTaskCount = todayOccs.filter(
            (o) => o.item.kind === 'task' && !o.isCompletedOnDate,
          ).length;
          const bdayCount = todayOccs.filter((o) => o.item.category === 'birthday').length;
          const officialOccasions = getOccasionsForJalaliDate(
            todayJalali,
            occasionVisRef.current,
          );

          const parts: string[] = [];
          if (eventCount > 0) parts.push(`${toPersianDigits(eventCount)} رویداد`);
          if (pendingTaskCount > 0)
            parts.push(`${toPersianDigits(pendingTaskCount)} وظیفه در انتظار`);
          if (bdayCount > 0) parts.push(`${toPersianDigits(bdayCount)} تولد و مناسبت`);

          const summaryCore =
            parts.length > 0
              ? `امروز ${parts.join('، ')} دارید.`
              : 'امروز برنامه شلوغی ثبت نشده است؛ روز آرامی پیش رو دارید.';
          const occasionLine =
            officialOccasions.length > 0 ? ` مناسبت امروز: ${officialOccasions[0].title}` : '';

          triggerAlert({
            id: digestKey,
            type: 'digest',
            title: `خلاصه روزانه · ${toPersianDigits(todayJalali.jd)} ${JALALI_MONTHS[todayJalali.jm - 1]}`,
            body: `${summaryCore}${occasionLine}`,
            dateKey: todayKey,
            timeLabel: toPersianDigits(cfg.morningDigestTime),
          });
        }
      }

      if (firedChanged) {
        persistFiredSet(fired);
      }
    };

    evaluateReminders();
    const timer = window.setInterval(evaluateReminders, 15_000);
    return () => window.clearInterval(timer);
  }, [triggerAlert]);

  return {
    settings,
    updateSettings,
    permission,
    requestPermission,
    activeAlerts,
    snoozedCount: snoozedList.length,
    dismissAlert,
    snoozeAlert,
    sendTestNotification,
    isNativeAndroid: nativeAndroid,
    exactAlarmStatus,
    nativeScheduledCount,
    openExactAlarmSettings,
  };
}
