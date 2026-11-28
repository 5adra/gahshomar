import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  CloudUpload,
  PanelLeftOpen,
  Settings,
  X,
} from 'lucide-react';
import { AgendaView } from './components/AgendaView';
import { DayDetailPanel } from './components/DayDetailPanel';
import { ItemModal, type ItemFormPayload } from './components/ItemModal';
import { MobileBottomNav } from './components/MobileBottomNav';
import { MonthView } from './components/MonthView';
import { MonthlyAnalyticsView } from './components/MonthlyAnalyticsView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PomodoroWidget } from './components/PomodoroWidget';
import { ReminderToastStack } from './components/ReminderToastStack';
import { SettingsModal, type SettingsTab } from './components/SettingsModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { Sidebar } from './components/Sidebar';
import { SmartQuickBar } from './components/SmartQuickBar';
import { TopBar } from './components/TopBar';
import { WeekView } from './components/WeekView';
import { YearView } from './components/YearView';
import { usePWAInstall } from './hooks/usePWAInstall';
import { useReminderEngine } from './hooks/useReminderEngine';
import { createSeedItems } from './data/seedItems';
import { auth, googleProvider } from './firebase';
import {
  createCloudItem,
  deleteCloudItem,
  ensureUserProfile,
  makeSafeId,
  subscribeUserItems,
  updateCloudItem,
} from './services/firestorePlanner';
import {
  CATEGORY_LIST,
  type CategoryId,
  type ItemKind,
  type PlannerItem,
  type RecurrenceRule,
  type ViewMode,
} from './types/planner';
import type { OccasionVisibility } from './utils/eventsEngine';
import {
  JALALI_MONTHS,
  addDaysJalali,
  formatJalaliKey,
  getMonthGregorianSpan,
  getPersianWeekday,
  getTodayJalali,
  isLeapJalaaliYear,
  pad2,
  parseJalaliKey,
  toPersianDigits,
} from './utils/jalali';
import { getOccurrencesForSingleDate } from './utils/recurrence';
import type { ParsedQuickInput } from './utils/smartPersianParser';

const STORAGE_KEY = 'gahshomar_jalali_planner_items_v1';
const THEME_KEY = 'gahshomar_theme_v1';
const CENTERED_DAY_KEY = 'gahshomar_centered_day_mode_v1';
const ALL_CATEGORIES = new Set<CategoryId>(CATEGORY_LIST.map((c) => c.id));
const YEAR_RANGE = Array.from({ length: 71 }, (_, idx) => 1380 + idx);

function loadInitialItems(): PlannerItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed as PlannerItem[];
      }
    }
  } catch {
    // Fallback to seed items if localStorage is unavailable or corrupt
  }
  return createSeedItems(getTodayJalali());
}

function loadInitialTheme(): boolean {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
  } catch {
    // ignore
  }
  return false;
}

function loadInitialCenteredDayMode(): boolean {
  try {
    const saved = localStorage.getItem(CENTERED_DAY_KEY);
    if (saved === 'false') return false;
    if (saved === 'true') return true;
  } catch {
    // ignore
  }
  return true;
}

function parseHHMM(val?: string): number | null {
  if (!val || !/^\d{2}:\d{2}$/.test(val)) return null;
  const [h, m] = val.split(':').map(Number);
  return h * 60 + m;
}

function formatMinutesToHHMM(totalMin: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMin));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

export default function App() {
  const today = useMemo(() => getTodayJalali(), []);
  const todayKey = useMemo(() => formatJalaliKey(today), [today]);

  // Dual-mode state: localStorage (guest) vs Firestore (signed-in user)
  const [localItems, setLocalItems] = useState<PlannerItem[]>(loadInitialItems);
  const [cloudItems, setCloudItems] = useState<PlannerItem[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [cloudReady, setCloudReady] = useState<boolean>(false);
  const [migratingLocal, setMigratingLocal] = useState<boolean>(false);
  const [dismissedMigration, setDismissedMigration] = useState<boolean>(false);
  const [cloudNotice, setCloudNotice] = useState<string | null>(null);

  const [isDark, setIsDark] = useState<boolean>(loadInitialTheme);
  const [centeredDayMode, setCenteredDayMode] = useState<boolean>(loadInitialCenteredDayMode);

  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [viewYear, setViewYear] = useState<number>(today.jy);
  const [viewMonth, setViewMonth] = useState<number>(today.jm);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [kindFilter, setKindFilter] = useState<'all' | ItemKind>('all');
  const [selectedCategories, setSelectedCategories] = useState<Set<CategoryId>>(
    () => new Set(ALL_CATEGORIES),
  );
  const [occasionVisibility, setOccasionVisibility] = useState<OccasionVisibility>({
    national: true,
    religious: true,
    international: true,
  });

  // Modals, Focus Timer & Drawers
  const [modalOpen, setModalOpen] = useState(false);
  const [modalInitialDateKey, setModalInitialDateKey] = useState(todayKey);
  const [modalInitialStartTime, setModalInitialStartTime] = useState<string | undefined>(undefined);
  const [modalInitialEndTime, setModalInitialEndTime] = useState<string | undefined>(undefined);
  const [editingItem, setEditingItem] = useState<PlannerItem | null>(null);
  const [focusItemId, setFocusItemId] = useState<string | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('general');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [mobileDayDrawerOpen, setMobileDayDrawerOpen] = useState(false);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const smartInputRef = useRef<HTMLInputElement | null>(null);

  const showNotice = useCallback((msg: string) => {
    setCloudNotice(msg);
    window.setTimeout(() => {
      setCloudNotice((current) => (current === msg ? null : current));
    }, 3500);
  }, []);

  // Active item collection
  const items = user ? cloudItems : localItems;

  // PWA install & offline-capable reminder/notification engine (Web + Native Android)
  const pwa = usePWAInstall();
  const reminderEngine = useReminderEngine({
    items,
    occasionVisibility,
    onJumpToDate: (dateKey) => {
      const parsed = parseJalaliKey(dateKey);
      setSelectedDateKey(dateKey);
      setViewYear(parsed.jy);
      setViewMonth(parsed.jm);
      setViewMode('month');
    },
  });

  const openSettingsOnTab = useCallback((tab: SettingsTab) => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  }, []);

  // Persist local guest items
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(localItems));
    } catch {
      // ignore quota errors
    }
  }, [localItems]);

  // Firebase Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);
      if (!nextUser) {
        setCloudItems([]);
        setCloudReady(false);
        setDismissedMigration(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // Firestore realtime sync when user is authenticated
  useEffect(() => {
    if (!user) return;
    let active = true;
    let unsubscribeItems: (() => void) | null = null;

    setCloudReady(false);
    void (async () => {
      try {
        await ensureUserProfile(user);
        if (!active) return;
        unsubscribeItems = subscribeUserItems(
          user.uid,
          (remoteItems) => {
            if (!active) return;
            setCloudItems(remoteItems);
            setCloudReady(true);
          },
          () => {
            if (!active) return;
            setCloudReady(true);
            showNotice('خطا در همگام‌سازی ابری؛ اتصال را بررسی کنید.');
          },
        );
      } catch {
        if (!active) return;
        setCloudReady(true);
        showNotice('آماده‌سازی پروفایل ابری با خطا مواجه شد.');
      }
    })();

    return () => {
      active = false;
      if (unsubscribeItems) unsubscribeItems();
    };
  }, [user, showNotice]);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem(CENTERED_DAY_KEY, centeredDayMode ? 'true' : 'false');
    } catch {
      // ignore
    }
  }, [centeredDayMode]);

  // Auth handlers
  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showNotice('با موفقیت وارد حساب ابری شدید.');
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      showNotice('ورود با حساب گوگل انجام نشد. لطفاً دوباره تلاش کنید.');
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setFocusItemId(null);
      showNotice('از حساب ابری خارج شدید؛ حالت ذخیره‌سازی محلی فعال است.');
    } catch {
      showNotice('خروج از حساب کاربری با خطا مواجه شد.');
    }
  };

  const handleMigrateLocalToCloud = async () => {
    if (!user || localItems.length === 0 || migratingLocal) return;
    setMigratingLocal(true);
    try {
      for (const item of localItems) {
        const cleanItem: PlannerItem = {
          ...item,
          id: makeSafeId(item.kind),
          userId: user.uid,
        };
        await createCloudItem(user.uid, cleanItem);
      }
      setDismissedMigration(true);
      showNotice(`${toPersianDigits(localItems.length)} مورد به فضای ابری منتقل شد.`);
    } catch {
      showNotice('انتقال برخی موارد به فضای ابری با خطا مواجه شد.');
    } finally {
      setMigratingLocal(false);
    }
  };

  // Filtered items based on search query, kind filter, and color-coded categories
  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
      if (!selectedCategories.has(item.category)) return false;
      if (q) {
        const subText = (item.subtasks ?? []).map((s) => s.title).join(' ');
        const hay = `${item.title} ${item.notes ?? ''} ${subText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, kindFilter, selectedCategories, searchQuery]);

  // Selected day occurrences (recurrence-aware)
  const selectedDayOccurrences = useMemo(
    () => getOccurrencesForSingleDate(filteredItems, selectedDateKey),
    [filteredItems, selectedDateKey],
  );

  // Category counts across all items
  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryId, number> = {
      work: 0,
      personal: 0,
      education: 0,
      finance: 0,
      birthday: 0,
    };
    for (const item of items) {
      counts[item.category] = (counts[item.category] ?? 0) + 1;
    }
    return counts;
  }, [items]);

  // Pending tasks for sidebar quick queue
  const pendingTasks = useMemo(() => {
    const priOrder = { urgent: 0, important: 1, normal: 2 } as const;
    return items
      .filter((i) => i.kind === 'task' && !i.completed)
      .sort((a, b) => {
        const p = priOrder[a.priority] - priOrder[b.priority];
        if (p !== 0) return p;
        return a.dateKey.localeCompare(b.dateKey);
      });
  }, [items]);

  const activeFocusTask = useMemo(
    () => (focusItemId ? items.find((i) => i.id === focusItemId) ?? null : null),
    [items, focusItemId],
  );

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    kindFilter !== 'all' ||
    selectedCategories.size < ALL_CATEGORIES.size;

  // Navigation Handlers
  const handlePrev = useCallback(() => {
    if (viewMode === 'year') {
      setViewYear((y) => Math.max(1380, y - 1));
      return;
    }
    if (viewMode === 'week') {
      const prevDate = addDaysJalali(parseJalaliKey(selectedDateKey), -7);
      if (prevDate.jy >= 1380) {
        setSelectedDateKey(formatJalaliKey(prevDate));
        setViewYear(prevDate.jy);
        setViewMonth(prevDate.jm);
      }
      return;
    }
    if (viewMonth === 1) {
      setViewYear((y) => Math.max(1380, y - 1));
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  }, [viewMode, viewMonth, selectedDateKey]);

  const handleNext = useCallback(() => {
    if (viewMode === 'year') {
      setViewYear((y) => Math.min(1450, y + 1));
      return;
    }
    if (viewMode === 'week') {
      const nextDate = addDaysJalali(parseJalaliKey(selectedDateKey), 7);
      if (nextDate.jy <= 1450) {
        setSelectedDateKey(formatJalaliKey(nextDate));
        setViewYear(nextDate.jy);
        setViewMonth(nextDate.jm);
      }
      return;
    }
    if (viewMonth === 12) {
      setViewYear((y) => Math.min(1450, y + 1));
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }, [viewMode, viewMonth, selectedDateKey]);

  const handleJumpToday = useCallback(() => {
    setViewYear(today.jy);
    setViewMonth(today.jm);
    setSelectedDateKey(todayKey);
    if (viewMode === 'agenda') {
      setViewMode('month');
    }
  }, [today.jy, today.jm, todayKey, viewMode]);

  const handleSelectDate = (dateKey: string) => {
    const parsed = parseJalaliKey(dateKey);
    setSelectedDateKey(dateKey);
    setViewYear(parsed.jy);
    setViewMonth(parsed.jm);
    if (window.innerWidth < 1280) {
      setMobileDayDrawerOpen(true);
    }
  };

  const handleSelectMonthFromYear = (month: number) => {
    setViewMonth(month);
    setViewMode('month');
  };

  const handleSelectDayFromYear = (month: number, day: number) => {
    const key = formatJalaliKey({ jy: viewYear, jm: month, jd: day });
    setViewMonth(month);
    setSelectedDateKey(key);
    setViewMode('month');
    if (window.innerWidth < 1280) {
      setMobileDayDrawerOpen(true);
    }
  };

  // Persistence helper for creating/updating/deleting an item
  const persistNewItem = useCallback(
    (newItem: PlannerItem) => {
      if (user) {
        void createCloudItem(user.uid, newItem).catch(() => {
          showNotice('ذخیره مورد در فضای ابری با خطا مواجه شد.');
        });
      } else {
        setLocalItems((prev) => [...prev, newItem]);
      }
    },
    [user, showNotice],
  );

  const persistUpdatedItem = useCallback(
    (updatedItem: PlannerItem) => {
      if (user) {
        void updateCloudItem(user.uid, updatedItem).catch(() => {
          showNotice('به‌روزرسانی مورد در فضای ابری با خطا مواجه شد.');
        });
      } else {
        setLocalItems((prev) =>
          prev.map((it) => (it.id === updatedItem.id ? updatedItem : it)),
        );
      }
    },
    [user, showNotice],
  );

  const persistDeleteItem = useCallback(
    (id: string) => {
      if (focusItemId === id) {
        setFocusItemId(null);
      }
      if (user) {
        void deleteCloudItem(user.uid, id).catch(() => {
          showNotice('حذف مورد از فضای ابری با خطا مواجه شد.');
        });
      } else {
        setLocalItems((prev) => prev.filter((item) => item.id !== id));
      }
    },
    [user, focusItemId, showNotice],
  );

  // Modal Openers
  const handleOpenNewItem = useCallback(
    (dateKey?: string, startTime?: string, endTime?: string) => {
      setEditingItem(null);
      setModalInitialDateKey(dateKey ?? selectedDateKey);
      setModalInitialStartTime(startTime);
      setModalInitialEndTime(endTime);
      setModalOpen(true);
    },
    [selectedDateKey],
  );

  const handleEditItem = (item: PlannerItem) => {
    setEditingItem(item);
    setModalInitialDateKey(item.dateKey);
    setModalInitialStartTime(undefined);
    setModalInitialEndTime(undefined);
    setModalOpen(true);
  };

  // CRUD Handlers
  const handleSaveItem = (payload: ItemFormPayload) => {
    const nowIso = new Date().toISOString();
    if (payload.id) {
      const existing = items.find((i) => i.id === payload.id);
      if (!existing) return;
      const updated: PlannerItem = {
        ...existing,
        kind: payload.kind,
        title: payload.title,
        dateKey: payload.dateKey,
        startTime: payload.startTime,
        endTime: payload.endTime,
        completed: payload.completed,
        category: payload.category,
        priority: payload.priority,
        notes: payload.notes,
        recurrence: payload.recurrence,
        subtasks: payload.subtasks,
        reminderMinutesBefore: payload.reminderMinutesBefore,
        updatedAt: nowIso,
      };
      persistUpdatedItem(updated);
    } else {
      const newItem: PlannerItem = {
        id: makeSafeId(payload.kind),
        userId: user?.uid,
        kind: payload.kind,
        title: payload.title,
        dateKey: payload.dateKey,
        startTime: payload.startTime,
        endTime: payload.endTime,
        completed: payload.completed,
        category: payload.category,
        priority: payload.priority,
        notes: payload.notes,
        recurrence: payload.recurrence,
        subtasks: payload.subtasks,
        reminderMinutesBefore: payload.reminderMinutesBefore,
        focusedMinutes: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      persistNewItem(newItem);
    }

    const parsed = parseJalaliKey(payload.dateKey);
    setSelectedDateKey(payload.dateKey);
    setViewYear(parsed.jy);
    setViewMonth(parsed.jm);
  };

  const handleQuickAddTask = (dateKey: string, title: string) => {
    const nowIso = new Date().toISOString();
    const newItem: PlannerItem = {
      id: makeSafeId('task'),
      userId: user?.uid,
      kind: 'task',
      title: title.slice(0, 200),
      dateKey,
      completed: false,
      category: 'personal',
      priority: 'normal',
      focusedMinutes: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    persistNewItem(newItem);
  };

  const handleCreateFromSmartInput = (parsed: ParsedQuickInput) => {
    const nowIso = new Date().toISOString();
    const parsedDate = parseJalaliKey(parsed.dateKey);
    let recurrence: RecurrenceRule | undefined;
    if (parsed.recurrenceFrequency !== 'none') {
      recurrence =
        parsed.recurrenceFrequency === 'weekly' || parsed.recurrenceFrequency === 'biweekly'
          ? {
              frequency: parsed.recurrenceFrequency,
              daysOfWeek: [getPersianWeekday(parsedDate.jy, parsedDate.jm, parsedDate.jd)],
            }
          : { frequency: parsed.recurrenceFrequency };
    }

    const newItem: PlannerItem = {
      id: makeSafeId(parsed.kind),
      userId: user?.uid,
      kind: parsed.kind,
      title: parsed.title.slice(0, 200),
      dateKey: parsed.dateKey,
      startTime: parsed.startTime,
      endTime: parsed.endTime,
      completed: false,
      category: parsed.category,
      priority: parsed.priority,
      recurrence,
      reminderMinutesBefore: parsed.startTime
        ? reminderEngine.settings.defaultLeadMinutes
        : -1,
      focusedMinutes: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    persistNewItem(newItem);

    setSelectedDateKey(parsed.dateKey);
    setViewYear(parsedDate.jy);
    setViewMonth(parsedDate.jm);
    showNotice(`«${newItem.title}» در ${toPersianDigits(parsed.dateKey.replace(/-/g, '/'))} ثبت شد.`);
  };

  const handleToggleTaskComplete = (itemId: string, occurrenceDateKey: string) => {
    const target = items.find((i) => i.id === itemId);
    if (!target) return;

    const nowIso = new Date().toISOString();
    const isRecurring = Boolean(target.recurrence && target.recurrence.frequency !== 'none');

    if (isRecurring) {
      const currentKeys = target.completedOccurrenceKeys ?? [];
      const exists = currentKeys.includes(occurrenceDateKey);
      const nextKeys = exists
        ? currentKeys.filter((k) => k !== occurrenceDateKey)
        : [...currentKeys, occurrenceDateKey].slice(-200);

      persistUpdatedItem({
        ...target,
        completedOccurrenceKeys: nextKeys,
        updatedAt: nowIso,
      });
    } else {
      persistUpdatedItem({
        ...target,
        completed: !target.completed,
        updatedAt: nowIso,
      });
    }
  };

  const handleToggleSubtask = (itemId: string, subtaskId: string) => {
    const target = items.find((i) => i.id === itemId);
    if (!target || !target.subtasks) return;
    const nowIso = new Date().toISOString();
    const nextSubtasks = target.subtasks.map((s) =>
      s.id === subtaskId ? { ...s, done: !s.done } : s,
    );
    persistUpdatedItem({
      ...target,
      subtasks: nextSubtasks,
      updatedAt: nowIso,
    });
  };

  // Manual "Postpone to Tomorrow" (only on explicit user click, adds postponedFromDateKey tag)
  const handlePostponeToTomorrow = (itemId: string) => {
    const target = items.find((i) => i.id === itemId);
    if (!target) return;
    const isRecurring = Boolean(target.recurrence && target.recurrence.frequency !== 'none');
    if (isRecurring) return;

    const originDateKey = target.dateKey;
    const nextDay = addDaysJalali(parseJalaliKey(originDateKey), 1);
    const tomorrowKey = formatJalaliKey(nextDay);
    const nowIso = new Date().toISOString();

    persistUpdatedItem({
      ...target,
      dateKey: tomorrowKey,
      postponedFromDateKey: originDateKey,
      updatedAt: nowIso,
    });

    showNotice(`«${target.title}» به فردا (${toPersianDigits(nextDay.jd)} ${JALALI_MONTHS[nextDay.jm - 1]}) منتقل شد.`);
  };

  // Drag & Drop rescheduling on MonthView and WeekView
  const handleDropItemOnDate = (
    itemId: string,
    targetDateKey: string,
    targetHour?: number,
  ) => {
    const target = items.find((i) => i.id === itemId);
    if (!target) return;
    const isRecurring = Boolean(target.recurrence && target.recurrence.frequency !== 'none');
    if (isRecurring) return;

    let nextStartTime = target.startTime;
    let nextEndTime = target.endTime;

    if (typeof targetHour === 'number') {
      const oldStartMin = parseHHMM(target.startTime);
      const oldEndMin = parseHHMM(target.endTime);
      const durationMin =
        oldStartMin !== null && oldEndMin !== null && oldEndMin > oldStartMin
          ? oldEndMin - oldStartMin
          : 60;
      const newStartMin = targetHour * 60;
      nextStartTime = formatMinutesToHHMM(newStartMin);
      if (target.kind === 'event') {
        nextEndTime = formatMinutesToHHMM(Math.min(23 * 60 + 55, newStartMin + durationMin));
      }
    }

    if (
      target.dateKey === targetDateKey &&
      target.startTime === nextStartTime &&
      target.endTime === nextEndTime
    ) {
      return;
    }

    const nowIso = new Date().toISOString();
    persistUpdatedItem({
      ...target,
      dateKey: targetDateKey,
      startTime: nextStartTime,
      endTime: nextEndTime,
      updatedAt: nowIso,
    });

    const parsed = parseJalaliKey(targetDateKey);
    setSelectedDateKey(targetDateKey);
    setViewYear(parsed.jy);
    setViewMonth(parsed.jm);
  };

  const handleLogFocusMinutes = useCallback(
    (itemId: string, minutesToAdd: number) => {
      const target = items.find((i) => i.id === itemId);
      if (!target || minutesToAdd <= 0) return;
      const nowIso = new Date().toISOString();
      const nextMinutes = Math.min(100000, (target.focusedMinutes ?? 0) + minutesToAdd);
      persistUpdatedItem({
        ...target,
        focusedMinutes: nextMinutes,
        updatedAt: nowIso,
      });
    },
    [items, persistUpdatedItem],
  );

  // Global Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      const isEditingText =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        Boolean(target?.isContentEditable);

      if (e.key === 'Escape') {
        if (settingsOpen) setSettingsOpen(false);
        else if (shortcutsOpen) setShortcutsOpen(false);
        else if (modalOpen) setModalOpen(false);
        else if (mobileDayDrawerOpen) setMobileDayDrawerOpen(false);
        else if (mobileSidebarOpen) setMobileSidebarOpen(false);
        return;
      }

      if (isEditingText || modalOpen || settingsOpen) return;

      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }

      if (shortcutsOpen) return;

      const lower = e.key.toLowerCase();
      if (lower === 'n' || e.key === 'د') {
        e.preventDefault();
        handleOpenNewItem(selectedDateKey);
      } else if (lower === 't' || e.key === 'ف') {
        e.preventDefault();
        handleJumpToday();
      } else if (lower === 'q' || e.key === 'ض') {
        e.preventDefault();
        smartInputRef.current?.focus();
      } else if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === '1') {
        setViewMode('month');
      } else if (e.key === '2') {
        setViewMode('week');
      } else if (e.key === '3') {
        setViewMode('year');
      } else if (e.key === '4') {
        setViewMode('agenda');
      } else if (e.key === '5') {
        setViewMode('analytics');
      } else if (e.key === 'ArrowRight' && viewMode !== 'agenda') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'ArrowLeft' && viewMode !== 'agenda') {
        e.preventDefault();
        handleNext();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    modalOpen,
    shortcutsOpen,
    settingsOpen,
    mobileDayDrawerOpen,
    mobileSidebarOpen,
    viewMode,
    selectedDateKey,
    handleOpenNewItem,
    handleJumpToday,
    handlePrev,
    handleNext,
  ]);

  // Filter Toggles
  const handleToggleCategory = (cat: CategoryId) => {
    setSelectedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) {
        if (next.size === 1) {
          return new Set(ALL_CATEGORIES);
        }
        next.delete(cat);
      } else {
        next.add(cat);
      }
      return next;
    });
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setKindFilter('all');
    setSelectedCategories(new Set(ALL_CATEGORIES));
  };

  const handleToggleOccasionSource = (source: keyof OccasionVisibility) => {
    setOccasionVisibility((prev) => ({ ...prev, [source]: !prev[source] }));
  };

  // JSON Export / Import
  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(items, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gahshomar-backup-${todayKey}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setImportFeedback('فایل پشتیبان ذخیره شد.');
    window.setTimeout(() => setImportFeedback(null), 3500);
  };

  const handleImportJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed)) {
          throw new Error('Invalid format');
        }
        const valid = parsed.filter(
          (entry) =>
            entry &&
            typeof entry.id === 'string' &&
            typeof entry.title === 'string' &&
            typeof entry.dateKey === 'string' &&
            /^\d{4}-\d{2}-\d{2}$/.test(entry.dateKey),
        ) as PlannerItem[];

        if (user) {
          for (const entry of valid) {
            await createCloudItem(user.uid, {
              ...entry,
              id: makeSafeId(entry.kind === 'task' ? 'task' : 'event'),
              userId: user.uid,
            });
          }
          setImportFeedback(`${toPersianDigits(valid.length)} مورد به حساب ابری افزوده شد.`);
        } else {
          setLocalItems(valid);
          setImportFeedback(`${toPersianDigits(valid.length)} مورد با موفقیت بازیابی شد.`);
        }
      } catch {
        setImportFeedback('ساختار فایل JSON معتبر نبود.');
      }
      window.setTimeout(() => setImportFeedback(null), 4000);
    };
    reader.readAsText(file);
  };

  // Week span label for toolbar when viewMode === 'week'
  const weekRangeLabel = useMemo(() => {
    const anchor = parseJalaliKey(selectedDateKey);
    const wIdx = getPersianWeekday(anchor.jy, anchor.jm, anchor.jd);
    const sat = addDaysJalali(anchor, -wIdx);
    const fri = addDaysJalali(sat, 6);
    if (sat.jm === fri.jm && sat.jy === fri.jy) {
      return `${toPersianDigits(sat.jd)} تا ${toPersianDigits(fri.jd)} ${JALALI_MONTHS[sat.jm - 1]} ${toPersianDigits(sat.jy)}`;
    }
    return `${toPersianDigits(sat.jd)} ${JALALI_MONTHS[sat.jm - 1]} تا ${toPersianDigits(fri.jd)} ${JALALI_MONTHS[fri.jm - 1]} ${toPersianDigits(fri.jy)}`;
  }, [selectedDateKey]);

  const viewYearIsLeap = isLeapJalaaliYear(viewYear);
  const gregorianSpan = getMonthGregorianSpan(viewYear, viewMonth);

  const showMigrationBanner =
    Boolean(user) &&
    cloudReady &&
    cloudItems.length === 0 &&
    localItems.length > 0 &&
    !dismissedMigration;

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <TopBar
        viewMode={viewMode}
        onChangeView={setViewMode}
        onOpenNewItem={() => handleOpenNewItem(selectedDateKey)}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        user={user}
        authLoading={authLoading}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        pwa={pwa}
      />

      <OfflineIndicator />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Right Sidebar (RTL Start): Search, Today, Analytics + Countdowns, Categories, Occasions */}
        <Sidebar
          today={today}
          todayKey={todayKey}
          items={items}
          selectedDateKey={selectedDateKey}
          viewYear={viewYear}
          viewMonth={viewMonth}
          searchQuery={searchQuery}
          searchInputRef={searchInputRef}
          onSearchChange={setSearchQuery}
          kindFilter={kindFilter}
          onKindFilterChange={setKindFilter}
          selectedCategories={selectedCategories}
          onToggleCategory={handleToggleCategory}
          onResetFilters={handleResetFilters}
          hasActiveFilters={hasActiveFilters}
          occasionVisibility={occasionVisibility}
          onToggleOccasionSource={handleToggleOccasionSource}
          categoryCounts={categoryCounts}
          pendingTasks={pendingTasks}
          onToggleTaskComplete={handleToggleTaskComplete}
          onSelectDateKey={(key) => {
            handleSelectDate(key);
            if (viewMode === 'year') setViewMode('month');
          }}
          onJumpToday={handleJumpToday}
          onExportJson={handleExportJson}
          onImportJson={handleImportJson}
          onOpenShortcuts={() => setShortcutsOpen(true)}
          onOpenSettings={() => openSettingsOnTab('general')}
          onOpenAnalytics={() => setViewMode('analytics')}
          importFeedback={importFeedback}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />

        {/* Center Main Viewport */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {/* Calendar Workspace Toolbar */}
          {viewMode !== 'agenda' && (
            <div className="shrink-0 px-4 lg:px-6 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              {/* Navigation Controls & Active Date Heading */}
              <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                <div className="inline-flex items-center border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden bg-white dark:bg-slate-950">
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label={
                      viewMode === 'year'
                        ? 'سال قبل'
                        : viewMode === 'week'
                          ? 'هفته قبل'
                          : 'ماه قبل'
                    }
                    title={
                      viewMode === 'year'
                        ? 'سال قبل'
                        : viewMode === 'week'
                          ? 'هفته قبل'
                          : 'ماه قبل'
                    }
                    className="w-8 h-8 inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleJumpToday}
                    className="h-8 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border-x border-slate-200 dark:border-slate-700 transition-colors whitespace-nowrap"
                  >
                    امروز
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label={
                      viewMode === 'year'
                        ? 'سال بعد'
                        : viewMode === 'week'
                          ? 'هفته بعد'
                          : 'ماه بعد'
                    }
                    title={
                      viewMode === 'year'
                        ? 'سال بعد'
                        : viewMode === 'week'
                          ? 'هفته بعد'
                          : 'ماه بعد'
                    }
                    className="w-8 h-8 inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>

                {/* Direct Month & Year Pickers or Week Range */}
                {viewMode === 'week' ? (
                  <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums px-1">
                    {weekRangeLabel}
                  </h1>
                ) : (
                  <div className="flex items-center gap-1.5">
                    {(viewMode === 'month' || viewMode === 'analytics') && (
                      <select
                        aria-label="انتخاب ماه"
                        value={viewMonth}
                        onChange={(e) => setViewMonth(Number(e.target.value))}
                        className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
                      >
                        {JALALI_MONTHS.map((name, idx) => (
                          <option
                            key={name}
                            value={idx + 1}
                            className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm"
                          >
                            {name}
                          </option>
                        ))}
                      </select>
                    )}

                    <select
                      aria-label="انتخاب سال"
                      value={viewYear}
                      onChange={(e) => setViewYear(Number(e.target.value))}
                      className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md px-2 py-1 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
                    >
                      {YEAR_RANGE.map((y) => (
                        <option
                          key={y}
                          value={y}
                          className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm"
                        >
                          {toPersianDigits(y)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Clean Unboxed Subtitle */}
                <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  {viewMode === 'month' ? (
                    <span>{gregorianSpan}</span>
                  ) : viewMode === 'analytics' ? (
                    <span>گزارش دایره‌ای تکمیل تسک‌ها بر اساس دسته‌بندی</span>
                  ) : viewMode === 'week' ? (
                    <span>نمای هفتگی ساعتی (تایم‌بلاک)</span>
                  ) : (
                    <span className="tabular-nums">
                      {viewYearIsLeap ? 'سال کبیسه · ۳۶۶ روز' : 'سال عادی · ۳۶۵ روز'}
                    </span>
                  )}
                  {viewMode === 'month' && viewYearIsLeap && viewMonth === 12 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-blue-600 dark:text-blue-400 font-medium">
                        اسفند ۳۰ روزه (کبیسه)
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Right-side Toolbar Utility */}
              <div className="flex items-center gap-2">
                {cloudNotice && (
                  <span className="hidden sm:inline text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    {cloudNotice}
                  </span>
                )}

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
                  >
                    نمایش {toPersianDigits(filteredItems.length)} از {toPersianDigits(items.length)} مورد · پاک کردن فیلتر
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => openSettingsOnTab('notifications')}
                  title="تنظیمات اعلان‌ها و یادآورها"
                  aria-label="تنظیمات اعلان‌ها و یادآورها"
                  className="relative inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shrink-0"
                >
                  <Bell className="w-3.5 h-3.5" />
                  {reminderEngine.permission === 'default' && reminderEngine.settings.enabled && (
                    <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => openSettingsOnTab('general')}
                  title="تنظیمات نمایش تقویم"
                  aria-label="تنظیمات نمایش تقویم"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">تنظیمات</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMobileDayDrawerOpen(true)}
                  className="xl:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <PanelLeftOpen className="w-3.5 h-3.5" />
                  <span>جزئیات روز</span>
                </button>
              </div>
            </div>
          )}

          {/* Optional One-Click Local-to-Cloud Migration Strip for Newly Signed-In Users */}
          {showMigrationBanner && (
            <div className="shrink-0 px-4 lg:px-6 py-2 bg-blue-50/90 dark:bg-blue-950/40 border-b border-blue-200/80 dark:border-blue-900/60 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-blue-900 dark:text-blue-200">
                <CloudUpload className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <span>
                  حساب ابری شما خالی است. آیا مایلید{' '}
                  <strong>{toPersianDigits(localItems.length)}</strong> مورد محلی را به فضای ابری منتقل کنید؟
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={migratingLocal}
                  onClick={handleMigrateLocalToCloud}
                  className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-medium transition-colors"
                >
                  {migratingLocal ? 'در حال انتقال...' : 'انتقال به فضای ابری'}
                </button>
                <button
                  type="button"
                  onClick={() => setDismissedMigration(true)}
                  aria-label="بستن اعلان انتقال"
                  className="p-1 rounded-md text-blue-700/70 dark:text-blue-300/70 hover:bg-blue-100 dark:hover:bg-blue-900/40"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Smart Persian Natural-Language Quick Input Bar */}
          <SmartQuickBar
            today={today}
            selectedDateKey={selectedDateKey}
            inputRef={smartInputRef}
            onCreateFromParsed={handleCreateFromSmartInput}
          />

          {/* Active View Canvas */}
          {viewMode === 'month' && (
            <MonthView
              year={viewYear}
              month={viewMonth}
              todayKey={todayKey}
              selectedDateKey={selectedDateKey}
              items={filteredItems}
              occasionVisibility={occasionVisibility}
              centeredDayMode={centeredDayMode}
              onSelectDate={handleSelectDate}
              onQuickAddForDate={(dateKey) => handleOpenNewItem(dateKey)}
              onToggleTaskComplete={handleToggleTaskComplete}
              onEditItem={handleEditItem}
              onDropItemOnDate={(itemId, targetDateKey) =>
                handleDropItemOnDate(itemId, targetDateKey)
              }
            />
          )}

          {viewMode === 'week' && (
            <WeekView
              selectedDateKey={selectedDateKey}
              todayKey={todayKey}
              items={filteredItems}
              occasionVisibility={occasionVisibility}
              onSelectDate={handleSelectDate}
              onQuickAddAtSlot={(dateKey, start, end) => handleOpenNewItem(dateKey, start, end)}
              onEditItem={handleEditItem}
              onToggleTaskComplete={handleToggleTaskComplete}
              onDropItemOnDate={handleDropItemOnDate}
            />
          )}

          {viewMode === 'year' && (
            <YearView
              year={viewYear}
              todayKey={todayKey}
              selectedDateKey={selectedDateKey}
              items={filteredItems}
              occasionVisibility={occasionVisibility}
              onSelectMonth={handleSelectMonthFromYear}
              onSelectDayInYear={handleSelectDayFromYear}
            />
          )}

          {viewMode === 'agenda' && (
            <AgendaView
              items={filteredItems}
              todayKey={todayKey}
              onToggleTaskComplete={handleToggleTaskComplete}
              onEditItem={handleEditItem}
              onDeleteItem={persistDeleteItem}
              onJumpToDate={(dateKey) => {
                handleSelectDate(dateKey);
                setViewMode('month');
              }}
              onOpenNewItem={() => handleOpenNewItem(selectedDateKey)}
              onPostponeToTomorrow={handlePostponeToTomorrow}
              onStartFocus={(item) => setFocusItemId(item.id)}
            />
          )}

          {viewMode === 'analytics' && (
            <MonthlyAnalyticsView
              year={viewYear}
              month={viewMonth}
              items={items}
              onToggleTaskComplete={handleToggleTaskComplete}
              onEditItem={handleEditItem}
              onJumpToDate={(dateKey) => {
                handleSelectDate(dateKey);
                setViewMode('month');
              }}
              onOpenNewTaskForMonth={() =>
                handleOpenNewItem(
                  formatJalaliKey({
                    jy: viewYear,
                    jm: viewMonth,
                    jd: viewYear === today.jy && viewMonth === today.jm ? today.jd : 1,
                  }),
                )
              }
            />
          )}
        </main>

        {/* Left Panel (RTL End): Selected Day Details, Occasions, Events & Tasks */}
        <DayDetailPanel
          selectedDateKey={selectedDateKey}
          todayKey={todayKey}
          occurrences={selectedDayOccurrences}
          occasionVisibility={occasionVisibility}
          onQuickAddTask={handleQuickAddTask}
          onOpenAddModal={(dateKey) => handleOpenNewItem(dateKey)}
          onEditItem={handleEditItem}
          onDeleteItem={persistDeleteItem}
          onToggleTaskComplete={handleToggleTaskComplete}
          onToggleSubtask={handleToggleSubtask}
          onPostponeToTomorrow={handlePostponeToTomorrow}
          onStartFocus={(item) => setFocusItemId(item.id)}
          mobileOpen={mobileDayDrawerOpen}
          onCloseMobile={() => setMobileDayDrawerOpen(false)}
        />
      </div>

      {/* Mobile / Android Thumb-Zone Bottom Navigation */}
      <MobileBottomNav
        viewMode={viewMode}
        onChangeView={setViewMode}
        onOpenSettings={() => openSettingsOnTab('notifications')}
        hasNotificationAttention={
          reminderEngine.permission === 'default' && reminderEngine.settings.enabled
        }
      />

      {/* Active Reminder Toast Stack with Quick Snooze */}
      <ReminderToastStack
        alerts={reminderEngine.activeAlerts}
        onSnooze={reminderEngine.snoozeAlert}
        onDismiss={reminderEngine.dismissAlert}
        onJumpToDate={(dateKey) => {
          handleSelectDate(dateKey);
          if (viewMode === 'year' || viewMode === 'analytics') {
            setViewMode('month');
          }
        }}
      />

      {/* Floating Pomodoro Focus Timer */}
      <PomodoroWidget
        task={activeFocusTask}
        onLogMinutes={handleLogFocusMinutes}
        onClose={() => setFocusItemId(null)}
      />

      {/* Add / Edit Event or Task Modal */}
      <ItemModal
        open={modalOpen}
        initialDateKey={modalInitialDateKey}
        initialStartTime={modalInitialStartTime}
        initialEndTime={modalInitialEndTime}
        defaultLeadMinutes={reminderEngine.settings.defaultLeadMinutes}
        editingItem={editingItem}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveItem}
        onDelete={persistDeleteItem}
      />

      {/* Keyboard Shortcuts Guide */}
      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      {/* App Settings Modal */}
      <SettingsModal
        open={settingsOpen}
        initialTab={settingsTab}
        onClose={() => setSettingsOpen(false)}
        centeredDayMode={centeredDayMode}
        onToggleCenteredDayMode={() => setCenteredDayMode((v) => !v)}
        isDark={isDark}
        onSetDark={setIsDark}
        occasionVisibility={occasionVisibility}
        onToggleOccasionSource={handleToggleOccasionSource}
        pwa={pwa}
        reminderEngine={reminderEngine}
        isSignedIn={Boolean(user)}
      />
    </div>
  );
}
