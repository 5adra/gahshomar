import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="shrink-0 px-4 py-1.5 bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200/90 dark:border-amber-900/70 text-amber-900 dark:text-amber-200 text-xs flex items-center justify-center gap-2"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
      <span>
        حالت آفلاین فعال است — تغییرات شما ذخیره شده و به محض اتصال اینترنت همگام‌سازی می‌شوند.
      </span>
    </div>
  );
}
