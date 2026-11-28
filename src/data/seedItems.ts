import type { JalaliDate, PlannerItem } from '../types/planner';
import { addDaysJalali, formatJalaliKey } from '../utils/jalali';

/**
 * Creates realistic, well-structured Persian seed events and tasks anchored
 * dynamically around today's Jalali date on first visit.
 */
export function createSeedItems(today: JalaliDate): PlannerItem[] {
  const nowIso = new Date().toISOString();
  const d0 = formatJalaliKey(today);
  const dPlus1 = formatJalaliKey(addDaysJalali(today, 1));
  const dPlus2 = formatJalaliKey(addDaysJalali(today, 2));
  const dPlus4 = formatJalaliKey(addDaysJalali(today, 4));
  const dMinus1 = formatJalaliKey(addDaysJalali(today, -1));
  const dPlus7 = formatJalaliKey(addDaysJalali(today, 7));

  return [
    {
      id: 'seed-1',
      kind: 'event',
      title: 'جلسه هم‌اندیشی و مرور نقشه راه محصول',
      dateKey: d0,
      startTime: '10:00',
      endTime: '11:30',
      completed: false,
      category: 'work',
      priority: 'important',
      notes: 'بررسی اولویت‌های اسپرینت جدید و هماهنگی با تیم طراحی و فنی.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'seed-2',
      kind: 'task',
      title: 'ارسال گزارش مالی ماهانه به حسابداری',
      dateKey: d0,
      completed: false,
      category: 'finance',
      priority: 'urgent',
      notes: 'ضمایم فاکتورهای خرید و هزینه‌های زیرساخت سرور فراموش نشود.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'seed-3',
      kind: 'task',
      title: 'مرور فصل چهارم کتاب طراحی سیستم‌ها',
      dateKey: d0,
      completed: true,
      category: 'education',
      priority: 'normal',
      notes: 'خلاصه‌برداری بخش کشینگ و صف‌های پیام.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'seed-4',
      kind: 'event',
      title: 'تمرین ورزشی و پیاده‌روی عصرگاهی',
      dateKey: dPlus1,
      startTime: '18:00',
      endTime: '19:15',
      completed: false,
      category: 'personal',
      priority: 'normal',
      notes: 'مسیر پارک ملت — کفش ورزشی آماده شود.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'seed-5',
      kind: 'event',
      title: 'وبینار معماری رابط کاربری و تایپوگرافی فارسی',
      dateKey: dPlus2,
      startTime: '16:30',
      endTime: '18:00',
      completed: false,
      category: 'education',
      priority: 'important',
      notes: 'لینک ورود ۱۰ دقیقه قبل از شروع فعال می‌شود.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'seed-6',
      kind: 'task',
      title: 'تسویه قبوض و بررسی بودجه هفتگی',
      dateKey: dMinus1,
      completed: true,
      category: 'finance',
      priority: 'normal',
      notes: 'پرداخت اینترنت، برق و شارژ ساختمان.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'seed-7',
      kind: 'event',
      title: 'جشن تولد سارا',
      dateKey: dPlus4,
      startTime: '20:00',
      endTime: '22:30',
      completed: false,
      category: 'birthday',
      priority: 'important',
      notes: 'تهیه هدیه و هماهنگی کیک از یک روز قبل.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'seed-8',
      kind: 'task',
      title: 'آماده‌سازی اسلایدهای ارائه فصلی',
      dateKey: dPlus7,
      completed: false,
      category: 'work',
      priority: 'important',
      notes: 'نمودار رشد کاربران و شاخص‌های کلیدی عملکرد اضافه شود.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}
