import nationalRaw from '../data/events/national-events.json';
import internationalRaw from '../data/events/international-events.json';
import religiousRaw from '../data/events/religious-events.json';
import type {
  CalendarOccasion,
  GregorianDate,
  HijriDate,
  JalaliDate,
  OccasionSource,
  OccasionType,
} from '../types/planner';
import { GREGORIAN_MONTHS_EN, pad2, toGregorian, toHijri } from './jalali';

interface RawNationalEvent {
  id: string;
  title: string;
  type: OccasionType;
  day: number;
  is_holiday: boolean;
}

interface RawInternationalEvent {
  id: string;
  title: string;
  type: OccasionType;
  day: number;
  gregorian_date?: string;
  is_holiday: boolean;
}

interface RawReligiousEvent {
  id: string;
  title: string;
  type: OccasionType;
  hijri_day: number;
  is_holiday: boolean;
}

export interface OccasionVisibility {
  national: boolean;
  international: boolean;
  religious: boolean;
}

export const OCCASION_SOURCE_LABELS: Record<OccasionSource, string> = {
  national: 'مناسبت ملی',
  international: 'مناسبت جهانی',
  religious: 'مناسبت مذهبی',
};

export const OCCASION_TYPE_LABELS: Record<OccasionType, string> = {
  celebration: 'جشن و شادباش',
  commemoration: 'بزرگداشت',
  official: 'رویداد رسمی',
  international: 'بین‌المللی',
  mourning: 'سوگواری',
};

// Pre-index all datasets from 5adra/Iran-calendar-events for O(1) lookup across 366-day views.
const nationalIndex = new Map<string, CalendarOccasion[]>();
const internationalByGregorianIndex = new Map<string, CalendarOccasion[]>();
const religiousByHijriIndex = new Map<string, CalendarOccasion[]>();

function pushToIndex(map: Map<string, CalendarOccasion[]>, key: string, item: CalendarOccasion) {
  const existing = map.get(key);
  if (existing) {
    existing.push(item);
  } else {
    map.set(key, [item]);
  }
}

// 1. Index National Solar Events (Jalali MM-DD)
for (const [monthKey, list] of Object.entries(
  nationalRaw as Record<string, RawNationalEvent[]>,
)) {
  const m = pad2(Number(monthKey));
  for (const item of list) {
    const key = `${m}-${pad2(item.day)}`;
    pushToIndex(nationalIndex, key, {
      id: item.id,
      title: item.title,
      type: item.type,
      source: 'national',
      isHoliday: Boolean(item.is_holiday),
    });
  }
}

// 2. Index International Events by exact Gregorian date (MM-DD) so leap years never drift
const gregorianMonthNameToNum = new Map<string, number>(
  GREGORIAN_MONTHS_EN.map((name, idx) => [name.toLowerCase(), idx + 1]),
);

for (const list of Object.values(
  internationalRaw as Record<string, RawInternationalEvent[]>,
)) {
  for (const item of list) {
    if (!item.gregorian_date) continue;
    const parts = item.gregorian_date.trim().split(/\s+/);
    if (parts.length !== 2) continue;
    const gm = gregorianMonthNameToNum.get(parts[0].toLowerCase());
    const gd = Number(parts[1]);
    if (!gm || !Number.isFinite(gd)) continue;

    const key = `${pad2(gm)}-${pad2(gd)}`;
    pushToIndex(internationalByGregorianIndex, key, {
      id: item.id,
      title: item.title,
      type: item.type,
      source: 'international',
      isHoliday: Boolean(item.is_holiday),
      gregorianDate: item.gregorian_date,
    });
  }
}

// 3. Index Religious Events by Islamic Lunar (Hijri MM-DD)
for (const [monthKey, list] of Object.entries(
  religiousRaw as Record<string, RawReligiousEvent[]>,
)) {
  const m = pad2(Number(monthKey));
  for (const item of list) {
    const key = `${m}-${pad2(item.hijri_day)}`;
    pushToIndex(religiousByHijriIndex, key, {
      id: item.id,
      title: item.title,
      type: item.type,
      source: 'religious',
      isHoliday: Boolean(item.is_holiday),
      hijriDay: item.hijri_day,
    });
  }
}

export function getOccasionsForParts(
  jalali: JalaliDate,
  gregorian: GregorianDate,
  hijri: HijriDate,
  visibility: OccasionVisibility = { national: true, international: true, religious: true },
): CalendarOccasion[] {
  const results: CalendarOccasion[] = [];

  if (visibility.national) {
    const natKey = `${pad2(jalali.jm)}-${pad2(jalali.jd)}`;
    const nat = nationalIndex.get(natKey);
    if (nat) results.push(...nat);
  }

  if (visibility.religious) {
    const relKey = `${pad2(hijri.hm)}-${pad2(hijri.hd)}`;
    const rel = religiousByHijriIndex.get(relKey);
    if (rel) results.push(...rel);
  }

  if (visibility.international) {
    const intlKey = `${pad2(gregorian.gm)}-${pad2(gregorian.gd)}`;
    const intl = internationalByGregorianIndex.get(intlKey);
    if (intl) results.push(...intl);
  }

  // Sort official holidays first so they surface prominently in compact calendar cells
  return results.sort((a, b) => Number(b.isHoliday) - Number(a.isHoliday));
}

export function getOccasionsForJalaliDate(
  jalali: JalaliDate,
  visibility?: OccasionVisibility,
): CalendarOccasion[] {
  const gregorian = toGregorian(jalali.jy, jalali.jm, jalali.jd);
  const hijri = toHijri(gregorian.gy, gregorian.gm, gregorian.gd);
  return getOccasionsForParts(jalali, gregorian, hijri, visibility);
}

export function hasOfficialHoliday(occasions: CalendarOccasion[]): boolean {
  return occasions.some((occ) => occ.isHoliday);
}
