import {
  addMonths,
  differenceInDays,
  eachDayOfInterval,
  eachMonthOfInterval,
  endOfYear,
  format,
  isValid,
  startOfYear,
  subMonths,
} from 'date-fns';
import { ar } from 'date-fns/locale';
import { Budget, Category, Expense, Goal, Income } from '../types';
import { getBudgetMonth, getBudgetRange, safeParseISO } from './index';

export type MonthlyWindow = '3m' | '6m' | '12m' | 'year';

export interface MonthlyAnalyticsPoint {
  monthKey: string; // YYYY-MM
  shortLabel: string; // e.g. يناير
  axisLabel: string; // includes year when spanning multiple years
  fullLabel: string; // e.g. يناير 2026
  income: number;
  /** Actual consumption expenses (excludes transfers and saving-category/goal deposits) */
  expense: number;
  /** Total non-transfer outflows including saving-category/goal deposits */
  totalOutflow: number;
  /** Explicit deposits into savings categories or financial goals (including goal sweeps) */
  dedicatedSavings: number;
  /** Non-transfer savings deposits only (used for exact cash-flow split) */
  nonTransferSavings: number;
  /** True net savings = income - consumption expense (never penalized by depositing into a goal) */
  netSavings: number;
  /** Unallocated cash surplus after consumption and non-transfer goal deposits */
  unallocatedSurplus: number;
  /** Savings rate (%) = (netSavings / income) * 100, or null when no income is recorded */
  savingsRate: number | null;
  /** 3-month rolling average of savings rate (when at least 1 month with income exists) */
  savingsRateAvg3: number | null;
  /** Configured monthly budget total (0 if none) */
  budgetLimit: number;
  /** budgetLimit - expense (positive = under budget), null when no budget set */
  budgetVariance: number | null;
  /** Sum of monthly savings targets across goals */
  savingsTarget: number;
  /** Running cumulative net savings across the returned window */
  cumulativeNetSavings: number;
  /** Running cumulative dedicated goal deposits across the returned window */
  cumulativeDedicatedSavings: number;
  /** Month-over-month percent change in consumption expense */
  expenseMoM: number | null;
  /** Month-over-month percent change in income */
  incomeMoM: number | null;
  /** Month-over-month percent change in net savings */
  netSavingsMoM: number | null;
  /** Month-over-month change in savings rate in percentage points */
  savingsRateDelta: number | null;
  expenseCount: number;
  incomeCount: number;
  daysInMonth: number;
  elapsedDays: number;
  dailyAverageExpense: number;
  isCurrentMonth: boolean;
  hasActivity: boolean;
}

export interface MonthlySeriesSummary {
  totalIncome: number;
  totalExpense: number;
  totalDedicatedSavings: number;
  totalNetSavings: number;
  avgMonthlyExpense: number;
  avgMonthlyIncome: number;
  avgMonthlyNetSavings: number;
  avgSavingsRate: number | null;
  activeMonthsCount: number;
  bestSavingsMonth: MonthlyAnalyticsPoint | null;
  highestExpenseMonth: MonthlyAnalyticsPoint | null;
}

export interface CategoryComparisonRow {
  categoryId: string;
  name: string;
  color: string;
  icon: string;
  type: 'need' | 'want' | 'saving';
  amountA: number;
  amountB: number;
  countA: number;
  countB: number;
  diff: number; // A - B
  diffPercent: number | null;
  shareA: number;
  shareB: number;
}

export interface DailyCumulativeRacePoint {
  day: number;
  label: string;
  dateA: string | null;
  dateB: string | null;
  expenseA: number | null;
  expenseB: number | null;
  cumExpenseA: number | null;
  cumExpenseB: number | null;
  cumNetA: number | null;
  cumNetB: number | null;
}

export interface MonthComparisonResult {
  monthA: MonthlyAnalyticsPoint;
  monthB: MonthlyAnalyticsPoint;
  incomeDiff: number;
  incomeDiffPercent: number | null;
  expenseDiff: number;
  expenseDiffPercent: number | null;
  dedicatedSavingsDiff: number;
  dedicatedSavingsDiffPercent: number | null;
  netSavingsDiff: number;
  netSavingsDiffPercent: number | null;
  /** Percentage points difference (rateA - rateB) */
  savingsRateDiffPoints: number | null;
  dailyAvgDiff: number;
  dailyAvgDiffPercent: number | null;
  categories: CategoryComparisonRow[];
  topIncreaseCategory: CategoryComparisonRow | null;
  topSavedCategory: CategoryComparisonRow | null;
  dailyRace: DailyCumulativeRacePoint[];
  /** Same-day-of-month pace delta when comparing an in-progress month */
  paceDeltaAtElapsedDay: number | null;
  paceElapsedDay: number;
}

export interface CategoryBreakdownItem {
  id: string;
  name: string;
  value: number;
  count: number;
  color: string;
  icon: string;
  type: 'need' | 'want' | 'saving';
  percent: number;
  budgetLimit: number;
}

export interface GoalProgressChartItem {
  id: string;
  name: string;
  shortName: string;
  current: number;
  target: number;
  remaining: number;
  percent: number;
  monthlyTarget: number;
  color: string;
  isCompleted: boolean;
  isPhysical: boolean;
}

const UNCATEGORIZED_ID = '__uncategorized__';
const FALLBACK_COLORS = [
  '#10b981',
  '#6366f1',
  '#06b6d4',
  '#f59e0b',
  '#8b5cf6',
  '#ec4899',
  '#f43f5e',
  '#14b8a6',
];

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 1000) / 1000;
}

export function safePercentChange(current: number, previous: number): number | null {
  if (!Number.isFinite(previous) || Math.abs(previous) < 0.001) {
    return null;
  }
  return ((current - previous) / Math.abs(previous)) * 100;
}

export function parseMonthKey(monthKey: string): Date {
  const parts = (monthKey || '').split('-').map(Number);
  if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1]) && parts[1] >= 1 && parts[1] <= 12) {
    return new Date(parts[0], parts[1] - 1, 1);
  }
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

export function getExpenseDate(exp: Expense): Date {
  if (exp.parsedDate && isValid(exp.parsedDate)) return exp.parsedDate;
  return safeParseISO(exp.date);
}

export function getIncomeDate(inc: Income): Date {
  if (inc.parsedDate && isValid(inc.parsedDate)) return inc.parsedDate;
  return safeParseISO(inc.date);
}

export function isSavingExpense(exp: Expense, categoryMap: Map<string, Category>): boolean {
  if (exp.goalId) return true;
  const cat = categoryMap.get(exp.categoryId);
  if (cat?.type === 'saving') return true;
  return false;
}

function getElapsedDaysForRange(start: Date, end: Date, now: Date): { daysInMonth: number; elapsedDays: number; isCurrent: boolean } {
  const daysInMonth = Math.max(1, differenceInDays(end, start) + 1);
  const nowDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  if (nowDay < start) {
    return { daysInMonth, elapsedDays: 0, isCurrent: false };
  }
  if (nowDay >= end) {
    return { daysInMonth, elapsedDays: daysInMonth, isCurrent: false };
  }
  const elapsedDays = Math.min(daysInMonth, Math.max(1, differenceInDays(nowDay, start) + 1));
  return { daysInMonth, elapsedDays, isCurrent: true };
}

function buildMonthKeys(anchorMonth: string, window: MonthlyWindow): string[] {
  const anchor = parseMonthKey(anchorMonth);
  if (window === 'year') {
    const months = eachMonthOfInterval({ start: startOfYear(anchor), end: endOfYear(anchor) });
    return months.map((m) => format(m, 'yyyy-MM'));
  }
  const count = window === '3m' ? 3 : window === '6m' ? 6 : 12;
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    keys.push(format(subMonths(anchor, i), 'yyyy-MM'));
  }
  return keys;
}

export interface MonthlyComputationInput {
  expenses: Expense[];
  income: Income[];
  categories: Category[];
  budgets?: Budget[];
  goals?: Goal[];
  firstDayOfMonth?: number;
  now?: Date;
}

interface RawMonthBucket {
  income: number;
  expense: number;
  nonTransferSavings: number;
  dedicatedSavings: number;
  expenseCount: number;
  incomeCount: number;
}

function createEmptyBucket(): RawMonthBucket {
  return {
    income: 0,
    expense: 0,
    nonTransferSavings: 0,
    dedicatedSavings: 0,
    expenseCount: 0,
    incomeCount: 0,
  };
}

function aggregateByMonth(
  expenses: Expense[],
  income: Income[],
  categoryMap: Map<string, Category>,
  firstDayOfMonth: number
): Map<string, RawMonthBucket> {
  const map = new Map<string, RawMonthBucket>();

  const getOrCreate = (key: string) => {
    let bucket = map.get(key);
    if (!bucket) {
      bucket = createEmptyBucket();
      map.set(key, bucket);
    }
    return bucket;
  };

  for (let i = 0; i < expenses.length; i++) {
    const exp = expenses[i];
    const amt = Number(exp.amount) || 0;
    if (amt <= 0) continue;
    const d = getExpenseDate(exp);
    const key = getBudgetMonth(d, firstDayOfMonth);
    const bucket = getOrCreate(key);
    const saving = isSavingExpense(exp, categoryMap);

    if (exp.isTransfer) {
      // Piggy-bank sweeps & direct goal transfers count toward dedicated savings,
      // without inflating consumption expense or penalizing net savings.
      if (saving) {
        bucket.dedicatedSavings += amt;
      }
      continue;
    }

    if (saving) {
      bucket.dedicatedSavings += amt;
      bucket.nonTransferSavings += amt;
    } else {
      bucket.expense += amt;
      bucket.expenseCount += 1;
    }
  }

  for (let i = 0; i < income.length; i++) {
    const inc = income[i];
    if (inc.isTransfer) continue;
    const amt = Number(inc.amount) || 0;
    if (amt <= 0) continue;
    const d = getIncomeDate(inc);
    const key = getBudgetMonth(d, firstDayOfMonth);
    const bucket = getOrCreate(key);
    bucket.income += amt;
    bucket.incomeCount += 1;
  }

  return map;
}

function computeBudgetTotal(budget: Budget | undefined): number {
  if (!budget) return 0;
  if (typeof budget.totalLimit === 'number' && budget.totalLimit > 0) return budget.totalLimit;
  if (typeof budget.amount === 'number' && budget.amount > 0) return budget.amount;
  if (budget.categoryBudgets) {
    return Object.values(budget.categoryBudgets).reduce((sum, v) => sum + (Number(v) || 0), 0);
  }
  return 0;
}

function computeTotalMonthlySavingsTarget(goals: Goal[]): number {
  return goals.reduce((sum, g) => {
    const target = Number(g.monthlySavingsTarget) || 0;
    if (target <= 0) return sum;
    if ((g.currentAmount || 0) >= (g.targetAmount || Infinity)) return sum;
    return sum + target;
  }, 0);
}

function buildPointFromBucket(
  monthKey: string,
  bucket: RawMonthBucket,
  spansMultipleYears: boolean,
  budgetLimit: number,
  savingsTarget: number,
  firstDayOfMonth: number,
  now: Date,
  prevBucket?: RawMonthBucket
): MonthlyAnalyticsPoint {
  const monthDate = parseMonthKey(monthKey);
  const { start, end } = getBudgetRange(monthKey, firstDayOfMonth);
  const { daysInMonth, elapsedDays, isCurrent } = getElapsedDaysForRange(start, end, now);

  const income = round2(bucket.income);
  const expense = round2(bucket.expense);
  const nonTransferSavings = round2(bucket.nonTransferSavings);
  const dedicatedSavings = round2(bucket.dedicatedSavings);
  const totalOutflow = round2(expense + nonTransferSavings);
  const netSavings = round2(income - expense);
  const unallocatedSurplus = round2(income - totalOutflow);
  const savingsRate = income > 0 ? round2((netSavings / income) * 100) : null;
  const budgetVariance = budgetLimit > 0 ? round2(budgetLimit - expense) : null;

  const shortLabel = format(monthDate, 'MMM', { locale: ar });
  const axisLabel = spansMultipleYears
    ? `${shortLabel} '${format(monthDate, 'yy')}`
    : shortLabel;
  const fullLabel = format(monthDate, 'MMMM yyyy', { locale: ar });

  let expenseMoM: number | null = null;
  let incomeMoM: number | null = null;
  let netSavingsMoM: number | null = null;
  let savingsRateDelta: number | null = null;

  if (prevBucket) {
    const prevNet = prevBucket.income - prevBucket.expense;
    const prevRate = prevBucket.income > 0 ? (prevNet / prevBucket.income) * 100 : null;
    expenseMoM = safePercentChange(expense, prevBucket.expense);
    incomeMoM = safePercentChange(income, prevBucket.income);
    netSavingsMoM = safePercentChange(netSavings, prevNet);
    if (savingsRate !== null && prevRate !== null) {
      savingsRateDelta = round2(savingsRate - prevRate);
    }
  }

  const dailyAverageExpense = elapsedDays > 0 ? round2(expense / elapsedDays) : 0;
  const hasActivity = income > 0 || expense > 0 || dedicatedSavings > 0;

  return {
    monthKey,
    shortLabel,
    axisLabel,
    fullLabel,
    income,
    expense,
    totalOutflow,
    dedicatedSavings,
    nonTransferSavings,
    netSavings,
    unallocatedSurplus,
    savingsRate,
    savingsRateAvg3: null,
    budgetLimit: round2(budgetLimit),
    budgetVariance,
    savingsTarget: round2(savingsTarget),
    cumulativeNetSavings: 0,
    cumulativeDedicatedSavings: 0,
    expenseMoM,
    incomeMoM,
    netSavingsMoM,
    savingsRateDelta,
    expenseCount: bucket.expenseCount,
    incomeCount: bucket.incomeCount,
    daysInMonth,
    elapsedDays,
    dailyAverageExpense,
    isCurrentMonth: isCurrent,
    hasActivity,
  };
}

export function computeMonthlySeries(
  input: MonthlyComputationInput,
  anchorMonth: string,
  window: MonthlyWindow = '6m'
): { points: MonthlyAnalyticsPoint[]; summary: MonthlySeriesSummary } {
  const {
    expenses = [],
    income = [],
    categories = [],
    budgets = [],
    goals = [],
    firstDayOfMonth = 1,
    now = new Date(),
  } = input;

  const categoryMap = new Map<string, Category>();
  categories.forEach((c) => categoryMap.set(c.id, c));

  const budgetMap = new Map<string, Budget>();
  budgets.forEach((b) => budgetMap.set(b.month, b));

  const monthKeys = buildMonthKeys(anchorMonth, window);
  const years = new Set(monthKeys.map((k) => k.slice(0, 4)));
  const spansMultipleYears = years.size > 1;

  const aggregated = aggregateByMonth(expenses, income, categoryMap, firstDayOfMonth);
  const savingsTarget = computeTotalMonthlySavingsTarget(goals);

  // Include 2 prior months purely for accurate MoM and 3-month rolling average on the first visible month
  let runningNet = 0;
  let runningDedicated = 0;

  const points: MonthlyAnalyticsPoint[] = monthKeys.map((key) => {
    const prevKey = format(subMonths(parseMonthKey(key), 1), 'yyyy-MM');
    const prev2Key = format(subMonths(parseMonthKey(key), 2), 'yyyy-MM');

    const bucket = aggregated.get(key) || createEmptyBucket();
    const prevBucket = aggregated.get(prevKey);
    const prev2Bucket = aggregated.get(prev2Key);

    const budgetLimit = computeBudgetTotal(budgetMap.get(key));
    const pt = buildPointFromBucket(
      key,
      bucket,
      spansMultipleYears,
      budgetLimit,
      savingsTarget,
      firstDayOfMonth,
      now,
      prevBucket
    );

    runningNet = round2(runningNet + pt.netSavings);
    runningDedicated = round2(runningDedicated + pt.dedicatedSavings);
    pt.cumulativeNetSavings = runningNet;
    pt.cumulativeDedicatedSavings = runningDedicated;

    // 3-month rolling average of savings rate (over months with positive income)
    const rateSamples: number[] = [];
    if (prev2Bucket && prev2Bucket.income > 0) {
      rateSamples.push(((prev2Bucket.income - prev2Bucket.expense) / prev2Bucket.income) * 100);
    }
    if (prevBucket && prevBucket.income > 0) {
      rateSamples.push(((prevBucket.income - prevBucket.expense) / prevBucket.income) * 100);
    }
    if (pt.savingsRate !== null) {
      rateSamples.push(pt.savingsRate);
    }
    if (rateSamples.length > 0 && pt.hasActivity) {
      pt.savingsRateAvg3 = round2(rateSamples.reduce((s, r) => s + r, 0) / rateSamples.length);
    }

    return pt;
  });

  const activePoints = points.filter((p) => p.hasActivity);
  const activeCount = activePoints.length;

  const totalIncome = round2(points.reduce((s, p) => s + p.income, 0));
  const totalExpense = round2(points.reduce((s, p) => s + p.expense, 0));
  const totalDedicatedSavings = round2(points.reduce((s, p) => s + p.dedicatedSavings, 0));
  const totalNetSavings = round2(totalIncome - totalExpense);
  const avgSavingsRate = totalIncome > 0 ? round2((totalNetSavings / totalIncome) * 100) : null;

  const bestSavingsMonth =
    activePoints.length > 0
      ? activePoints.reduce((best, p) => (p.netSavings > best.netSavings ? p : best), activePoints[0])
      : null;

  const highestExpenseMonth =
    activePoints.some((p) => p.expense > 0)
      ? activePoints.reduce((max, p) => (p.expense > max.expense ? p : max), activePoints[0])
      : null;

  return {
    points,
    summary: {
      totalIncome,
      totalExpense,
      totalDedicatedSavings,
      totalNetSavings,
      avgMonthlyExpense: activeCount > 0 ? round2(totalExpense / activeCount) : 0,
      avgMonthlyIncome: activeCount > 0 ? round2(totalIncome / activeCount) : 0,
      avgMonthlyNetSavings: activeCount > 0 ? round2(totalNetSavings / activeCount) : 0,
      avgSavingsRate,
      activeMonthsCount: activeCount,
      bestSavingsMonth,
      highestExpenseMonth,
    },
  };
}

export function getAvailableComparisonMonths(
  expenses: Expense[],
  income: Income[],
  firstDayOfMonth: number = 1,
  anchorMonth?: string
): { monthKey: string; label: string; hasData: boolean; totalExpense: number }[] {
  const now = new Date();
  const currentKey = getBudgetMonth(now, firstDayOfMonth);
  const dataTotals = new Map<string, number>();

  for (let i = 0; i < expenses.length; i++) {
    const e = expenses[i];
    if (e.isTransfer && !e.goalId) continue;
    const key = getBudgetMonth(getExpenseDate(e), firstDayOfMonth);
    dataTotals.set(key, (dataTotals.get(key) || 0) + (Number(e.amount) || 0));
  }
  for (let i = 0; i < income.length; i++) {
    const inc = income[i];
    if (inc.isTransfer) continue;
    const key = getBudgetMonth(getIncomeDate(inc), firstDayOfMonth);
    if (!dataTotals.has(key)) dataTotals.set(key, 0);
  }

  const keySet = new Set<string>(dataTotals.keys());
  keySet.add(currentKey);
  if (anchorMonth) keySet.add(anchorMonth);

  // Always include the last 12 months around current month for smooth exploration
  const currentDate = parseMonthKey(currentKey);
  for (let i = 0; i < 12; i++) {
    keySet.add(format(subMonths(currentDate, i), 'yyyy-MM'));
  }
  if (anchorMonth) {
    const anchorDate = parseMonthKey(anchorMonth);
    keySet.add(format(subMonths(anchorDate, 1), 'yyyy-MM'));
    keySet.add(format(addMonths(anchorDate, 0), 'yyyy-MM'));
  }

  return Array.from(keySet)
    .sort((a, b) => b.localeCompare(a))
    .map((monthKey) => ({
      monthKey,
      label: format(parseMonthKey(monthKey), 'MMMM yyyy', { locale: ar }),
      hasData: dataTotals.has(monthKey),
      totalExpense: round2(dataTotals.get(monthKey) || 0),
    }));
}

export function computeMonthComparison(
  input: MonthlyComputationInput,
  monthKeyA: string,
  monthKeyB: string
): MonthComparisonResult {
  const {
    expenses = [],
    income = [],
    categories = [],
    budgets = [],
    goals = [],
    firstDayOfMonth = 1,
    now = new Date(),
  } = input;

  const categoryMap = new Map<string, Category>();
  categories.forEach((c) => categoryMap.set(c.id, c));

  const budgetMap = new Map<string, Budget>();
  budgets.forEach((b) => budgetMap.set(b.month, b));

  const aggregated = aggregateByMonth(expenses, income, categoryMap, firstDayOfMonth);
  const savingsTarget = computeTotalMonthlySavingsTarget(goals);

  const spansYears = monthKeyA.slice(0, 4) !== monthKeyB.slice(0, 4);
  const bucketA = aggregated.get(monthKeyA) || createEmptyBucket();
  const bucketB = aggregated.get(monthKeyB) || createEmptyBucket();

  const monthA = buildPointFromBucket(
    monthKeyA,
    bucketA,
    spansYears,
    computeBudgetTotal(budgetMap.get(monthKeyA)),
    savingsTarget,
    firstDayOfMonth,
    now
  );
  const monthB = buildPointFromBucket(
    monthKeyB,
    bucketB,
    spansYears,
    computeBudgetTotal(budgetMap.get(monthKeyB)),
    savingsTarget,
    firstDayOfMonth,
    now
  );

  // Category-by-category consumption + dedicated savings comparison
  const catStatsA = new Map<string, { amount: number; count: number }>();
  const catStatsB = new Map<string, { amount: number; count: number }>();

  const rangeA = getBudgetRange(monthKeyA, firstDayOfMonth);
  const rangeB = getBudgetRange(monthKeyB, firstDayOfMonth);

  const dailyExpA = new Map<number, number>();
  const dailyExpB = new Map<number, number>();
  const dailyIncA = new Map<number, number>();
  const dailyIncB = new Map<number, number>();

  for (let i = 0; i < expenses.length; i++) {
    const exp = expenses[i];
    const amt = Number(exp.amount) || 0;
    if (amt <= 0) continue;
    const d = getExpenseDate(exp);
    const saving = isSavingExpense(exp, categoryMap);
    if (exp.isTransfer && !saving) continue;

    const catKey = categoryMap.has(exp.categoryId) ? exp.categoryId : UNCATEGORIZED_ID;

    if (d >= rangeA.start && d <= rangeA.end) {
      if (!saving) {
        const cur = catStatsA.get(catKey) || { amount: 0, count: 0 };
        cur.amount += amt;
        cur.count += 1;
        catStatsA.set(catKey, cur);
        const dayIdx = differenceInDays(d, rangeA.start) + 1;
        dailyExpA.set(dayIdx, (dailyExpA.get(dayIdx) || 0) + amt);
      }
    }
    if (d >= rangeB.start && d <= rangeB.end) {
      if (!saving) {
        const cur = catStatsB.get(catKey) || { amount: 0, count: 0 };
        cur.amount += amt;
        cur.count += 1;
        catStatsB.set(catKey, cur);
        const dayIdx = differenceInDays(d, rangeB.start) + 1;
        dailyExpB.set(dayIdx, (dailyExpB.get(dayIdx) || 0) + amt);
      }
    }
  }

  for (let i = 0; i < income.length; i++) {
    const inc = income[i];
    if (inc.isTransfer) continue;
    const amt = Number(inc.amount) || 0;
    if (amt <= 0) continue;
    const d = getIncomeDate(inc);
    if (d >= rangeA.start && d <= rangeA.end) {
      const dayIdx = differenceInDays(d, rangeA.start) + 1;
      dailyIncA.set(dayIdx, (dailyIncA.get(dayIdx) || 0) + amt);
    }
    if (d >= rangeB.start && d <= rangeB.end) {
      const dayIdx = differenceInDays(d, rangeB.start) + 1;
      dailyIncB.set(dayIdx, (dailyIncB.get(dayIdx) || 0) + amt);
    }
  }

  const allCatIds = new Set<string>([...catStatsA.keys(), ...catStatsB.keys()]);
  const catRows: CategoryComparisonRow[] = Array.from(allCatIds).map((catId) => {
    const cat = categoryMap.get(catId);
    const a = catStatsA.get(catId) || { amount: 0, count: 0 };
    const b = catStatsB.get(catId) || { amount: 0, count: 0 };
    const amountA = round2(a.amount);
    const amountB = round2(b.amount);
    return {
      categoryId: catId,
      name: cat?.name || 'غير مصنّف',
      color: cat?.color || '#94a3b8',
      icon: cat?.icon || 'Tag',
      type: cat?.type || 'need',
      amountA,
      amountB,
      countA: a.count,
      countB: b.count,
      diff: round2(amountA - amountB),
      diffPercent: safePercentChange(amountA, amountB),
      shareA: monthA.expense > 0 ? round2((amountA / monthA.expense) * 100) : 0,
      shareB: monthB.expense > 0 ? round2((amountB / monthB.expense) * 100) : 0,
    };
  });

  catRows.sort((a, b) => Math.max(b.amountA, b.amountB) - Math.max(a.amountA, a.amountB));

  const increases = catRows.filter((r) => r.diff > 0).sort((a, b) => b.diff - a.diff);
  const decreases = catRows.filter((r) => r.diff < 0).sort((a, b) => a.diff - b.diff);

  // Day-by-day cumulative race curve
  const daysA = eachDayOfInterval({ start: rangeA.start, end: rangeA.end });
  const daysB = eachDayOfInterval({ start: rangeB.start, end: rangeB.end });
  const maxDays = Math.max(daysA.length, daysB.length);

  let cumExpA = 0;
  let cumExpB = 0;
  let cumNetA = 0;
  let cumNetB = 0;

  const dailyRace: DailyCumulativeRacePoint[] = [];
  for (let day = 1; day <= maxDays; day++) {
    const inA = day <= daysA.length && (!monthA.isCurrentMonth || day <= monthA.elapsedDays);
    const inB = day <= daysB.length && (!monthB.isCurrentMonth || day <= monthB.elapsedDays);

    let expA: number | null = null;
    let expB: number | null = null;

    if (inA) {
      expA = round2(dailyExpA.get(day) || 0);
      const incA = dailyIncA.get(day) || 0;
      cumExpA = round2(cumExpA + expA);
      cumNetA = round2(cumNetA + incA - expA);
    }
    if (inB) {
      expB = round2(dailyExpB.get(day) || 0);
      const incB = dailyIncB.get(day) || 0;
      cumExpB = round2(cumExpB + expB);
      cumNetB = round2(cumNetB + incB - expB);
    }

    dailyRace.push({
      day,
      label: `ي${day}`,
      dateA: day <= daysA.length ? format(daysA[day - 1], 'd MMM', { locale: ar }) : null,
      dateB: day <= daysB.length ? format(daysB[day - 1], 'd MMM', { locale: ar }) : null,
      expenseA: expA,
      expenseB: expB,
      cumExpenseA: inA ? cumExpA : null,
      cumExpenseB: inB ? cumExpB : null,
      cumNetA: inA ? cumNetA : null,
      cumNetB: inB ? cumNetB : null,
    });
  }

  const paceElapsedDay = Math.min(monthA.elapsedDays || monthA.daysInMonth, monthB.elapsedDays || monthB.daysInMonth);
  const pacePoint = dailyRace.find((p) => p.day === paceElapsedDay);
  const paceDeltaAtElapsedDay =
    (monthA.isCurrentMonth || monthB.isCurrentMonth) &&
    pacePoint &&
    pacePoint.cumExpenseA !== null &&
    pacePoint.cumExpenseB !== null
      ? round2(pacePoint.cumExpenseA - pacePoint.cumExpenseB)
      : null;

  return {
    monthA,
    monthB,
    incomeDiff: round2(monthA.income - monthB.income),
    incomeDiffPercent: safePercentChange(monthA.income, monthB.income),
    expenseDiff: round2(monthA.expense - monthB.expense),
    expenseDiffPercent: safePercentChange(monthA.expense, monthB.expense),
    dedicatedSavingsDiff: round2(monthA.dedicatedSavings - monthB.dedicatedSavings),
    dedicatedSavingsDiffPercent: safePercentChange(monthA.dedicatedSavings, monthB.dedicatedSavings),
    netSavingsDiff: round2(monthA.netSavings - monthB.netSavings),
    netSavingsDiffPercent: safePercentChange(monthA.netSavings, monthB.netSavings),
    savingsRateDiffPoints:
      monthA.savingsRate !== null && monthB.savingsRate !== null
        ? round2(monthA.savingsRate - monthB.savingsRate)
        : null,
    dailyAvgDiff: round2(monthA.dailyAverageExpense - monthB.dailyAverageExpense),
    dailyAvgDiffPercent: safePercentChange(monthA.dailyAverageExpense, monthB.dailyAverageExpense),
    categories: catRows,
    topIncreaseCategory: increases[0] || null,
    topSavedCategory: decreases[0] || null,
    dailyRace,
    paceDeltaAtElapsedDay,
    paceElapsedDay,
  };
}

export function buildCategoryBreakdown(
  expenses: Expense[],
  categories: Category[],
  budget?: Budget
): { items: CategoryBreakdownItem[]; totalConsumption: number; totalDedicatedSavings: number; byType: { need: number; want: number; saving: number } } {
  const categoryMap = new Map<string, Category>();
  categories.forEach((c) => categoryMap.set(c.id, c));

  const sums = new Map<string, { amount: number; count: number }>();
  let totalConsumption = 0;
  let totalDedicatedSavings = 0;
  const byType = { need: 0, want: 0, saving: 0 };

  for (let i = 0; i < expenses.length; i++) {
    const exp = expenses[i];
    const amt = Number(exp.amount) || 0;
    if (amt <= 0) continue;
    const saving = isSavingExpense(exp, categoryMap);
    if (exp.isTransfer && !saving) continue;

    if (saving) {
      totalDedicatedSavings += amt;
      byType.saving += amt;
      continue;
    }

    totalConsumption += amt;
    const cat = categoryMap.get(exp.categoryId);
    const type = cat?.type || 'need';
    if (type === 'want') byType.want += amt;
    else byType.need += amt;

    const key = cat ? cat.id : UNCATEGORIZED_ID;
    const cur = sums.get(key) || { amount: 0, count: 0 };
    cur.amount += amt;
    cur.count += 1;
    sums.set(key, cur);
  }

  const items: CategoryBreakdownItem[] = Array.from(sums.entries())
    .map(([id, stat], idx) => {
      const cat = categoryMap.get(id);
      return {
        id,
        name: cat?.name || 'غير مصنّف',
        value: round2(stat.amount),
        count: stat.count,
        color: cat?.color || FALLBACK_COLORS[idx % FALLBACK_COLORS.length],
        icon: cat?.icon || 'Tag',
        type: cat?.type || 'need',
        percent: totalConsumption > 0 ? round2((stat.amount / totalConsumption) * 100) : 0,
        budgetLimit: round2(Number(budget?.categoryBudgets?.[id]) || 0),
      };
    })
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value);

  return {
    items,
    totalConsumption: round2(totalConsumption),
    totalDedicatedSavings: round2(totalDedicatedSavings),
    byType: {
      need: round2(byType.need),
      want: round2(byType.want),
      saving: round2(byType.saving),
    },
  };
}

export function buildGoalProgressData(goals: Goal[]): GoalProgressChartItem[] {
  return (goals || [])
    .filter((g) => (Number(g.targetAmount) || 0) > 0 || (Number(g.currentAmount) || 0) > 0)
    .map((g, idx) => {
      const current = round2(Math.max(0, Number(g.currentAmount) || 0));
      const target = round2(Math.max(1, Number(g.targetAmount) || 1));
      const remaining = round2(Math.max(0, target - current));
      const percent = Math.min(100, Math.round((current / target) * 100));
      const cleanName = g.name.trim();
      const shortName = cleanName.length > 16 ? `${cleanName.slice(0, 15)}…` : cleanName;
      return {
        id: g.id,
        name: cleanName,
        shortName,
        current,
        target,
        remaining,
        percent,
        monthlyTarget: round2(Number(g.monthlySavingsTarget) || 0),
        color: g.color || FALLBACK_COLORS[idx % FALLBACK_COLORS.length],
        isCompleted: current >= target,
        isPhysical: Boolean(g.isPhysicalPiggyBank),
      };
    })
    .sort((a, b) => b.current - a.current);
}

export function formatCompactAxis(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(abs % 1_000_000 === 0 ? 0 : 1)}M`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(abs % 1_000 === 0 ? 0 : 1)}k`;
  return `${sign}${Math.round(abs)}`;
}
