import type { GregorianDate, HijriDate, JalaliDate } from '../types/planner';

export const JALALI_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const;

export const PERSIAN_WEEKDAYS = [
  'شنبه',
  'یک‌شنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنج‌شنبه',
  'جمعه',
] as const;

export const PERSIAN_WEEKDAYS_SHORT = [
  'ش',
  'ی',
  'د',
  'س',
  'چ',
  'پ',
  'ج',
] as const;

export const GREGORIAN_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export const GREGORIAN_MONTHS_FA = [
  'ژانویه',
  'فوریه',
  'مارس',
  'آوریل',
  'مه',
  'ژوئن',
  'ژوئیه',
  'اوت',
  'سپتامبر',
  'اکتبر',
  'نوامبر',
  'دسامبر',
] as const;

export const GREGORIAN_MONTHS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const HIJRI_MONTHS_FA = [
  'محرم',
  'صفر',
  'ربیع‌الاول',
  'ربیع‌الثانی',
  'جمادی‌الاول',
  'جمادی‌الثانی',
  'رجب',
  'شعبان',
  'رمضان',
  'شوال',
  'ذی‌القعده',
  'ذی‌الحجه',
] as const;

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatJalaliKey(date: JalaliDate): string {
  return `${String(date.jy).padStart(4, '0')}-${pad2(date.jm)}-${pad2(date.jd)}`;
}

export function parseJalaliKey(key: string): JalaliDate {
  const [y, m, d] = key.split('-').map(Number);
  return { jy: y, jm: m, jd: d };
}

/* --------------------------------------------------------------------------
 * Exact Jalali (Solar Hijri) <-> Gregorian conversion (Kazimierz M. Borkowski /
 * jalaali-js astronomical breaks — exact leap years including 1403, 1408, etc.)
 * -------------------------------------------------------------------------- */

const JALALI_BREAKS = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097,
  2192, 2262, 2324, 2394, 2456, 3178,
];

function div(a: number, b: number): number {
  return ~~(a / b);
}

function mod(a: number, b: number): number {
  return a - ~~(a / b) * b;
}

function jalCal(jy: number): { leap: number; gy: number; march: number } {
  const bl = JALALI_BREAKS.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = JALALI_BREAKS[0];
  let jm = 0;
  let jump = 0;

  if (jy < jp || jy >= JALALI_BREAKS[bl - 1]) {
    throw new Error(`Invalid Jalali year ${jy}`);
  }

  for (let i = 1; i < bl; i += 1) {
    jm = JALALI_BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }

  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) {
    leapJ += 1;
  }

  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;

  if (jump - n < 6) {
    n = n - jump + div(jump + 4, 33) * 33;
  }

  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) {
    leap = 4;
  }

  return { leap, gy, march };
}

export function isLeapJalaaliYear(jy: number): boolean {
  return jalCal(jy).leap === 0;
}

export function jalaaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isLeapJalaaliYear(jy) ? 30 : 29;
}

function g2d(gy: number, gm: number, gd: number): number {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
    div(153 * mod(gm + 9, 12) + 2, 5) +
    gd -
    34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn: number): GregorianDate {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

function j2d(jy: number, jm: number, jd: number): number {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}

function d2j(jdn: number): JalaliDate {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;

  if (k >= 0) {
    if (k <= 185) {
      const jm = 1 + div(k, 31);
      const jd = mod(k, 31) + 1;
      return { jy, jm, jd };
    }
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }

  const jm = 7 + div(k, 30);
  const jd = mod(k, 30) + 1;
  return { jy, jm, jd };
}

export function toJalaali(gy: number, gm: number, gd: number): JalaliDate {
  return d2j(g2d(gy, gm, gd));
}

export function toGregorian(jy: number, jm: number, jd: number): GregorianDate {
  return d2g(j2d(jy, jm, jd));
}

export function getTodayJalali(): JalaliDate {
  const now = new Date();
  return toJalaali(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/**
 * Returns Persian weekday index: Saturday = 0, Sunday = 1, ..., Friday = 6
 */
export function getPersianWeekday(jy: number, jm: number, jd: number): number {
  const { gy, gm, gd } = toGregorian(jy, jm, jd);
  const utcDay = new Date(Date.UTC(gy, gm - 1, gd)).getUTCDay(); // 0=Sun..6=Sat
  return (utcDay + 1) % 7;
}

export function addDaysJalali(date: JalaliDate, deltaDays: number): JalaliDate {
  const jdn = j2d(date.jy, date.jm, date.jd);
  return d2j(jdn + deltaDays);
}

export function diffDaysJalali(from: JalaliDate, to: JalaliDate): number {
  return j2d(to.jy, to.jm, to.jd) - j2d(from.jy, from.jm, from.jd);
}

export function compareJalaliKeys(a: string, b: string): number {
  return a.localeCompare(b);
}

/* --------------------------------------------------------------------------
 * Hijri (Islamic Lunar) date conversion with memoization for religious events
 * -------------------------------------------------------------------------- */

const hijriCache = new Map<string, HijriDate>();

let hijriFormatter: Intl.DateTimeFormat | null = null;
try {
  hijriFormatter = new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    timeZone: 'UTC',
  });
} catch {
  hijriFormatter = null;
}

function gregorianToHijriTabular(gy: number, gm: number, gd: number): HijriDate {
  const jd = g2d(gy, gm, gd);
  let l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
    Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l =
    l -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const hm = Math.floor((24 * l) / 709);
  const hd = l - Math.floor((709 * hm) / 24);
  const hy = 30 * n + j - 30;
  return { hy, hm, hd };
}

export function toHijri(gy: number, gm: number, gd: number): HijriDate {
  const cacheKey = `${gy}-${gm}-${gd}`;
  const cached = hijriCache.get(cacheKey);
  if (cached) return cached;

  let result: HijriDate | null = null;

  if (hijriFormatter) {
    try {
      const parts = hijriFormatter.formatToParts(new Date(Date.UTC(gy, gm - 1, gd, 12)));
      const yearPart = parts.find((p) => p.type === 'year')?.value;
      const monthPart = parts.find((p) => p.type === 'month')?.value;
      const dayPart = parts.find((p) => p.type === 'day')?.value;
      const hy = Number(yearPart);
      const hm = Number(monthPart);
      const hd = Number(dayPart);
      if (hy >= 1300 && hy <= 1600 && hm >= 1 && hm <= 12 && hd >= 1 && hd <= 30) {
        result = { hy, hm, hd };
      }
    } catch {
      result = null;
    }
  }

  if (!result) {
    result = gregorianToHijriTabular(gy, gm, gd);
  }

  hijriCache.set(cacheKey, result);
  return result;
}

export function getMonthGregorianSpan(jy: number, jm: number): string {
  const firstG = toGregorian(jy, jm, 1);
  const lastG = toGregorian(jy, jm, jalaaliMonthLength(jy, jm));

  const m1 = GREGORIAN_MONTHS_FA[firstG.gm - 1];
  const m2 = GREGORIAN_MONTHS_FA[lastG.gm - 1];

  if (firstG.gy === lastG.gy) {
    if (firstG.gm === lastG.gm) {
      return `${m1} ${firstG.gy}`;
    }
    return `${m1} – ${m2} ${firstG.gy}`;
  }
  return `${m1} ${firstG.gy} – ${m2} ${lastG.gy}`;
}

export function formatJalaliLong(date: JalaliDate): string {
  const weekday = PERSIAN_WEEKDAYS[getPersianWeekday(date.jy, date.jm, date.jd)];
  return `${weekday} ${toPersianDigits(date.jd)} ${JALALI_MONTHS[date.jm - 1]} ${toPersianDigits(date.jy)}`;
}

export function formatJalaliShort(date: JalaliDate): string {
  return `${toPersianDigits(date.jd)} ${JALALI_MONTHS[date.jm - 1]} ${toPersianDigits(date.jy)}`;
}

export function formatGregorianLong(g: GregorianDate): string {
  return `${g.gd} ${GREGORIAN_MONTHS_EN[g.gm - 1]} ${g.gy}`;
}

export function formatHijriLong(h: HijriDate): string {
  return `${toPersianDigits(h.hd)} ${HIJRI_MONTHS_FA[h.hm - 1] ?? ''} ${toPersianDigits(h.hy)}`;
}

export interface CalendarCell {
  jalali: JalaliDate;
  gregorian: GregorianDate;
  hijri: HijriDate;
  dateKey: string;
  inCurrentMonth: boolean;
  isFriday: boolean;
  isToday: boolean;
}

/**
 * Generates the exact 35 or 42 day cells for a Persian month grid (Sat -> Fri).
 */
export function buildMonthGrid(jy: number, jm: number, todayKey: string): CalendarCell[] {
  const monthDays = jalaaliMonthLength(jy, jm);
  const firstWeekday = getPersianWeekday(jy, jm, 1); // 0=Sat .. 6=Fri
  const totalSlots = firstWeekday + monthDays <= 35 ? 35 : 42;

  const firstDayDate: JalaliDate = { jy, jm, jd: 1 };
  const cells: CalendarCell[] = [];

  for (let i = 0; i < totalSlots; i += 1) {
    const offset = i - firstWeekday;
    const jalali = addDaysJalali(firstDayDate, offset);
    const gregorian = toGregorian(jalali.jy, jalali.jm, jalali.jd);
    const hijri = toHijri(gregorian.gy, gregorian.gm, gregorian.gd);
    const dateKey = formatJalaliKey(jalali);
    const weekday = i % 7;

    cells.push({
      jalali,
      gregorian,
      hijri,
      dateKey,
      inCurrentMonth: jalali.jy === jy && jalali.jm === jm,
      isFriday: weekday === 6,
      isToday: dateKey === todayKey,
    });
  }

  return cells;
}
