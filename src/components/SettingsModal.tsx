import { useEffect, useState } from 'react';
import {
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  Cloud,
  Download,
  Moon,
  Settings,
  ShieldAlert,
  Smartphone,
  Sun,
  Volume2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { toPersianDigits } from '../utils/jalali';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { UsePWAInstallResult } from '../hooks/usePWAInstall';
import type { UseReminderEngineResult } from '../hooks/useReminderEngine';
import { REMINDER_LEAD_PRESETS } from '../types/notifications';
import type { OccasionVisibility } from '../utils/eventsEngine';
import { PWAInstallButton } from './PWAInstallButton';

export type SettingsTab = 'general' | 'notifications' | 'app';

interface SettingsModalProps {
  open: boolean;
  initialTab?: SettingsTab;
  onClose: () => void;
  centeredDayMode: boolean;
  onToggleCenteredDayMode: () => void;
  isDark: boolean;
  onSetDark: (dark: boolean) => void;
  occasionVisibility: OccasionVisibility;
  onToggleOccasionSource: (source: keyof OccasionVisibility) => void;
  pwa: UsePWAInstallResult;
  reminderEngine: UseReminderEngineResult;
  isSignedIn: boolean;
}

export function SettingsModal({
  open,
  initialTab = 'general',
  onClose,
  centeredDayMode,
  onToggleCenteredDayMode,
  isDark,
  onSetDark,
  occasionVisibility,
  onToggleOccasionSource,
  pwa,
  reminderEngine,
  isSignedIn,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const isOnline = useOnlineStatus();

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const {
    settings,
    updateSettings,
    permission,
    requestPermission,
    sendTestNotification,
    isNativeAndroid,
    exactAlarmStatus,
    nativeScheduledCount,
    openExactAlarmSettings,
  } = reminderEngine;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2
            id="settings-modal-title"
            className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2"
          >
            <Settings className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>تنظیمات گاه‌شمار</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن تنظیمات"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-200/60 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setActiveTab('general')}
              className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-medium transition-colors ${
                activeTab === 'general'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>ظاهر و تقویم</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('notifications')}
              className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-medium transition-colors ${
                activeTab === 'notifications'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              <span>اعلان و یادآور</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('app')}
              className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-medium transition-colors ${
                activeTab === 'app'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Download className="w-3.5 h-3.5" />
              <span>نصب ویندوز/اندروید</span>
            </button>
          </div>
        </div>

        {/* Settings Body */}
        <div className="p-5 space-y-5 max-h-[70vh] overflow-y-auto custom-scrollbar">
          {activeTab === 'general' && (
            <>
              {/* Setting 1: Centered Day Number Hover-Expand Mode */}
              <section className="space-y-2.5">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      نمایش بزرگ و مرکزی عدد روز در تقویم ماهانه
                    </h3>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-slate-500 dark:text-slate-400">
                      وقتی اشاره‌گر موس روی روزها نیست، شماره روز بزرگ در وسط کارت و تاریخ میلادی زیر سمت چپ آن همراه با مناسبت نمایش داده می‌شود؛ با بردن موس روی هر روز، جزئیات کامل و رویدادها ظاهر می‌شوند.
                    </p>
                  </div>

                  <ToggleSwitch
                    checked={centeredDayMode}
                    label="فعال‌سازی نمایش مرکزی عدد روز"
                    onToggle={onToggleCenteredDayMode}
                  />
                </div>

                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <span>حالت فعلی:</span>
                  <span className="font-medium text-blue-600 dark:text-blue-400">
                    {centeredDayMode
                      ? 'مرکزی با باز شدن جزئیات روی هاور'
                      : 'کلاسیک (نمایش همیشگی جزئیات در گوشه‌ها)'}
                  </span>
                </div>
              </section>

              {/* Setting 2: Theme Appearance */}
              <section className="pt-4 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  ظاهر و تم رنگی
                </h3>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-slate-950">
                  <button
                    type="button"
                    onClick={() => onSetDark(false)}
                    className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-md text-xs font-medium transition-colors ${
                      !isDark
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    <span>حالت روشن</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetDark(true)}
                    className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-md text-xs font-medium transition-colors ${
                      isDark
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5" />
                    <span>حالت تاریک</span>
                  </button>
                </div>
              </section>

              {/* Setting 3: Official Occasion Layers */}
              <section className="pt-4 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  مناسبت‌های نمایش‌داده‌شده در تقویم
                </h3>
                <div className="space-y-1.5">
                  {(
                    [
                      { key: 'national', label: 'مناسبت‌ها و تعطیلات ملی ایران' },
                      { key: 'religious', label: 'مناسبت‌های مذهبی (قمری)' },
                      { key: 'international', label: 'مناسبت‌های جهانی (میلادی)' },
                    ] as const
                  ).map((layer) => {
                    const checked = occasionVisibility[layer.key];
                    return (
                      <button
                        key={layer.key}
                        type="button"
                        onClick={() => onToggleOccasionSource(layer.key)}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors text-right"
                      >
                        <span
                          className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                            checked
                              ? 'bg-blue-600 border-blue-600 text-white'
                              : 'border-slate-300 dark:border-slate-600 bg-transparent'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3 stroke-[2.5]" />}
                        </span>
                        <span>{layer.label}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {activeTab === 'notifications' && (
            <>
              {/* OS Permission Banner */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      {permission === 'granted' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      ) : permission === 'denied' ? (
                        <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      ) : (
                        <BellRing className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                      )}
                      <span>
                        {permission === 'granted'
                          ? 'اعلان سیستم‌عامل (ویندوز و اندروید) فعال است'
                          : permission === 'denied'
                            ? 'مجوز اعلان در مرورگر مسدود شده است'
                            : permission === 'unsupported'
                              ? 'این مرورگر از اعلان سیستمی پشتیبانی نمی‌کند'
                              : 'فعال‌سازی اعلان سیستم‌عامل'}
                      </span>
                    </h3>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-slate-500 dark:text-slate-400">
                      {permission === 'granted'
                        ? 'یادآورها هم به صورت اعلان ویندوز/اندروید و هم در کارت تعویق داخل برنامه نمایش داده می‌شوند.'
                        : permission === 'denied'
                          ? 'برای دریافت اعلان‌های ویندوز و اندروید، از تنظیمات قفل کنار آدرس مرورگر مجوز Notifications را Allow کنید.'
                          : 'با صدور مجوز، یادآور رویدادها، تولدها و خلاصه صبحگاهی به صورت اعلان سیستم‌عامل ارسال می‌شوند.'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {permission === 'default' && (
                    <button
                      type="button"
                      onClick={() => void requestPermission()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors"
                    >
                      <BellRing className="w-3.5 h-3.5" />
                      <span>صدور مجوز اعلان</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={sendTestNotification}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    <span>تست اعلان، صدا و تعویق</span>
                  </button>

                  {isNativeAndroid && exactAlarmStatus === 'denied' && (
                    <button
                      type="button"
                      onClick={() => void openExactAlarmSettings()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 text-xs font-medium transition-colors"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>فعال‌سازی زنگ دقیق اندروید</span>
                    </button>
                  )}
                </div>

                {isNativeAndroid && permission === 'granted' && (
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium pt-0.5 tabular-nums">
                    زمان‌بند بومی آفلاین اندروید فعال است ({toPersianDigits(nativeScheduledCount)} یادآور در AlarmManager گوشی ثبت شده و حتی در حالت بسته اجرا می‌شود).
                  </p>
                )}
              </section>

              {/* Master Switch + Gentle Sound */}
              <section className="space-y-3.5">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      فعال‌سازی یادآورهای هوشمند
                    </h3>
                    <p className="mt-0.5 text-[11.5px] text-slate-500 dark:text-slate-400">
                      بررسی خودکار رویدادها، تسک‌های زمان‌دار و موارد تکراری
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={settings.enabled}
                    label="فعال‌سازی یادآورهای هوشمند"
                    onToggle={() => updateSettings({ enabled: !settings.enabled })}
                  />
                </div>

                <div className="flex items-start justify-between gap-4 pt-3 border-t border-slate-200/70 dark:border-slate-800">
                  <div className="min-w-0">
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      صدای ملایم هنگام یادآوری
                    </h3>
                    <p className="mt-0.5 text-[11.5px] text-slate-500 dark:text-slate-400">
                      پخش زنگ کوتاه و ملایم (کاملاً آفلاین و بدون نیاز به اینترنت)
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={settings.soundEnabled}
                    label="صدای ملایم یادآوری"
                    onToggle={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
                  />
                </div>

                {/* Default Lead Time */}
                <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-200/70 dark:border-slate-800">
                  <div className="min-w-0">
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      زمان پیش‌فرض قبل از شروع
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      قابل تغییر جداگانه در فرم هر رویداد و تسک
                    </p>
                  </div>
                  <select
                    aria-label="زمان پیش‌فرض یادآوری"
                    value={String(settings.defaultLeadMinutes)}
                    onChange={(e) =>
                      updateSettings({ defaultLeadMinutes: Number(e.target.value) })
                    }
                    className="text-xs font-medium px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-blue-600"
                  >
                    {REMINDER_LEAD_PRESETS.map((preset) => (
                      <option key={preset.value} value={String(preset.value)}>
                        {preset.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Daily Morning Digest */}
                <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        خلاصه روزانه صبحگاهی
                      </h3>
                      <p className="mt-0.5 text-[11.5px] text-slate-500 dark:text-slate-400">
                        گزارش کوتاه رویدادها، کارهای امروز و مناسبت رسمی روز
                      </p>
                    </div>
                    <ToggleSwitch
                      checked={settings.morningDigestEnabled}
                      label="خلاصه روزانه صبحگاهی"
                      onToggle={() =>
                        updateSettings({ morningDigestEnabled: !settings.morningDigestEnabled })
                      }
                    />
                  </div>

                  {settings.morningDigestEnabled && (
                    <div className="flex items-center justify-between gap-3 pr-1">
                      <label
                        htmlFor="morning-digest-time"
                        className="text-xs text-slate-600 dark:text-slate-400"
                      >
                        ساعت ارسال خلاصه صبحگاهی
                      </label>
                      <input
                        id="morning-digest-time"
                        type="time"
                        dir="ltr"
                        value={settings.morningDigestTime}
                        onChange={(e) =>
                          updateSettings({ morningDigestTime: e.target.value || '08:30' })
                        }
                        className="px-2.5 py-1 text-xs font-mono tabular-nums rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                      />
                    </div>
                  )}
                </div>

                {/* Birthdays & Registered Occasions */}
                <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        یادآوری تولدها و مناسبت‌های مهم
                      </h3>
                      <p className="mt-0.5 text-[11.5px] text-slate-500 dark:text-slate-400">
                        اطلاع‌رسانی صبحگاهی برای موارد دسته «تولد و مناسبت» و کارهای فوری
                      </p>
                    </div>
                    <ToggleSwitch
                      checked={settings.birthdayRemindersEnabled}
                      label="یادآوری تولدها و مناسبت‌های مهم"
                      onToggle={() =>
                        updateSettings({
                          birthdayRemindersEnabled: !settings.birthdayRemindersEnabled,
                        })
                      }
                    />
                  </div>

                  {settings.birthdayRemindersEnabled && (
                    <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer pr-1">
                      <input
                        type="checkbox"
                        checked={settings.birthdayDayBeforeEnabled}
                        onChange={(e) =>
                          updateSettings({ birthdayDayBeforeEnabled: e.target.checked })
                        }
                        className="w-4 h-4 rounded accent-blue-600"
                      />
                      <span>ارسال یادآور پیش‌ازموعد یک روز قبل از تولدها</span>
                    </label>
                  )}
                </div>
              </section>
            </>
          )}

          {activeTab === 'app' && (
            <div className="space-y-4">
              <PWAInstallButton pwa={pwa} variant="card" />

              {/* Native Android APK Section */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-3.5 space-y-2">
                <div className="flex items-start gap-2.5">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-emerald-600/10 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 shrink-0">
                    <Smartphone className="w-4.5 h-4.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      نسخه بومی اندروید (APK · اعلان آفلاین در حالت بسته)
                    </div>
                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-500 dark:text-slate-400">
                      {isNativeAndroid
                        ? 'شما در حال استفاده از اپلیکیشن بومی اندروید هستید؛ یادآورها تا ۳۰ روز آینده مستقیماً در AlarmManager گوشی زمان‌بندی می‌شوند.'
                        : 'ساختار بومی Capacitor Android با زمان‌بند آفلاین AlarmManager و دکمه تعویق در نوتیفیکیشن اندروید در پروژه آماده است (از طریق GitHub Actions یا دستور npm run android:sync خروجی APK بگیرید).'}
                    </p>
                  </div>
                </div>
              </div>

              <section className="pt-1 space-y-2.5">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  وضعیت آفلاین و همگام‌سازی ابری
                </h3>

                <div className="divide-y divide-slate-200/80 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/40">
                  <div className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                    <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                      {isOnline ? (
                        <Wifi className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <WifiOff className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      )}
                      <span>وضعیت اتصال شبکه</span>
                    </span>
                    <span
                      className={`font-medium ${
                        isOnline
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {isOnline ? 'آنلاین' : 'آفلاین (ذخیره محلی فعال)'}
                    </span>
                  </div>

                  <div className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                    <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                      <Cloud className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      <span>همگام‌سازی بین ویندوز و اندروید</span>
                    </span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {isSignedIn ? 'فعال (حساب ابری متصل)' : 'محلی (برای همگام‌سازی وارد شوید)'}
                    </span>
                  </div>
                </div>

                <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  با ورود به حساب گوگل روی ویندوز و گوشی اندروید، تمام رویدادها، تسک‌ها و تنظیمات یادآور هر مورد حتی هنگام قطعی موقت اینترنت در حافظه دستگاه ذخیره شده و پس از اتصال خودکار همگام می‌شوند.
                </p>
              </section>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium hover:opacity-90 transition-opacity"
          >
            بستن
          </button>
        </div>
      </div>
    </div>
  );
}

interface ToggleSwitchProps {
  checked: boolean;
  label: string;
  onToggle: () => void;
}

function ToggleSwitch({ checked, label, onToggle }: ToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={`mt-0.5 relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 ${
        checked ? 'bg-blue-600' : 'bg-slate-200 dark:bg-slate-700'
      }`}
    >
      <span
        className={`inline-block h-4.5 w-4.5 rounded-full bg-white shadow-xs transition-transform ${
          checked ? '-translate-x-5.5' : '-translate-x-1'
        }`}
      />
    </button>
  );
}
