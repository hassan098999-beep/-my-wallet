import {
  differenceInDays,
  endOfYear,
  format,
  isValid,
  startOfYear,
  subDays,
  subMonths,
} from 'date-fns';
import { ar } from 'date-fns/locale';
import {
  Account,
  Budget,
  Category,
  Expense,
  Goal,
  Income,
  PaymentMethod,
  RecurringExpense,
} from '../types';
import { formatCurrency, getBudgetMonth, getBudgetRange, safeParseISO } from './index';
import {
  buildCategoryBreakdown,
  buildGoalProgressData,
  CategoryBreakdownItem,
  computeMonthlySeries,
  getExpenseDate,
  getIncomeDate,
  GoalProgressChartItem,
  isSavingExpense,
  MonthlyAnalyticsPoint,
  parseMonthKey,
  safePercentChange,
} from './monthlyAnalytics';
import {
  CategoryBudgetAlert,
  evaluateCategoryBudgetAlerts,
  getCategoryBudgetAlertSettings,
} from './budgetAlerts';
import { calculateDetailedHealthReport, DetailedHealthReport } from './healthCalculator';

export type ReportPeriodType = 'month' | '3m' | '6m' | 'year' | 'custom';

export interface ReportExportOptions {
  periodType: ReportPeriodType;
  selectedMonth: string; // YYYY-MM
  customStart?: string; // YYYY-MM-DD
  customEnd?: string; // YYYY-MM-DD
  includeSummary: boolean;
  includeCategories: boolean;
  includeBudget: boolean;
  includeMonthlyTrend: boolean;
  includeGoals: boolean;
  includeTransactions: boolean;
  includeIncome: boolean;
  includeHealthScore: boolean;
  reportTitle?: string;
  userName?: string;
  currency: string;
  firstDayOfMonth?: number;
}

export interface ReportExportInput {
  expenses: Expense[];
  income: Income[];
  categories: Category[];
  accounts: Account[];
  budgets: Budget[];
  goals: Goal[];
  recurringExpenses?: RecurringExpense[];
  options: ReportExportOptions;
}

export interface ReportCategoryRow extends CategoryBreakdownItem {
  typeLabel: string;
  remaining: number | null;
  utilizationPct: number | null;
  status: 'safe' | 'warning' | 'exceeded' | 'none';
  statusLabel: string;
}

export interface ReportExpenseRow {
  id: string;
  dateIso: string;
  dateFormatted: string;
  categoryName: string;
  categoryColor: string;
  note: string;
  accountName: string;
  paymentLabel: string;
  kindLabel: string;
  isSaving: boolean;
  amount: number;
}

export interface ReportIncomeRow {
  id: string;
  dateIso: string;
  dateFormatted: string;
  source: string;
  accountName: string;
  amount: number;
}

export interface BuiltFinancialReport {
  title: string;
  subtitle: string;
  userName: string;
  currency: string;
  precision: number;
  generatedAt: Date;
  generatedAtLabel: string;
  periodLabel: string;
  rangeLabel: string;
  fileSlug: string;
  start: Date;
  end: Date;
  daysCount: number;
  options: ReportExportOptions;
  kpis: {
    totalIncome: number;
    totalExpense: number;
    totalDedicatedSavings: number;
    netSavings: number;
    savingsRate: number | null;
    dailyAverageExpense: number;
    budgetLimit: number;
    budgetVariance: number | null;
    budgetUtilizationPct: number | null;
    expenseCount: number;
    incomeCount: number;
    prevExpense: number;
    prevIncome: number;
    expenseDiffPct: number | null;
    incomeDiffPct: number | null;
  };
  byType: {
    need: number;
    want: number;
    saving: number;
    needPct: number;
    wantPct: number;
    savingPct: number;
  };
  categories: ReportCategoryRow[];
  monthlySeries: MonthlyAnalyticsPoint[];
  goals: GoalProgressChartItem[];
  alerts: CategoryBudgetAlert[];
  expenseRows: ReportExpenseRow[];
  incomeRows: ReportIncomeRow[];
  healthReport: DetailedHealthReport | null;
  hasAnyActivity: boolean;
}

export interface GeneratedExportFile {
  blob: Blob;
  filename: string;
  file: File;
}

export function getCurrencyPrecision(currencyCode: string): number {
  return currencyCode === 'TND' || currencyCode === 'د.ت' ? 3 : 2;
}

export function roundMoney(value: number, precision: number): number {
  if (!Number.isFinite(value)) return 0;
  const factor = Math.pow(10, precision);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeHexColor(color: unknown, fallback = '#64748b'): string {
  if (typeof color !== 'string') return fallback;
  const trimmed = color.trim();
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed) ? trimmed : fallback;
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) in Excel/CSV text cells.
 */
export function sanitizeSpreadsheetText(value: unknown): string {
  const str = String(value ?? '');
  if (!str) return '';
  const first = str.charAt(0);
  if (first === '=' || first === '+' || first === '-' || first === '@' || first === '\t' || first === '\r') {
    return `'${str}`;
  }
  return str;
}

export function getPaymentMethodLabel(method?: PaymentMethod | string): string {
  switch (method) {
    case 'cash':
      return 'نقداً';
    case 'card':
      return 'بطاقة';
    case 'transfer':
      return 'تحويل';
    default:
      return method ? String(method) : '-';
  }
}

export function getCategoryTypeLabel(type?: 'need' | 'want' | 'saving'): string {
  switch (type) {
    case 'want':
      return 'رغبات';
    case 'saving':
      return 'ادخار';
    case 'need':
    default:
      return 'احتياجات';
  }
}

function resolvePeriodRange(options: ReportExportOptions): {
  start: Date;
  end: Date;
  prevStart: Date;
  prevEnd: Date;
  periodLabel: string;
  fileSlug: string;
  anchorMonth: string;
  monthKeysInRange: string[];
} {
  const now = new Date();
  const firstDay = options.firstDayOfMonth || 1;
  const anchorMonth = options.selectedMonth || getBudgetMonth(now, firstDay);
  const anchorDate = parseMonthKey(anchorMonth);

  if (options.periodType === 'month') {
    const { start, end } = getBudgetRange(anchorMonth, firstDay);
    const prevKey = format(subMonths(anchorDate, 1), 'yyyy-MM');
    const prevRange = getBudgetRange(prevKey, firstDay);
    return {
      start,
      end,
      prevStart: prevRange.start,
      prevEnd: prevRange.end,
      periodLabel: format(anchorDate, 'MMMM yyyy', { locale: ar }),
      fileSlug: anchorMonth,
      anchorMonth,
      monthKeysInRange: [anchorMonth],
    };
  }

  if (options.periodType === '3m' || options.periodType === '6m') {
    const count = options.periodType === '3m' ? 3 : 6;
    const keys: string[] = [];
    for (let i = count - 1; i >= 0; i--) {
      keys.push(format(subMonths(anchorDate, i), 'yyyy-MM'));
    }
    const firstRange = getBudgetRange(keys[0], firstDay);
    const lastRange = getBudgetRange(keys[keys.length - 1], firstDay);
    const prevEndKey = format(subMonths(parseMonthKey(keys[0]), 1), 'yyyy-MM');
    const prevStartKey = format(subMonths(parseMonthKey(keys[0]), count), 'yyyy-MM');
    const prevStartRange = getBudgetRange(prevStartKey, firstDay);
    const prevEndRange = getBudgetRange(prevEndKey, firstDay);
    return {
      start: firstRange.start,
      end: lastRange.end,
      prevStart: prevStartRange.start,
      prevEnd: prevEndRange.end,
      periodLabel: count === 3 ? 'آخر 3 أشهر' : 'آخر 6 أشهر',
      fileSlug: `${keys[0]}_to_${keys[keys.length - 1]}`,
      anchorMonth,
      monthKeysInRange: keys,
    };
  }

  if (options.periodType === 'year') {
    const year = anchorDate.getFullYear();
    const start = startOfYear(anchorDate);
    const end = endOfYear(anchorDate);
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
    const prevDate = new Date(year - 1, 0, 1);
    const prevStart = startOfYear(prevDate);
    const prevEnd = endOfYear(prevDate);
    prevStart.setHours(0, 0, 0, 0);
    prevEnd.setHours(23, 59, 59, 999);
    const keys = Array.from({ length: 12 }, (_, idx) => `${year}-${String(idx + 1).padStart(2, '0')}`);
    return {
      start,
      end,
      prevStart,
      prevEnd,
      periodLabel: `سنة ${year}`,
      fileSlug: `${year}`,
      anchorMonth: `${year}-12`,
      monthKeysInRange: keys,
    };
  }

  // Custom range
  const rawStart = options.customStart ? safeParseISO(options.customStart) : getBudgetRange(anchorMonth, firstDay).start;
  const rawEnd = options.customEnd ? safeParseISO(options.customEnd) : now;
  const start = isValid(rawStart) ? new Date(rawStart) : new Date(now.getFullYear(), now.getMonth(), 1);
  const end = isValid(rawEnd) ? new Date(rawEnd) : new Date(now);
  if (start > end) {
    const tmp = new Date(start);
    start.setTime(end.getTime());
    end.setTime(tmp.getTime());
  }
  start.setHours(0, 0, 0, 0);
  end.setHours(23, 59, 59, 999);

  const span = Math.max(1, differenceInDays(end, start) + 1);
  const prevEnd = subDays(start, 1);
  const prevStart = subDays(prevEnd, span - 1);
  prevStart.setHours(0, 0, 0, 0);
  prevEnd.setHours(23, 59, 59, 999);

  const startKey = getBudgetMonth(start, firstDay);
  const endKey = getBudgetMonth(end, firstDay);
  const keys = startKey === endKey ? [startKey] : [];

  return {
    start,
    end,
    prevStart,
    prevEnd,
    periodLabel: 'فترة مخصصة',
    fileSlug: `${format(start, 'yyyy-MM-dd')}_to_${format(end, 'yyyy-MM-dd')}`,
    anchorMonth: endKey,
    monthKeysInRange: keys,
  };
}

export function buildFinancialReport({
  expenses = [],
  income = [],
  categories = [],
  accounts = [],
  budgets = [],
  goals = [],
  recurringExpenses = [],
  options,
}: ReportExportInput): BuiltFinancialReport {
  const now = new Date();
  const currency = options.currency || 'TND';
  const precision = getCurrencyPrecision(currency);
  const firstDay = options.firstDayOfMonth || 1;
  const alertSettings = getCategoryBudgetAlertSettings();
  const threshold = alertSettings.thresholdPercent || 80;

  const { start, end, prevStart, prevEnd, periodLabel, fileSlug, anchorMonth, monthKeysInRange } =
    resolvePeriodRange(options);

  const categoryMap = new Map<string, Category>();
  categories.forEach((c) => categoryMap.set(c.id, c));

  const accountMap = new Map<string, Account>();
  accounts.forEach((a) => accountMap.set(a.id, a));

  const expensesInRange = expenses.filter((e) => {
    const d = getExpenseDate(e);
    return d >= start && d <= end;
  });

  const incomeInRange = income.filter((i) => {
    if (i.isTransfer) return false;
    const d = getIncomeDate(i);
    return d >= start && d <= end;
  });

  const prevExpense = roundMoney(
    expenses
      .filter((e) => {
        if (e.isTransfer || isSavingExpense(e, categoryMap)) return false;
        const d = getExpenseDate(e);
        return d >= prevStart && d <= prevEnd;
      })
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0),
    precision
  );

  const prevIncome = roundMoney(
    income
      .filter((i) => {
        if (i.isTransfer) return false;
        const d = getIncomeDate(i);
        return d >= prevStart && d <= prevEnd;
      })
      .reduce((sum, i) => sum + (Number(i.amount) || 0), 0),
    precision
  );

  // Aggregate budgets across the period's covered months (for single month, exact budget)
  let aggregatedBudget: Budget | undefined;
  let budgetLimit = 0;
  if (monthKeysInRange.length > 0) {
    const combinedCatBudgets: Record<string, number> = {};
    for (const key of monthKeysInRange) {
      const b = budgets.find((item) => item.month === key);
      if (!b) continue;
      const limit = Number(b.totalLimit) > 0 ? Number(b.totalLimit) : Number(b.amount) || 0;
      budgetLimit += limit;
      if (b.categoryBudgets) {
        for (const [catId, val] of Object.entries(b.categoryBudgets)) {
          const n = Number(val) || 0;
          if (n > 0) {
            combinedCatBudgets[catId] = (combinedCatBudgets[catId] || 0) + n;
          }
        }
      }
    }
    if (budgetLimit > 0 || Object.keys(combinedCatBudgets).length > 0) {
      aggregatedBudget = {
        month: anchorMonth,
        amount: budgetLimit,
        totalLimit: budgetLimit,
        categoryBudgets: combinedCatBudgets,
      };
    }
  }

  const breakdown = buildCategoryBreakdown(expensesInRange, categories, aggregatedBudget);
  const totalExpense = roundMoney(breakdown.totalConsumption, precision);
  const totalDedicatedSavings = roundMoney(breakdown.totalDedicatedSavings, precision);
  const totalIncome = roundMoney(
    incomeInRange.reduce((sum, i) => sum + (Number(i.amount) || 0), 0),
    precision
  );
  const netSavings = roundMoney(totalIncome - totalExpense, precision);
  const savingsRate = totalIncome > 0 ? roundMoney((netSavings / totalIncome) * 100, 1) : null;

  const daysCount = Math.max(1, differenceInDays(end, start) + 1);
  const effectiveElapsedDays =
    now >= start && now <= end ? Math.max(1, differenceInDays(now, start) + 1) : daysCount;
  const dailyAverageExpense = roundMoney(totalExpense / effectiveElapsedDays, precision);

  budgetLimit = roundMoney(budgetLimit, precision);
  const budgetVariance = budgetLimit > 0 ? roundMoney(budgetLimit - totalExpense, precision) : null;
  const budgetUtilizationPct =
    budgetLimit > 0 ? roundMoney((totalExpense / budgetLimit) * 100, 1) : null;

  const categoryRows: ReportCategoryRow[] = breakdown.items.map((item) => {
    const limit = roundMoney(item.budgetLimit || 0, precision);
    const hasLimit = limit > 0;
    const remaining = hasLimit ? roundMoney(limit - item.value, precision) : null;
    const utilizationPct = hasLimit ? roundMoney((item.value / limit) * 100, 1) : null;
    let status: ReportCategoryRow['status'] = 'none';
    let statusLabel = 'بدون سقف';
    if (hasLimit && utilizationPct !== null) {
      if (utilizationPct >= 100) {
        status = 'exceeded';
        statusLabel = 'تجاوز السقف';
      } else if (utilizationPct >= threshold) {
        status = 'warning';
        statusLabel = `تحذير (+${threshold}%)`;
      } else {
        status = 'safe';
        statusLabel = 'ضمن الحد';
      }
    }
    return {
      ...item,
      value: roundMoney(item.value, precision),
      budgetLimit: limit,
      typeLabel: getCategoryTypeLabel(item.type),
      remaining,
      utilizationPct,
      status,
      statusLabel,
    };
  });

  // Also append budgeted consumption categories with 0 spending so budget tables stay complete
  if (aggregatedBudget?.categoryBudgets && options.periodType === 'month') {
    const existingIds = new Set(categoryRows.map((c) => c.id));
    for (const [catId, rawLimit] of Object.entries(aggregatedBudget.categoryBudgets)) {
      const limit = roundMoney(Number(rawLimit) || 0, precision);
      if (limit <= 0 || existingIds.has(catId)) continue;
      const cat = categoryMap.get(catId);
      if (!cat || cat.type === 'saving') continue;
      categoryRows.push({
        id: cat.id,
        name: cat.name,
        value: 0,
        count: 0,
        color: cat.color || '#94a3b8',
        icon: cat.icon || 'Tag',
        type: cat.type || 'need',
        percent: 0,
        budgetLimit: limit,
        typeLabel: getCategoryTypeLabel(cat.type),
        remaining: limit,
        utilizationPct: 0,
        status: 'safe',
        statusLabel: 'ضمن الحد',
      });
    }
  }

  const totalTypeBase = breakdown.byType.need + breakdown.byType.want + breakdown.byType.saving;
  const byType = {
    need: roundMoney(breakdown.byType.need, precision),
    want: roundMoney(breakdown.byType.want, precision),
    saving: roundMoney(breakdown.byType.saving, precision),
    needPct: totalTypeBase > 0 ? roundMoney((breakdown.byType.need / totalTypeBase) * 100, 1) : 0,
    wantPct: totalTypeBase > 0 ? roundMoney((breakdown.byType.want / totalTypeBase) * 100, 1) : 0,
    savingPct: totalTypeBase > 0 ? roundMoney((breakdown.byType.saving / totalTypeBase) * 100, 1) : 0,
  };

  const trendWindow = options.periodType === 'year' ? 'year' : '6m';
  const monthlySeries = computeMonthlySeries(
    { expenses, income, categories, budgets, goals, firstDayOfMonth: firstDay, now },
    anchorMonth,
    trendWindow
  ).points;

  const goalItems = buildGoalProgressData(goals);

  const alerts =
    options.periodType === 'month'
      ? evaluateCategoryBudgetAlerts({
          expenses,
          budgets,
          categories,
          firstDayOfMonth: firstDay,
          currency,
          settings: alertSettings,
          overrideMonth: anchorMonth,
          ignoreEnabledFlag: true,
        })
      : [];

  const expenseRows: ReportExpenseRow[] = expensesInRange
    .filter((e) => {
      const saving = isSavingExpense(e, categoryMap);
      return !e.isTransfer || saving;
    })
    .sort((a, b) => getExpenseDate(b).getTime() - getExpenseDate(a).getTime())
    .map((e) => {
      const d = getExpenseDate(e);
      const cat = categoryMap.get(e.categoryId);
      const acc = e.accountId ? accountMap.get(e.accountId) : undefined;
      const saving = isSavingExpense(e, categoryMap);
      return {
        id: e.id,
        dateIso: format(d, 'yyyy-MM-dd'),
        dateFormatted: format(d, 'dd/MM/yyyy'),
        categoryName: cat?.name || 'غير مصنّف',
        categoryColor: sanitizeHexColor(cat?.color, '#64748b'),
        note: (e.note || '').trim() || cat?.name || '-',
        accountName: acc?.name || 'غير محدد',
        paymentLabel: getPaymentMethodLabel(e.paymentMethod),
        kindLabel: saving ? 'ادخار' : 'مصروف',
        isSaving: saving,
        amount: roundMoney(Number(e.amount) || 0, precision),
      };
    });

  const incomeRows: ReportIncomeRow[] = [...incomeInRange]
    .sort((a, b) => getIncomeDate(b).getTime() - getIncomeDate(a).getTime())
    .map((i) => {
      const d = getIncomeDate(i);
      const acc = i.accountId ? accountMap.get(i.accountId) : undefined;
      return {
        id: i.id,
        dateIso: format(d, 'yyyy-MM-dd'),
        dateFormatted: format(d, 'dd/MM/yyyy'),
        source: (i.source || '').trim() || 'دخل',
        accountName: acc?.name || 'غير محدد',
        amount: roundMoney(Number(i.amount) || 0, precision),
      };
    });

  let healthReport: DetailedHealthReport | null = null;
  if (options.includeHealthScore) {
    try {
      healthReport = calculateDetailedHealthReport({
        income,
        expenses,
        budgets,
        accounts,
        categories,
        goals,
        recurringExpenses,
        currentMonth: anchorMonth,
        firstDayOfMonth: firstDay,
        currency,
      });
    } catch {
      healthReport = null;
    }
  }

  const rangeLabel = `${format(start, 'dd/MM/yyyy')} - ${format(end, 'dd/MM/yyyy')}`;
  const consumptionCount = expenseRows.filter((r) => !r.isSaving).length;
  const hasAnyActivity =
    totalIncome > 0 || totalExpense > 0 || totalDedicatedSavings > 0 || expenseRows.length > 0 || incomeRows.length > 0;

  return {
    title: options.reportTitle?.trim() || 'التقرير المالي والتحليلات الشهرية',
    subtitle: `ملخص المصاريف والدخل والادخار — ${periodLabel}`,
    userName: options.userName?.trim() || '',
    currency,
    precision,
    generatedAt: now,
    generatedAtLabel: format(now, 'dd/MM/yyyy • HH:mm'),
    periodLabel,
    rangeLabel,
    fileSlug,
    start,
    end,
    daysCount,
    options,
    kpis: {
      totalIncome,
      totalExpense,
      totalDedicatedSavings,
      netSavings,
      savingsRate,
      dailyAverageExpense,
      budgetLimit,
      budgetVariance,
      budgetUtilizationPct,
      expenseCount: consumptionCount,
      incomeCount: incomeRows.length,
      prevExpense,
      prevIncome,
      expenseDiffPct: safePercentChange(totalExpense, prevExpense),
      incomeDiffPct: safePercentChange(totalIncome, prevIncome),
    },
    byType,
    categories: categoryRows,
    monthlySeries,
    goals: goalItems,
    alerts,
    expenseRows,
    incomeRows,
    healthReport,
    hasAnyActivity,
  };
}

function makeFilename(report: BuiltFinancialReport, ext: 'pdf' | 'xlsx'): string {
  const safeSlug = report.fileSlug.replace(/[^a-zA-Z0-9_-]/g, '-');
  return `masarifi-report-${safeSlug}.${ext}`;
}

function autoFitColumns(rows: unknown[][], minWidth = 10, maxWidth = 38): { wch: number }[] {
  const colWidths: number[] = [];
  for (const row of rows) {
    row.forEach((cell, idx) => {
      const str = cell === null || cell === undefined ? '' : String(cell);
      // Arabic glyphs appear slightly wider in Excel default fonts
      const len = Math.ceil(str.length * 1.18) + 3;
      colWidths[idx] = Math.max(colWidths[idx] || minWidth, Math.min(maxWidth, len));
    });
  }
  return colWidths.map((wch) => ({ wch }));
}

function applyNumberFormats(
  sheet: Record<string, any>,
  rows: unknown[][],
  moneyCols: number[],
  percentCols: number[],
  moneyFormat: string,
  startRowIndex = 1
) {
  const moneySet = new Set(moneyCols);
  const pctSet = new Set(percentCols);
  for (let r = startRowIndex; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < row.length; c++) {
      if (typeof row[c] !== 'number') continue;
      if (!moneySet.has(c) && !pctSet.has(c)) continue;
      const colLetter = encodeCol(c);
      const ref = `${colLetter}${r + 1}`;
      if (sheet[ref]) {
        sheet[ref].z = moneySet.has(c) ? moneyFormat : '0.0%';
      }
    }
  }
}

function encodeCol(colIdx: number): string {
  let n = colIdx;
  let s = '';
  while (n >= 0) {
    s = String.fromCharCode((n % 26) + 65) + s;
    n = Math.floor(n / 26) - 1;
  }
  return s;
}

export async function generateReportExcel(report: BuiltFinancialReport): Promise<GeneratedExportFile> {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  wb.Props = {
    Title: report.title,
    Subject: report.periodLabel,
    Author: report.userName || 'محفظتي',
    CreatedDate: report.generatedAt,
  };
  wb.Workbook = { Views: [{ RTL: true }] };

  const moneyFmt = report.precision === 3 ? '#,##0.000' : '#,##0.00';

  const appendRtlSheet = (name: string, rows: unknown[][], moneyCols: number[] = [], pctCols: number[] = [], dataStartRow = 1) => {
    const safeRows = rows.map((row) =>
      row.map((cell) => (typeof cell === 'string' ? sanitizeSpreadsheetText(cell) : cell))
    );
    const ws = XLSX.utils.aoa_to_sheet(safeRows);
    ws['!cols'] = autoFitColumns(safeRows);
    (ws as Record<string, any>)['!views'] = [{ rightToLeft: true }];
    applyNumberFormats(ws as Record<string, any>, safeRows, moneyCols, pctCols, moneyFmt, dataStartRow);
    // Excel sheet names max 31 chars and cannot contain \ / ? * [ ] :
    const cleanName = name.replace(/[\\/?*[\]:]/g, '').slice(0, 31);
    XLSX.utils.book_append_sheet(wb, ws, cleanName);
  };

  // 1. Summary Sheet (always included so the workbook is never empty)
  const summaryRows: unknown[][] = [
    ['التقرير المالي', report.title, '', ''],
    ['الفترة', report.periodLabel, 'النطاق الزمني', report.rangeLabel],
    ['تاريخ التصدير', report.generatedAtLabel, 'العملة', report.currency],
    ...(report.userName ? [['المستخدم', report.userName, '', '']] : []),
    [],
    ['المؤشر الرئيسي', `القيمة (${report.currency})`, 'النسبة / التغيير', 'ملاحظات'],
    [
      'إجمالي الدخل',
      report.kpis.totalIncome,
      report.kpis.incomeDiffPct !== null ? report.kpis.incomeDiffPct / 100 : '-',
      `${report.kpis.incomeCount} عملية دخل`,
    ],
    [
      'إجمالي المصاريف الاستهلاكية',
      report.kpis.totalExpense,
      report.kpis.expenseDiffPct !== null ? report.kpis.expenseDiffPct / 100 : '-',
      `${report.kpis.expenseCount} عملية مصروف`,
    ],
    ['الادخار المخصص والأهداف', report.kpis.totalDedicatedSavings, '-', 'تحويلات ومبالغ ادخار'],
    [
      'صافي الرصيد (الدخل - المصاريف)',
      report.kpis.netSavings,
      report.kpis.savingsRate !== null ? report.kpis.savingsRate / 100 : '-',
      report.kpis.netSavings >= 0 ? 'فائض إيجابي' : 'عجز مالي',
    ],
    ['متوسط الصرف اليومي', report.kpis.dailyAverageExpense, '-', `خلال ${report.daysCount} يوم`],
  ];

  if (report.options.includeBudget && report.kpis.budgetLimit > 0) {
    summaryRows.push([
      'سقف الميزانية المحدد',
      report.kpis.budgetLimit,
      report.kpis.budgetUtilizationPct !== null ? report.kpis.budgetUtilizationPct / 100 : '-',
      report.kpis.budgetVariance !== null && report.kpis.budgetVariance >= 0
        ? `متبقي ${formatCurrency(report.kpis.budgetVariance, report.currency)}`
        : `تجاوز ${formatCurrency(Math.abs(report.kpis.budgetVariance || 0), report.currency)}`,
    ]);
  }

  summaryRows.push(
    [],
    ['توزيع الإنفاق (50/30/20)', `المبلغ (${report.currency})`, 'النسبة الفعلية', 'النسبة المرجعية'],
    ['الاحتياجات الأساسية', report.byType.need, report.byType.needPct / 100, '50%'],
    ['الرغبات والكماليات', report.byType.want, report.byType.wantPct / 100, '30%'],
    ['الادخار والأهداف', report.byType.saving, report.byType.savingPct / 100, '20%']
  );

  if (report.healthReport) {
    summaryRows.push(
      [],
      ['مؤشر الصحة المالية', 'النتيجة', 'التقييم', 'المعيار'],
      [
        'الدرجة الإجمالية',
        `${Math.round(report.healthReport.score)} / 100`,
        report.healthReport.grade,
        report.healthReport.gradeDescription,
      ],
      [
        report.healthReport.pillars.savingsRate.title,
        `${report.healthReport.pillars.savingsRate.score}/${report.healthReport.pillars.savingsRate.maxScore}`,
        report.healthReport.pillars.savingsRate.displayValue,
        report.healthReport.pillars.savingsRate.benchmark,
      ],
      [
        report.healthReport.pillars.budgetDiscipline.title,
        `${report.healthReport.pillars.budgetDiscipline.score}/${report.healthReport.pillars.budgetDiscipline.maxScore}`,
        report.healthReport.pillars.budgetDiscipline.displayValue,
        report.healthReport.pillars.budgetDiscipline.benchmark,
      ],
      [
        report.healthReport.pillars.emergencyRunway.title,
        `${report.healthReport.pillars.emergencyRunway.score}/${report.healthReport.pillars.emergencyRunway.maxScore}`,
        report.healthReport.pillars.emergencyRunway.displayValue,
        report.healthReport.pillars.emergencyRunway.benchmark,
      ],
      [
        report.healthReport.pillars.needsVsWants.title,
        `${report.healthReport.pillars.needsVsWants.score}/${report.healthReport.pillars.needsVsWants.maxScore}`,
        report.healthReport.pillars.needsVsWants.displayValue,
        report.healthReport.pillars.needsVsWants.benchmark,
      ]
    );
  }

  if (report.alerts.length > 0) {
    summaryRows.push([], ['تنبيهات الميزانية النشطة', `المصروف (${report.currency})`, 'النسبة', 'الحالة']);
    report.alerts.forEach((a) => {
      summaryRows.push([
        a.categoryName,
        roundMoney(a.spent, report.precision),
        roundMoney(a.percentage / 100, 4),
        a.severity === 'exceeded' ? 'تجاوز السقف' : `تجاوز ${a.thresholdPercent}%`,
      ]);
    });
  }

  appendRtlSheet('ملخص التقرير', summaryRows, [1], [2], 5);

  // 2. Categories & Budget Sheet
  if (report.options.includeCategories || report.options.includeBudget) {
    const catRows: unknown[][] = [
      [
        'الفئة',
        'التصنيف',
        'عدد العمليات',
        `المصروف (${report.currency})`,
        'الحصة من الصرف',
        `سقف الميزانية (${report.currency})`,
        `المتبقي / التجاوز (${report.currency})`,
        'نسبة الاستهلاك',
        'الحالة',
      ],
    ];
    report.categories.forEach((c) => {
      catRows.push([
        c.name,
        c.typeLabel,
        c.count,
        c.value,
        c.percent / 100,
        c.budgetLimit > 0 ? c.budgetLimit : 0,
        c.remaining !== null ? c.remaining : 0,
        c.utilizationPct !== null ? c.utilizationPct / 100 : 0,
        c.statusLabel,
      ]);
    });
    const totalCatLimit = roundMoney(
      report.categories.reduce((s, c) => s + (c.budgetLimit || 0), 0),
      report.precision
    );
    const totalCatCount = report.categories.reduce((s, c) => s + c.count, 0);
    catRows.push([
      'الإجمالي',
      '-',
      totalCatCount,
      report.kpis.totalExpense,
      report.kpis.totalExpense > 0 ? 1 : 0,
      totalCatLimit,
      totalCatLimit > 0 ? roundMoney(totalCatLimit - report.kpis.totalExpense, report.precision) : 0,
      totalCatLimit > 0 ? roundMoney(report.kpis.totalExpense / totalCatLimit, 4) : 0,
      '',
    ]);
    appendRtlSheet('المصاريف حسب الفئة', catRows, [3, 5, 6], [4, 7], 1);
  }

  // 3. Monthly Trend Sheet
  if (report.options.includeMonthlyTrend && report.monthlySeries.length > 0) {
    const trendRows: unknown[][] = [
      [
        'الشهر',
        `الدخل (${report.currency})`,
        `المصاريف (${report.currency})`,
        `الادخار المخصص (${report.currency})`,
        `صافي الرصيد (${report.currency})`,
        'معدل الادخار',
        `الميزانية (${report.currency})`,
        'عدد المصاريف',
        'تغير المصاريف شهرياً',
      ],
    ];
    report.monthlySeries.forEach((m) => {
      trendRows.push([
        m.fullLabel,
        roundMoney(m.income, report.precision),
        roundMoney(m.expense, report.precision),
        roundMoney(m.dedicatedSavings, report.precision),
        roundMoney(m.netSavings, report.precision),
        m.savingsRate !== null ? roundMoney(m.savingsRate / 100, 4) : 0,
        roundMoney(m.budgetLimit, report.precision),
        m.expenseCount,
        m.expenseMoM !== null ? roundMoney(m.expenseMoM / 100, 4) : '-',
      ]);
    });
    const sumInc = roundMoney(report.monthlySeries.reduce((s, m) => s + m.income, 0), report.precision);
    const sumExp = roundMoney(report.monthlySeries.reduce((s, m) => s + m.expense, 0), report.precision);
    const sumDed = roundMoney(report.monthlySeries.reduce((s, m) => s + m.dedicatedSavings, 0), report.precision);
    const sumNet = roundMoney(sumInc - sumExp, report.precision);
    trendRows.push([
      'الإجمالي',
      sumInc,
      sumExp,
      sumDed,
      sumNet,
      sumInc > 0 ? roundMoney(sumNet / sumInc, 4) : 0,
      roundMoney(report.monthlySeries.reduce((s, m) => s + m.budgetLimit, 0), report.precision),
      report.monthlySeries.reduce((s, m) => s + m.expenseCount, 0),
      '-',
    ]);
    appendRtlSheet('التحليل الشهري', trendRows, [1, 2, 3, 4, 6], [5, 8], 1);
  }

  // 4. Goals Sheet
  if (report.options.includeGoals && report.goals.length > 0) {
    const goalRows: unknown[][] = [
      [
        'الهدف',
        `المبلغ المدخر (${report.currency})`,
        `المبلغ المستهدف (${report.currency})`,
        `المتبقي (${report.currency})`,
        'نسبة الإنجاز',
        `الهدف الشهري (${report.currency})`,
        'الحالة',
      ],
    ];
    report.goals.forEach((g) => {
      goalRows.push([
        g.name,
        roundMoney(g.current, report.precision),
        roundMoney(g.target, report.precision),
        roundMoney(g.remaining, report.precision),
        g.percent / 100,
        roundMoney(g.monthlyTarget, report.precision),
        g.isCompleted ? 'مكتمل' : 'قيد التقدم',
      ]);
    });
    appendRtlSheet('أهداف الادخار', goalRows, [1, 2, 3, 5], [4], 1);
  }

  // 5. Expenses Log Sheet
  if (report.options.includeTransactions) {
    const expRows: unknown[][] = [
      ['التاريخ', 'الفئة', 'البيان / الملاحظة', 'النوع', 'الحساب', 'طريقة الدفع', `المبلغ (${report.currency})`],
    ];
    report.expenseRows.forEach((r) => {
      expRows.push([r.dateIso, r.categoryName, r.note, r.kindLabel, r.accountName, r.paymentLabel, r.amount]);
    });
    const totalAllExp = roundMoney(report.expenseRows.reduce((s, r) => s + r.amount, 0), report.precision);
    expRows.push(['الإجمالي', `${report.expenseRows.length} عملية`, '', '', '', '', totalAllExp]);
    appendRtlSheet('سجل المصاريف', expRows, [6], [], 1);
  }

  // 6. Income Log Sheet
  if (report.options.includeIncome) {
    const incRows: unknown[][] = [['التاريخ', 'المصدر', 'الحساب', `المبلغ (${report.currency})`]];
    report.incomeRows.forEach((r) => {
      incRows.push([r.dateIso, r.source, r.accountName, r.amount]);
    });
    incRows.push(['الإجمالي', `${report.incomeRows.length} عملية`, '', report.kpis.totalIncome]);
    appendRtlSheet('سجل الدخل', incRows, [3], [], 1);
  }

  const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const filename = makeFilename(report, 'xlsx');
  const blob = new Blob([buffer], { type: mime });
  const file = new File([blob], filename, { type: mime });
  return { blob, filename, file };
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function canBrowserShareFiles(mimeType: string): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
    return false;
  }
  try {
    const probe = new File(['x'], 'report', { type: mimeType });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

export async function shareOrDownloadReportFile(
  exported: GeneratedExportFile,
  title: string,
  text: string
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  if (canBrowserShareFiles(exported.file.type)) {
    try {
      await navigator.share({
        title,
        text,
        files: [exported.file],
      });
      return 'shared';
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        return 'cancelled';
      }
      // Fall through to download
    }
  }
  triggerBlobDownload(exported.blob, exported.filename);
  return 'downloaded';
}

export function buildShareableTextSummary(report: BuiltFinancialReport): string {
  const { kpis, currency } = report;
  const lines: string[] = [
    `📊 ${report.title} (${report.periodLabel})`,
    `📅 الفترة: ${report.rangeLabel}`,
    '',
    `• إجمالي الدخل: ${formatCurrency(kpis.totalIncome, currency)}`,
    `• إجمالي المصاريف: ${formatCurrency(kpis.totalExpense, currency)}`,
  ];

  if (kpis.totalDedicatedSavings > 0) {
    lines.push(`• الادخار المخصص: ${formatCurrency(kpis.totalDedicatedSavings, currency)}`);
  }

  lines.push(
    `• صافي الرصيد: ${formatCurrency(kpis.netSavings, currency)}${
      kpis.savingsRate !== null ? ` (معدل الادخار ${kpis.savingsRate}%)` : ''
    }`,
    `• متوسط الصرف اليومي: ${formatCurrency(kpis.dailyAverageExpense, currency)}`
  );

  if (kpis.budgetLimit > 0 && kpis.budgetUtilizationPct !== null) {
    lines.push(
      `• الميزانية: ${formatCurrency(kpis.budgetLimit, currency)} (المستهلك ${kpis.budgetUtilizationPct}%)`
    );
  }

  const topCategories = report.categories.filter((c) => c.value > 0).slice(0, 5);
  if (topCategories.length > 0) {
    lines.push('', 'أعلى الفئات إنفاقاً:');
    topCategories.forEach((c, idx) => {
      lines.push(`${idx + 1}. ${c.name}: ${formatCurrency(c.value, currency)} (${Math.round(c.percent)}%)`);
    });
  }

  if (report.alerts.length > 0) {
    lines.push('', `⚠️ تنبيهات الميزانية (${report.alerts.length}):`);
    report.alerts.slice(0, 3).forEach((a) => {
      lines.push(`- ${a.categoryName}: ${Math.round(a.percentage)}%`);
    });
  }

  return lines.join('\n');
}
