import { useEffect, useState } from 'react';
import { CheckCircle2, Pause, Play, RotateCcw, Timer, X } from 'lucide-react';
import type { PlannerItem } from '../types/planner';
import { pad2, toPersianDigits } from '../utils/jalali';

interface PomodoroWidgetProps {
  task: PlannerItem | null;
  onLogMinutes: (itemId: string, minutesToAdd: number) => void;
  onClose: () => void;
}

const PRESETS = [
  { label: '۱۵ د', minutes: 15 },
  { label: '۲۵ د', minutes: 25 },
  { label: '۴۵ د', minutes: 45 },
  { label: '۵ استراحت', minutes: 5 },
] as const;

export function PomodoroWidget({ task, onLogMinutes, onClose }: PomodoroWidgetProps) {
  const [durationMinutes, setDurationMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [running, setRunning] = useState(true);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!task) return;
    setDurationMinutes(25);
    setSecondsLeft(25 * 60);
    setElapsedSeconds(0);
    setRunning(true);
    setSavedNotice(null);
  }, [task?.id]);

  useEffect(() => {
    if (!task || !running) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
      setElapsedSeconds((e) => e + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [task, running]);

  // Auto-save completed focus block when timer reaches 0
  useEffect(() => {
    if (task && secondsLeft === 0 && elapsedSeconds >= 60) {
      const mins = Math.max(1, Math.round(elapsedSeconds / 60));
      onLogMinutes(task.id, mins);
      setElapsedSeconds(0);
      setSavedNotice(`${toPersianDigits(mins)} دقیقه روی این وظیفه ثبت شد`);
    }
  }, [secondsLeft, elapsedSeconds, task, onLogMinutes]);

  if (!task) return null;

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const totalSecs = durationMinutes * 60;
  const progressPct = totalSecs > 0 ? Math.min(100, ((totalSecs - secondsLeft) / totalSecs) * 100) : 0;

  const handleSaveAndFinish = () => {
    const logged = Math.max(1, Math.round(elapsedSeconds / 60));
    if (elapsedSeconds >= 15) {
      onLogMinutes(task.id, logged);
    }
    onClose();
  };

  return (
    <div className="fixed bottom-4 left-4 z-40 w-[320px] max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-4">
      <div className="flex items-start justify-between gap-2 mb-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-blue-600 dark:text-blue-400">
            <Timer className="w-3.5 h-3.5" />
            <span>تایمر تمرکز (پومودورو)</span>
          </div>
          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate mt-0.5">
            {task.title}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="بستن تایمر تمرکز"
          className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Presets */}
      <div className="grid grid-cols-4 gap-1 mb-3">
        {PRESETS.map((p) => (
          <button
            key={p.minutes}
            type="button"
            onClick={() => {
              setDurationMinutes(p.minutes);
              setSecondsLeft(p.minutes * 60);
              setElapsedSeconds(0);
              setRunning(false);
              setSavedNotice(null);
            }}
            className={`py-1 rounded-lg text-[11px] font-medium transition-colors ${
              durationMinutes === p.minutes
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Digital Clock & Progress Bar */}
      <div className="text-center mb-3">
        <div
          dir="ltr"
          className="font-mono text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums"
        >
          {toPersianDigits(`${pad2(mins)}:${pad2(secs)}`)}
        </div>
        <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            style={{ width: `${progressPct}%` }}
            className="h-full bg-blue-600 dark:bg-blue-400 transition-all duration-300"
          />
        </div>
        {savedNotice && (
          <p className="mt-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
            {savedNotice}
          </p>
        )}
      </div>

      {/* Controls */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors"
          >
            {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{running ? 'توقف' : 'شروع'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setSecondsLeft(durationMinutes * 60);
              setElapsedSeconds(0);
            }}
            aria-label="بازنشانی تایمر"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleSaveAndFinish}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-950 transition-colors"
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>ثبت و پایان</span>
        </button>
      </div>
    </div>
  );
}
