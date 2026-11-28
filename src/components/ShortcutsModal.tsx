import { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: 'N', desc: 'باز کردن پنجره ثبت رویداد یا وظیفه جدید' },
  { keys: 'T', desc: 'پرش سریع به تاریخ امروز' },
  { keys: 'Q', desc: 'رفتن به نوار ثبت هوشمند متن فارسی' },
  { keys: '/', desc: 'رفتن به کادر جستجو در سایدبار' },
  { keys: '1 – 5', desc: 'جابه‌جایی بین نماهای ماهانه، هفتگی، سالانه، لیست و گزارش ماه' },
  { keys: '→ / ←', desc: 'حرکت به ماه، هفته یا سال قبل و بعد' },
  { keys: '?', desc: 'نمایش یا بستن راهنمای میانبرها' },
  { keys: 'Esc', desc: 'بستن پنجره‌های باز' },
];

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2
            id="shortcuts-modal-title"
            className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2"
          >
            <Keyboard className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>میانبرهای صفحه‌کلید</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ul className="p-4 divide-y divide-slate-100 dark:divide-slate-800/80">
          {SHORTCUTS.map((s) => (
            <li key={s.keys} className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-xs text-slate-700 dark:text-slate-300">{s.desc}</span>
              <kbd
                dir="ltr"
                className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 shrink-0"
              >
                {s.keys}
              </kbd>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
