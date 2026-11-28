import {
  CATEGORY_LIST,
  type CategoryId,
  type PlannerItem,
  type ResolvedOccurrence,
} from '../types/planner';
import {
  JALALI_MONTHS,
  formatJalaliKey,
  jalaaliMonthLength,
  toPersianDigits,
} from './jalali';
import { expandItemsForDateKeys } from './recurrence';

export interface CategoryMonthlyTaskStat {
  categoryId: CategoryId;
  label: string;
  color: string;
  total: number;
  completed: number;
  pending: number;
  /** Completion percentage within this specific category (completed / total * 100) */
  completionRate: number;
  /** Share of all completed tasks in the month (completed / totalCompleted * 100), largest-remainder balanced to sum to 100 */
  shareOfCompleted: number;
  occurrences: ResolvedOccurrence[];
}

export interface MonthlyCategoryTaskReport {
  year: number;
  month: number;
  monthLabel: string;
  totalTasks: number;
  totalCompleted: number;
  totalPending: number;
  overallCompletionRate: number;
  /** All 5 categories in canonical order */
  categories: CategoryMonthlyTaskStat[];
  /** Categories that have at least 1 completed task in the month, sorted descending */
  completedSlices: CategoryMonthlyTaskStat[];
  /** All task occurrences across the month sorted by date */
  allTaskOccurrences: ResolvedOccurrence[];
  /** Category with the highest completed count (or null if none completed) */
  topCategory: CategoryMonthlyTaskStat | null;
}

/**
 * Computes recurrence-aware monthly task completion statistics grouped by category
 * for a given Jalali year and month.
 */
export function getMonthlyCategoryTaskStats(
  items: PlannerItem[],
  year: number,
  month: number,
): MonthlyCategoryTaskReport {
  const daysInMonth = jalaaliMonthLength(year, month);
  const dateKeys = Array.from({ length: daysInMonth }, (_, idx) =>
    formatJalaliKey({ jy: year, jm: month, jd: idx + 1 }),
  );

  const occMap = expandItemsForDateKeys(items, dateKeys);

  const bucketByCategory = new Map<
    CategoryId,
    { total: number; completed: number; occurrences: ResolvedOccurrence[] }
  >();
  for (const cat of CATEGORY_LIST) {
    bucketByCategory.set(cat.id, { total: 0, completed: 0, occurrences: [] });
  }

  const allTaskOccurrences: ResolvedOccurrence[] = [];

  for (const key of dateKeys) {
    const dayOccs = occMap.get(key) ?? [];
    for (const occ of dayOccs) {
      if (occ.item.kind !== 'task') continue;
      allTaskOccurrences.push(occ);
      const bucket = bucketByCategory.get(occ.item.category);
      if (bucket) {
        bucket.total += 1;
        if (occ.isCompletedOnDate) {
          bucket.completed += 1;
        }
        bucket.occurrences.push(occ);
      }
    }
  }

  const totalTasks = allTaskOccurrences.length;
  const totalCompleted = allTaskOccurrences.filter((o) => o.isCompletedOnDate).length;
  const totalPending = totalTasks - totalCompleted;
  const overallCompletionRate =
    totalTasks > 0 ? Math.round((totalCompleted / totalTasks) * 100) : 0;

  // Largest-remainder rounding for shareOfCompleted so slices sum cleanly to 100%
  const rawShares = CATEGORY_LIST.map((cat) => {
    const b = bucketByCategory.get(cat.id)!;
    const exact = totalCompleted > 0 ? (b.completed / totalCompleted) * 100 : 0;
    return {
      categoryId: cat.id,
      floorVal: Math.floor(exact),
      remainder: exact - Math.floor(exact),
      completed: b.completed,
    };
  });

  const shareMap = new Map<CategoryId, number>();
  if (totalCompleted > 0) {
    let remaining = 100 - rawShares.reduce((acc, r) => acc + r.floorVal, 0);
    const sortedByRem = [...rawShares]
      .filter((r) => r.completed > 0)
      .sort((a, b) => b.remainder - a.remainder);

    for (const r of rawShares) {
      shareMap.set(r.categoryId, r.floorVal);
    }
    let idx = 0;
    while (remaining > 0 && sortedByRem.length > 0) {
      const target = sortedByRem[idx % sortedByRem.length];
      shareMap.set(target.categoryId, (shareMap.get(target.categoryId) ?? 0) + 1);
      remaining -= 1;
      idx += 1;
    }
  } else {
    for (const cat of CATEGORY_LIST) {
      shareMap.set(cat.id, 0);
    }
  }

  const categories: CategoryMonthlyTaskStat[] = CATEGORY_LIST.map((cat) => {
    const b = bucketByCategory.get(cat.id)!;
    const pending = b.total - b.completed;
    const completionRate = b.total > 0 ? Math.round((b.completed / b.total) * 100) : 0;
    return {
      categoryId: cat.id,
      label: cat.label,
      color: cat.chartColor,
      total: b.total,
      completed: b.completed,
      pending,
      completionRate,
      shareOfCompleted: shareMap.get(cat.id) ?? 0,
      occurrences: b.occurrences,
    };
  });

  const completedSlices = categories
    .filter((c) => c.completed > 0)
    .sort((a, b) => b.completed - a.completed);

  const topCategory = completedSlices.length > 0 ? completedSlices[0] : null;
  const monthLabel = `${JALALI_MONTHS[month - 1]} ${toPersianDigits(year)}`;

  return {
    year,
    month,
    monthLabel,
    totalTasks,
    totalCompleted,
    totalPending,
    overallCompletionRate,
    categories,
    completedSlices,
    allTaskOccurrences,
    topCategory,
  };
}
