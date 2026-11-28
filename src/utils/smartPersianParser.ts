import type {
  CategoryId,
  ItemKind,
  JalaliDate,
  PriorityLevel,
  RecurrenceFrequency,
} from '../types/planner';
import {
  JALALI_MONTHS,
  addDaysJalali,
  formatJalaliKey,
  getPersianWeekday,
  jalaaliMonthLength,
  pad2,
} from './jalali';

export interface ParsedQuickInput {
  title: string;
  kind: ItemKind;
  dateKey: string;
  startTime?: string;
  endTime?: string;
  category: CategoryId;
  priority: PriorityLevel;
  recurrenceFrequency: RecurrenceFrequency;
  matchedDateLabel: string;
}

const PERSIAN_TO_ASCII: Record<string, string> = {
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
};

function normalizePersianDigits(str: string): string {
  return str
    .replace(/[۰-۹٠-٩]/g, (ch) => PERSIAN_TO_ASCII[ch] ?? ch)
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\u200c/g, ' ');
}

function clampHour(h: number): number {
  return Math.max(0, Math.min(23, h));
}

function clampMinute(m: number): number {
  return Math.max(0, Math.min(59, m));
}

function formatTime(h: number, m = 0): string {
  return `${pad2(clampHour(h))}:${pad2(clampMinute(m))}`;
}

const WEEKDAY_PATTERNS: { regex: RegExp; idx: number; label: string }[] = [
  { regex: /(?:^|\s)یک\s*شنبه(?=\s|$)/, idx: 1, label: 'یک‌شنبه' },
  { regex: /(?:^|\s)دو\s*شنبه(?=\s|$)/, idx: 2, label: 'دوشنبه' },
  { regex: /(?:^|\s)سه\s*شنبه(?=\s|$)/, idx: 3, label: 'سه‌شنبه' },
  { regex: /(?:^|\s)چهار\s*شنبه(?=\s|$)/, idx: 4, label: 'چهارشنبه' },
  { regex: /(?:^|\s)پنج\s*شنبه(?=\s|$)/, idx: 5, label: 'پنج‌شنبه' },
  { regex: /(?:^|\s)جمعه(?=\s|$)/, idx: 6, label: 'جمعه' },
  { regex: /(?:^|\s)شنبه(?=\s|$)/, idx: 0, label: 'شنبه' },
];

const CATEGORY_HASHTAGS: { regex: RegExp; id: CategoryId }[] = [
  { regex: /#(?:کاری|کار)(?=\s|$)/, id: 'work' },
  { regex: /#(?:شخصی|خانه|ورزش)(?=\s|$)/, id: 'personal' },
  { regex: /#(?:آموزشی|آموزش|درس|دانشگاه)(?=\s|$)/, id: 'education' },
  { regex: /#(?:مالی|بانک|خرید|قبض)(?=\s|$)/, id: 'finance' },
  { regex: /#(?:تولد|مناسبت|جشن)(?=\s|$)/, id: 'birthday' },
];

const MONTH_INDEX_MAP = new Map<string, number>(
  JALALI_MONTHS.map((name, idx) => [normalizePersianDigits(name), idx + 1]),
);

/**
 * Deterministic instant natural-language Persian parser for quick event/task creation.
 * Example: "فردا ساعت ۱۷ تا ۱۸:۳۰ جلسه با علی فوری #کاری"
 */
export function parseSmartPersianInput(
  rawInput: string,
  today: JalaliDate,
  fallbackDateKey: string,
): ParsedQuickInput | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  let text = normalizePersianDigits(trimmed);

  // 1. Category from hashtags
  let category: CategoryId = 'personal';
  let hasExplicitCategory = false;
  for (const tag of CATEGORY_HASHTAGS) {
    if (tag.regex.test(text)) {
      category = tag.id;
      hasExplicitCategory = true;
      text = text.replace(tag.regex, ' ');
      break;
    }
  }

  // 2. Priority keywords
  let priority: PriorityLevel = 'normal';
  if (/(?:^|\s)(?:!فوری|فوری|خیلی\s+مهم|ضروری)(?=\s|$)/.test(text)) {
    priority = 'urgent';
    text = text.replace(/(?:^|\s)(?:!فوری|فوری|خیلی\s+مهم|ضروری)(?=\s|$)/g, ' ');
  } else if (/(?:^|\s)(?:!مهم|مهم)(?=\s|$)/.test(text)) {
    priority = 'important';
    text = text.replace(/(?:^|\s)(?:!مهم|مهم)(?=\s|$)/g, ' ');
  }

  // 3. Recurrence keywords
  let recurrenceFrequency: RecurrenceFrequency = 'none';
  if (
    /(?:^|\s)(?:(?:هر\s+)?یک\s*هفته\s*در\s*(?:میان|میون)|هفته\s*در\s*(?:میان|میون)|هر\s*دو\s*هفته|دو\s*هفته\s*یک\s*بار)(?=\s|$)/.test(
      text,
    )
  ) {
    recurrenceFrequency = 'biweekly';
    text = text.replace(
      /(?:^|\s)(?:(?:هر\s+)?یک\s*هفته\s*در\s*(?:میان|میون)|هفته\s*در\s*(?:میان|میون)|هر\s*دو\s*هفته|دو\s*هفته\s*یک\s*بار)(?=\s|$)/g,
      ' ',
    );
  } else if (/(?:^|\s)(?:هر\s+روز|روزانه)(?=\s|$)/.test(text)) {
    recurrenceFrequency = 'daily';
    text = text.replace(/(?:^|\s)(?:هر\s+روز|روزانه)(?=\s|$)/g, ' ');
  } else if (/(?:^|\s)(?:هر\s+هفته|هفتگی)(?=\s|$)/.test(text)) {
    recurrenceFrequency = 'weekly';
    text = text.replace(/(?:^|\s)(?:هر\s+هفته|هفتگی)(?=\s|$)/g, ' ');
  } else if (/(?:^|\s)(?:هر\s+ماه|ماهانه)(?=\s|$)/.test(text)) {
    recurrenceFrequency = 'monthly';
    text = text.replace(/(?:^|\s)(?:هر\s+ماه|ماهانه)(?=\s|$)/g, ' ');
  } else if (/(?:^|\s)(?:هر\s+سال|سالانه)(?=\s|$)/.test(text)) {
    recurrenceFrequency = 'yearly';
    text = text.replace(/(?:^|\s)(?:هر\s+سال|سالانه)(?=\s|$)/g, ' ');
  }

  // 4. Date parsing
  let dateKey = fallbackDateKey;
  let matchedDateLabel = 'تاریخ انتخابی';

  const daysLaterMatch = text.match(/(?:^|\s)(\d{1,2})\s*روز\s*(?:دیگه|دیگر|بعد)(?=\s|$)/);
  const explicitMonthMatch = text.match(
    /(?:^|\s)(\d{1,2})\s+(فروردین|اردیبهشت|خرداد|تیر|مرداد|شهریور|مهر|آبان|آذر|دی|بهمن|اسفند)(?=\s|$)/,
  );

  if (/(?:^|\s)پس\s*فردا(?=\s|$)/.test(text)) {
    dateKey = formatJalaliKey(addDaysJalali(today, 2));
    matchedDateLabel = 'پس‌فردا';
    text = text.replace(/(?:^|\s)پس\s*فردا(?=\s|$)/, ' ');
  } else if (/(?:^|\s)فردا(?=\s|$)/.test(text)) {
    dateKey = formatJalaliKey(addDaysJalali(today, 1));
    matchedDateLabel = 'فردا';
    text = text.replace(/(?:^|\s)فردا(?=\s|$)/, ' ');
  } else if (/(?:^|\s)امروز(?=\s|$)/.test(text)) {
    dateKey = formatJalaliKey(today);
    matchedDateLabel = 'امروز';
    text = text.replace(/(?:^|\s)امروز(?=\s|$)/, ' ');
  } else if (daysLaterMatch) {
    const delta = Number(daysLaterMatch[1]);
    dateKey = formatJalaliKey(addDaysJalali(today, delta));
    matchedDateLabel = `${delta} روز دیگر`;
    text = text.replace(daysLaterMatch[0], ' ');
  } else if (explicitMonthMatch) {
    const dayNum = Number(explicitMonthMatch[1]);
    const monthNum = MONTH_INDEX_MAP.get(explicitMonthMatch[2]) ?? today.jm;
    let targetYear = today.jy;
    if (monthNum < today.jm || (monthNum === today.jm && dayNum < today.jd)) {
      targetYear += 1;
    }
    const clampedDay = Math.max(1, Math.min(dayNum, jalaaliMonthLength(targetYear, monthNum)));
    dateKey = formatJalaliKey({ jy: targetYear, jm: monthNum, jd: clampedDay });
    matchedDateLabel = `${clampedDay} ${JALALI_MONTHS[monthNum - 1]}`;
    text = text.replace(explicitMonthMatch[0], ' ');
  } else {
    for (const wp of WEEKDAY_PATTERNS) {
      if (wp.regex.test(text)) {
        const todayW = getPersianWeekday(today.jy, today.jm, today.jd);
        let diff = (wp.idx - todayW + 7) % 7;
        if (diff === 0) diff = 7;
        dateKey = formatJalaliKey(addDaysJalali(today, diff));
        matchedDateLabel = wp.label;
        text = text.replace(wp.regex, ' ');
        break;
      }
    }
  }

  // 5. Time / Range parsing
  let startTime: string | undefined;
  let endTime: string | undefined;

  const isEveningHint = /(?:^|\s)(?:عصر|شب|بعدازظهر|بعد\s+از\s+ظهر)(?=\s|$)/.test(text);

  // Range: "ساعت 10 تا 11:30" or "14:30 تا 16"
  const rangeMatch = text.match(
    /(?:^|\s)(?:ساعت\s*)?(\d{1,2})(?::(\d{2}))?\s*(?:تا|-|الی)\s*(\d{1,2})(?::(\d{2}))?(?:\s*(?:صبح|عصر|شب))?(?=\s|$)/,
  );
  if (rangeMatch) {
    let sh = Number(rangeMatch[1]);
    const sm = rangeMatch[2] ? Number(rangeMatch[2]) : 0;
    let eh = Number(rangeMatch[3]);
    const em = rangeMatch[4] ? Number(rangeMatch[4]) : 0;
    if (isEveningHint && sh < 12) sh += 12;
    if (isEveningHint && eh < 12) eh += 12;
    startTime = formatTime(sh, sm);
    endTime = formatTime(eh, em);
    text = text.replace(rangeMatch[0], ' ');
  } else {
    // Single time: "ساعت ۱۷ و نیم" or "ساعت 17:30" or "ساعت 9 صبح"
    const singleHalfMatch = text.match(
      /(?:^|\s)ساعت\s*(\d{1,2})\s*و\s*نیم(?:\s*(صبح|عصر|شب))?(?=\s|$)/,
    );
    const singleMatch = text.match(
      /(?:^|\s)ساعت\s*(\d{1,2})(?::(\d{2}))?(?:\s*(صبح|عصر|شب))?(?=\s|$)/,
    );

    if (singleHalfMatch) {
      let sh = Number(singleHalfMatch[1]);
      const period = singleHalfMatch[2];
      if ((period === 'عصر' || period === 'شب' || isEveningHint) && sh < 12) sh += 12;
      startTime = formatTime(sh, 30);
      endTime = formatTime(Math.min(23, sh + 1), 30);
      text = text.replace(singleHalfMatch[0], ' ');
    } else if (singleMatch) {
      let sh = Number(singleMatch[1]);
      const sm = singleMatch[2] ? Number(singleMatch[2]) : 0;
      const period = singleMatch[3];
      if ((period === 'عصر' || period === 'شب' || isEveningHint) && sh < 12) sh += 12;
      startTime = formatTime(sh, sm);
      endTime = formatTime(Math.min(23, sh + 1), sm);
      text = text.replace(singleMatch[0], ' ');
    }
  }

  // Clean stray period words if time was matched
  if (startTime) {
    text = text.replace(/(?:^|\s)(?:صبح|عصر|شب|بعدازظهر)(?=\s|$)/g, ' ');
  }

  // 6. Infer kind & category heuristically if not explicit
  const isEventCue = /(?:جلسه|قرار|ملاقات|وبینار|کلاس|تولد|دکتر|دندانپزشک|پرواز|مهمانی)/.test(text);
  const isTaskCue = /(?:وظیفه|ارسال|خرید|پرداخت|نوشتن|مرور|تماس|تکمیل|تحویل)/.test(text);

  let kind: ItemKind = startTime || isEventCue ? 'event' : 'task';
  if (isTaskCue && !isEventCue && !endTime) {
    kind = 'task';
  }

  if (!hasExplicitCategory) {
    if (/(?:جلسه|پروژه|گزارش|کار|اسپرینت|ارائه|مشتری)/.test(text)) {
      category = 'work';
    } else if (/(?:قبض|پرداخت|بانک|اجاره|فاکتور|حقوق|بودجه|مالی)/.test(text)) {
      category = 'finance';
    } else if (/(?:کلاس|درس|وبینار|کتاب|آموزش|تمرین|آزمون|دانشگاه)/.test(text)) {
      category = 'education';
    } else if (/(?:تولد|جشن|سالگرد|هدیه)/.test(text)) {
      category = 'birthday';
    }
  }

  // Clean explicit kind prefix if user typed "وظیفه:"
  text = text.replace(/^(?:وظیفه|رویداد)\s*[:：]?\s*/, '');
  const cleanTitle = text.replace(/\s+/g, ' ').trim();

  return {
    title: cleanTitle || trimmed,
    kind,
    dateKey,
    startTime,
    endTime: kind === 'event' ? endTime : undefined,
    category,
    priority,
    recurrenceFrequency,
    matchedDateLabel,
  };
}
