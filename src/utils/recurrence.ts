import type { PlannerItem, ResolvedOccurrence } from '../types/planner';
import {
  addDaysJalali,
  compareJalaliKeys,
  diffDaysJalali,
  formatJalaliKey,
  getPersianWeekday,
  jalaaliMonthLength,
  parseJalaliKey,
} from './jalali';

/**
 * Checks whether an item (non-recurring or recurring) occurs on a given Jalali dateKey.
 */
export function doesItemOccurOnDate(item: PlannerItem, targetDateKey: string): boolean {
  const freq = item.recurrence?.frequency ?? 'none';
  if (freq === 'none') {
    return item.dateKey === targetDateKey;
  }

  // Never occurs before its start date
  if (compareJalaliKeys(targetDateKey, item.dateKey) < 0) {
    return false;
  }

  // Respect optional inclusive end date
  if (
    item.recurrence?.untilDateKey &&
    compareJalaliKeys(targetDateKey, item.recurrence.untilDateKey) > 0
  ) {
    return false;
  }

  if (freq === 'daily') {
    return true;
  }

  const origin = parseJalaliKey(item.dateKey);
  const target = parseJalaliKey(targetDateKey);

  if (freq === 'weekly' || freq === 'biweekly') {
    const originWeekday = getPersianWeekday(origin.jy, origin.jm, origin.jd);
    const targetWeekday = getPersianWeekday(target.jy, target.jm, target.jd);
    const allowedDays =
      item.recurrence?.daysOfWeek && item.recurrence.daysOfWeek.length > 0
        ? item.recurrence.daysOfWeek
        : [originWeekday];

    if (!allowedDays.includes(targetWeekday)) {
      return false;
    }

    if (freq === 'biweekly') {
      const originSaturday = addDaysJalali(origin, -originWeekday);
      const targetSaturday = addDaysJalali(target, -targetWeekday);
      const weekDiff = Math.round(diffDaysJalali(originSaturday, targetSaturday) / 7);
      return weekDiff >= 0 && weekDiff % 2 === 0;
    }

    return true;
  }

  if (freq === 'monthly') {
    // Clamp origin day (e.g. 31st) to target month length (30 or 29)
    const targetMonthLen = jalaaliMonthLength(target.jy, target.jm);
    const expectedDay = Math.min(origin.jd, targetMonthLen);
    return target.jd === expectedDay;
  }

  if (freq === 'yearly') {
    if (target.jm !== origin.jm) return false;
    const targetMonthLen = jalaaliMonthLength(target.jy, target.jm);
    const expectedDay = Math.min(origin.jd, targetMonthLen);
    return target.jd === expectedDay;
  }

  return false;
}

export function isItemCompletedOnDate(item: PlannerItem, dateKey: string): boolean {
  const isRecurring = Boolean(item.recurrence && item.recurrence.frequency !== 'none');
  if (!isRecurring) {
    return item.completed;
  }
  return Boolean(item.completedOccurrenceKeys?.includes(dateKey));
}

export function sortOccurrences(list: ResolvedOccurrence[]): ResolvedOccurrence[] {
  return list.sort((a, b) => {
    if (a.item.kind !== b.item.kind) return a.item.kind === 'event' ? -1 : 1;
    if (a.item.kind === 'event') {
      return (a.item.startTime ?? '99:99').localeCompare(b.item.startTime ?? '99:99');
    }
    return Number(a.isCompletedOnDate) - Number(b.isCompletedOnDate);
  });
}

/**
 * Expands a list of PlannerItems across a list of explicit Jalali dateKeys.
 */
export function expandItemsForDateKeys(
  items: PlannerItem[],
  dateKeys: string[],
): Map<string, ResolvedOccurrence[]> {
  const map = new Map<string, ResolvedOccurrence[]>();
  const keySet = new Set(dateKeys);

  for (const key of dateKeys) {
    map.set(key, []);
  }

  for (const item of items) {
    const isRecurring = Boolean(item.recurrence && item.recurrence.frequency !== 'none');

    if (!isRecurring) {
      if (keySet.has(item.dateKey)) {
        map.get(item.dateKey)!.push({
          item,
          occurrenceDateKey: item.dateKey,
          isRecurringInstance: false,
          isCompletedOnDate: item.completed,
        });
      }
      continue;
    }

    for (const key of dateKeys) {
      if (doesItemOccurOnDate(item, key)) {
        map.get(key)!.push({
          item,
          occurrenceDateKey: key,
          isRecurringInstance: true,
          isCompletedOnDate: isItemCompletedOnDate(item, key),
        });
      }
    }
  }

  for (const list of map.values()) {
    sortOccurrences(list);
  }

  return map;
}

export function getOccurrencesForSingleDate(
  items: PlannerItem[],
  dateKey: string,
): ResolvedOccurrence[] {
  const list: ResolvedOccurrence[] = [];
  for (const item of items) {
    if (!doesItemOccurOnDate(item, dateKey)) continue;
    const isRecurring = Boolean(item.recurrence && item.recurrence.frequency !== 'none');
    list.push({
      item,
      occurrenceDateKey: dateKey,
      isRecurringInstance: isRecurring,
      isCompletedOnDate: isItemCompletedOnDate(item, dateKey),
    });
  }
  return sortOccurrences(list);
}

export interface CountdownEntry {
  item: PlannerItem;
  occurrenceDateKey: string;
  daysRemaining: number;
}

/**
 * Finds the nearest upcoming important or urgent items within the next 90 days.
 */
export function getUpcomingCountdowns(
  items: PlannerItem[],
  todayKey: string,
  maxItems = 3,
): CountdownEntry[] {
  const todayJalali = parseJalaliKey(todayKey);
  const candidates = items.filter(
    (item) => item.priority === 'urgent' || item.priority === 'important',
  );
  if (candidates.length === 0) return [];

  const found: CountdownEntry[] = [];
  const seenItemIds = new Set<string>();

  for (let offset = 0; offset <= 90 && found.length < maxItems * 2; offset += 1) {
    const d = addDaysJalali(todayJalali, offset);
    const dateKey = formatJalaliKey(d);
    for (const item of candidates) {
      if (seenItemIds.has(item.id)) continue;
      if (!doesItemOccurOnDate(item, dateKey)) continue;
      if (isItemCompletedOnDate(item, dateKey)) continue;
      seenItemIds.add(item.id);
      found.push({
        item,
        occurrenceDateKey: dateKey,
        daysRemaining: offset,
      });
    }
  }

  return found
    .sort((a, b) => {
      if (a.daysRemaining !== b.daysRemaining) return a.daysRemaining - b.daysRemaining;
      const pA = a.item.priority === 'urgent' ? 0 : 1;
      const pB = b.item.priority === 'urgent' ? 0 : 1;
      return pA - pB;
    })
    .slice(0, maxItems);
}
