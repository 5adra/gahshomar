import { useState } from 'react';
import { CheckCircle2, Download, MonitorSmartphone, Share, Smartphone, X } from 'lucide-react';
import type { UsePWAInstallResult } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  pwa: UsePWAInstallResult;
  variant?: 'compact' | 'card';
}

export function PWAInstallButton({ pwa, variant = 'compact' }: PWAInstallButtonProps) {
  const [guideOpen, setGuideOpen] = useState(false);
  const [installing, setInstalling] = useState(false);

  const handleClick = async () => {
    if (pwa.canInstall) {
      setInstalling(true);
      try {
        await pwa.install();
      } finally {
        setInstalling(false);
      }
      return;
    }
    setGuideOpen(true);
  };

  if (variant === 'compact') {
    if (pwa.isInstalled) return null;
    return (
      <>
        <button
          type="button"
          onClick={handleClick}
          disabled={installing}
          title="نصب نسخه ویندوز و اندروید گاه‌شمار"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800/80 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100/80 dark:hover:bg-blue-900/50 text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden md:inline">نصب برنامه</span>
        </button>

        {guideOpen && (
          <InstallGuideModal
            isIOS={pwa.isIOS}
            platform={pwa.platform}
            onClose={() => setGuideOpen(false)}
          />
        )}
      </>
    );
  }

  return (
    <>
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-3.5 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-blue-600/10 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 shrink-0">
              <MonitorSmartphone className="w-4.5 h-4.5" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                اپلیکیشن مستقل ویندوز و اندروید (PWA)
              </div>
              <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-500 dark:text-slate-400">
                نصب مستقیم روی دسکتاپ ویندوز یا صفحه اصلی اندروید با اجرای تمام‌صفحه، کارکرد آفلاین و همگام‌سازی ابری.
              </p>
            </div>
          </div>
        </div>

        {pwa.isInstalled ? (
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400 pt-1">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>گاه‌شمار به صورت برنامه مستقل روی این دستگاه نصب و فعال است.</span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={handleClick}
              disabled={installing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {installing
                  ? 'در حال آماده‌سازی...'
                  : pwa.canInstall
                    ? 'نصب مستقیم روی این دستگاه'
                    : 'راهنمای نصب روی ویندوز و موبایل'}
              </span>
            </button>
          </div>
        )}
      </div>

      {guideOpen && (
        <InstallGuideModal
          isIOS={pwa.isIOS}
          platform={pwa.platform}
          onClose={() => setGuideOpen(false)}
        />
      )}
    </>
  );
}

interface InstallGuideModalProps {
  isIOS: boolean;
  platform: 'android' | 'windows' | 'ios' | 'desktop';
  onClose: () => void;
}

function InstallGuideModal({ isIOS, platform, onClose }: InstallGuideModalProps) {
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-guide-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/55 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3
            id="pwa-guide-title"
            className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2"
          >
            <Smartphone className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>نصب گاه‌شمار روی دستگاه شما</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن راهنمای نصب"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {isIOS ? (
            <div className="space-y-2.5">
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                نصب روی آیفون و آیپد (Safari):
              </p>
              <ol className="list-decimal list-inside space-y-2">
                <li>
                  دکمه اشتراک‌گذاری{' '}
                  <Share className="inline w-3.5 h-3.5 text-blue-600 mx-0.5" /> را در نوار پایین مرورگر لمس کنید.
                </li>
                <li>
                  گزینه <strong className="text-slate-900 dark:text-slate-100">Add to Home Screen</strong> را انتخاب کنید.
                </li>
                <li>دکمه <strong className="text-slate-900 dark:text-slate-100">Add</strong> را بزنید تا آیکون گاه‌شمار به صفحه اصلی اضافه شود.</li>
              </ol>
            </div>
          ) : (
            <div className="space-y-3.5">
              <div className={platform === 'windows' ? 'font-medium text-slate-900 dark:text-slate-100' : ''}>
                <p className="font-semibold text-slate-900 dark:text-slate-100 mb-1">
                  ویندوز (Chrome یا Microsoft Edge):
                </p>
                <p>
                  برنامه را در یک تب مستقل مرورگر باز کنید، سپس روی آیکون <strong>نصب (Install)</strong> در سمت راست نوار آدرس یا از منوی مرورگر گزینه <strong>Install گاه‌شمار</strong> را بزنید تا در منوی Start و نوار وظیفه ویندوز نصب شود.
                </p>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                <p className="font-semibold text-slate-900 dark:text-slate-100 mb-1">
                  اندروید (Google Chrome):
                </p>
                <p>
                  لینک برنامه را در کروم باز کنید، منوی سه‌نقطه بالا را لمس کنید و گزینه <strong>نصب برنامه (Install app / Add to Home screen)</strong> را انتخاب نمایید.
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium"
          >
            متوجه شدم
          </button>
        </div>
      </div>
    </div>
  );
}
