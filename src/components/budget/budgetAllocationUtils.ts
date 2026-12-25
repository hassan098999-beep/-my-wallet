import { format, parseISO, subMonths } from 'date-fns';
import { Category, Expense } from '../../types';
import { getBudgetRange, safeParseISO } from '../../utils';

export type CategoryBucketType = 'need' | 'want' | 'saving';

export function getPrecisionForCurrency(currencyCode: string): number {
  return currencyCode === 'TND' || currencyCode === 'د.ت' ? 3 : 2;
}

export function roundAllocation(value: number, currencyCode: string): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  const precision = getPrecisionForCurrency(currencyCode);
  const factor = Math.pow(10, precision);
  return Math.round(value * factor) / factor;
}

export function getBucketType(category: Category): CategoryBucketType {
  if (category.type === 'saving') return 'saving';
  if (category.type === 'want') return 'want';
  return 'need';
}

export function getSmartStep(totalBudget: number): number {
  if (totalBudget >= 5000) return 100;
  if (totalBudget >= 1500) return 50;
  if (totalBudget >= 500) return 20;
  return 10;
}

export interface ThreeMonthHistoryStats {
  byCategory: Record<string, number>;
  totalAverage: number;
  monthsCounted: number;
}

export function computeThreeMonthAverages(
  expenses: Expense[],
  selectedMonth: string,
  firstDayOfMonth: number,
  currencyCode: string
): ThreeMonthHistoryStats {
  const prevMonths: string[] = [];
  try {
    const anchor = parseISO(`${selectedMonth}-01`);
    for (let i = 1; i <= 3; i++) {
      prevMonths.push(format(subMonths(anchor, i), 'yyyy-MM'));
    }
  } catch {
    return { byCategory: {}, totalAverage: 0, monthsCounted: 0 };
  }

  const ranges = prevMonths.map((month) => ({
    month,
    ...getBudgetRange(month, firstDayOfMonth || 1),
  }));

  const activeMonths = new Set<string>();
  const totalsByCategory: Record<string, number> = {};
  let grandTotal = 0;

  for (const exp of expenses) {
    if (exp.isTransfer || !exp.amount || exp.amount <= 0) continue;
    const d =
      exp.parsedDate instanceof Date && !isNaN(exp.parsedDate.getTime())
        ? exp.parsedDate
        : safeParseISO(exp.date);

    const matched = ranges.find((r) => d >= r.start && d <= r.end);
    if (!matched) continue;

    activeMonths.add(matched.month);
    totalsByCategory[exp.categoryId] = (totalsByCategory[exp.categoryId] || 0) + exp.amount;
    grandTotal += exp.amount;
  }

  const monthsCounted = activeMonths.size;
  if (monthsCounted === 0) {
    return { byCategory: {}, totalAverage: 0, monthsCounted: 0 };
  }

  const byCategory: Record<string, number> = {};
  for (const [catId, total] of Object.entries(totalsByCategory)) {
    byCategory[catId] = roundAllocation(total / monthsCounted, currencyCode);
  }

  return {
    byCategory,
    totalAverage: roundAllocation(grandTotal / monthsCounted, currencyCode),
    monthsCounted,
  };
}

function getLockedSum(
  categories: Category[],
  currentBudgets: Record<string, number>,
  lockedIds: Set<string>
): number {
  let sum = 0;
  for (const cat of categories) {
    if (lockedIds.has(cat.id)) {
      sum += Math.max(0, currentBudgets[cat.id] || 0);
    }
  }
  return sum;
}

function assignWithRemainder(
  baseMap: Record<string, number>,
  targets: { id: string; rawAmount: number }[],
  available: number,
  currencyCode: string
): Record<string, number> {
  const result = { ...baseMap };
  if (targets.length === 0 || available <= 0) return result;

  let assigned = 0;
  targets.forEach((t, idx) => {
    if (idx === targets.length - 1) {
      result[t.id] = roundAllocation(Math.max(0, available - assigned), currencyCode);
    } else {
      const rounded = roundAllocation(t.rawAmount, currencyCode);
      result[t.id] = rounded;
      assigned += rounded;
    }
  });
  return result;
}

export function distributeEvenly(
  totalBudget: number,
  categories: Category[],
  currentBudgets: Record<string, number>,
  lockedIds: Set<string>,
  currencyCode: string
): Record<string, number> {
  const next: Record<string, number> = {};
  const unlocked: Category[] = [];
  for (const cat of categories) {
    if (lockedIds.has(cat.id)) {
      next[cat.id] = roundAllocation(currentBudgets[cat.id] || 0, currencyCode);
    } else {
      next[cat.id] = 0;
      unlocked.push(cat);
    }
  }

  const available = Math.max(0, totalBudget - getLockedSum(categories, currentBudgets, lockedIds));
  if (unlocked.length === 0 || available <= 0) return next;

  const perCat = available / unlocked.length;
  return assignWithRemainder(
    next,
    unlocked.map((c) => ({ id: c.id, rawAmount: perCat })),
    available,
    currencyCode
  );
}

export function distributeByWeights(
  totalBudget: number,
  categories: Category[],
  currentBudgets: Record<string, number>,
  lockedIds: Set<string>,
  weights: Record<string, number>,
  currencyCode: string
): Record<string, number> | null {
  const next: Record<string, number> = {};
  const unlocked: Category[] = [];
  let weightSum = 0;

  for (const cat of categories) {
    if (lockedIds.has(cat.id)) {
      next[cat.id] = roundAllocation(currentBudgets[cat.id] || 0, currencyCode);
    } else {
      next[cat.id] = 0;
      unlocked.push(cat);
      weightSum += Math.max(0, weights[cat.id] || 0);
    }
  }

  if (weightSum <= 0 || unlocked.length === 0) return null;

  const available = Math.max(0, totalBudget - getLockedSum(categories, currentBudgets, lockedIds));
  if (available <= 0) return next;

  const targets = unlocked
    .filter((c) => (weights[c.id] || 0) > 0)
    .map((c) => ({
      id: c.id,
      rawAmount: ((weights[c.id] || 0) / weightSum) * available,
    }));

  return assignWithRemainder(next, targets, available, currencyCode);
}

export function distributeBy503020(
  totalBudget: number,
  categories: Category[],
  currentBudgets: Record<string, number>,
  lockedIds: Set<string>,
  avgByCategory: Record<string, number>,
  currencyCode: string
): Record<string, number> {
  const next: Record<string, number> = {};
  const unlockedByBucket: Record<CategoryBucketType, Category[]> = {
    need: [],
    want: [],
    saving: [],
  };
  const lockedByBucket: Record<CategoryBucketType, number> = {
    need: 0,
    want: 0,
    saving: 0,
  };

  for (const cat of categories) {
    const bucket = getBucketType(cat);
    if (lockedIds.has(cat.id)) {
      const val = roundAllocation(currentBudgets[cat.id] || 0, currencyCode);
      next[cat.id] = val;
      lockedByBucket[bucket] += val;
    } else {
      next[cat.id] = 0;
      unlockedByBucket[bucket].push(cat);
    }
  }

  const ratioMap: Record<CategoryBucketType, number> = {
    need: 0.5,
    want: 0.3,
    saving: 0.2,
  };

  const activeBuckets = (['need', 'want', 'saving'] as CategoryBucketType[]).filter(
    (b) => unlockedByBucket[b].length > 0
  );
  if (activeBuckets.length === 0) return next;

  const totalLocked = lockedByBucket.need + lockedByBucket.want + lockedByBucket.saving;
  const availableTotal = Math.max(0, totalBudget - totalLocked);
  if (availableTotal <= 0) return next;

  // Normalize bucket targets based on remaining room after locked allocations
  const rawBucketShares = activeBuckets.map((bucket) => ({
    bucket,
    room: Math.max(0, totalBudget * ratioMap[bucket] - lockedByBucket[bucket]),
  }));

  const rawRoomSum = rawBucketShares.reduce((s, x) => s + x.room, 0);
  const ratioSum = activeBuckets.reduce((s, b) => s + ratioMap[b], 0);

  const bucketBudgets: Record<CategoryBucketType, number> = { need: 0, want: 0, saving: 0 };
  let assignedBuckets = 0;
  rawBucketShares.forEach((entry, idx) => {
    if (idx === rawBucketShares.length - 1) {
      bucketBudgets[entry.bucket] = Math.max(0, availableTotal - assignedBuckets);
    } else {
      const share =
        rawRoomSum > 0
          ? (entry.room / rawRoomSum) * availableTotal
          : (ratioMap[entry.bucket] / ratioSum) * availableTotal;
      const rounded = roundAllocation(share, currencyCode);
      bucketBudgets[entry.bucket] = rounded;
      assignedBuckets += rounded;
    }
  });

  for (const bucket of activeBuckets) {
    const cats = unlockedByBucket[bucket];
    const bucketAmount = bucketBudgets[bucket];
    if (bucketAmount <= 0 || cats.length === 0) continue;

    const histWeightSum = cats.reduce((s, c) => s + Math.max(0, avgByCategory[c.id] || 0), 0);
    const targets =
      histWeightSum > 0
        ? cats.map((c) => {
            const w = avgByCategory[c.id] || 0;
            return {
              id: c.id,
              rawAmount: w > 0 ? (w / histWeightSum) * bucketAmount : 0,
            };
          }).filter((t) => t.rawAmount > 0)
        : cats.map((c) => ({
            id: c.id,
            rawAmount: bucketAmount / cats.length,
          }));

    const filled = assignWithRemainder(next, targets, bucketAmount, currencyCode);
    Object.assign(next, filled);
  }

  return next;
}

export function distributeRemainder(
  totalBudget: number,
  categories: Category[],
  currentBudgets: Record<string, number>,
  lockedIds: Set<string>,
  currencyCode: string
): Record<string, number> {
  const allocatedSum = categories.reduce((s, c) => s + Math.max(0, currentBudgets[c.id] || 0), 0);
  const remainder = roundAllocation(totalBudget - allocatedSum, currencyCode);
  if (remainder <= 0) return { ...currentBudgets };

  const unlocked = categories.filter((c) => !lockedIds.has(c.id));
  if (unlocked.length === 0) return { ...currentBudgets };

  const existingUnlockedSum = unlocked.reduce((s, c) => s + Math.max(0, currentBudgets[c.id] || 0), 0);
  const next = { ...currentBudgets };
  let added = 0;

  unlocked.forEach((cat, idx) => {
    const prev = Math.max(0, currentBudgets[cat.id] || 0);
    if (idx === unlocked.length - 1) {
      next[cat.id] = roundAllocation(prev + Math.max(0, remainder - added), currencyCode);
    } else {
      const share =
        existingUnlockedSum > 0
          ? (prev / existingUnlockedSum) * remainder
          : remainder / unlocked.length;
      const roundedShare = roundAllocation(share, currencyCode);
      next[cat.id] = roundAllocation(prev + roundedShare, currencyCode);
      added += roundedShare;
    }
  });

  return next;
}

export function scaleToFitTotal(
  totalBudget: number,
  categories: Category[],
  currentBudgets: Record<string, number>,
  lockedIds: Set<string>,
  currencyCode: string
): Record<string, number> {
  const lockedSum = getLockedSum(categories, currentBudgets, lockedIds);
  const available = Math.max(0, totalBudget - lockedSum);
  const unlocked = categories.filter((c) => !lockedIds.has(c.id) && (currentBudgets[c.id] || 0) > 0);
  const unlockedSum = unlocked.reduce((s, c) => s + Math.max(0, currentBudgets[c.id] || 0), 0);

  if (unlocked.length === 0 || unlockedSum <= 0) return { ...currentBudgets };

  const next = { ...currentBudgets };
  return assignWithRemainder(
    next,
    unlocked.map((c) => ({
      id: c.id,
      rawAmount: ((currentBudgets[c.id] || 0) / unlockedSum) * available,
    })),
    available,
    currencyCode
  );
}
