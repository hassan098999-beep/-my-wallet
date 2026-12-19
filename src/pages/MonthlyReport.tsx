import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { addMonths, differenceInDays, format, startOfDay, subMonths } from 'date-fns';
import { ar } from 'date-fns/locale';
import { motion } from 'motion/react';
import {
  Activity,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Car,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Download,
  HeartPulse,
  Home,
  Lightbulb,
  Plus,
  Receipt,
  Repeat,
  RotateCcw,
  ShoppingBag,
  Target,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';

import { useAppContext } from '../store/AppContext';
import { Category } from '../types';
import {
  cn,
  formatCurrency,
  getBudgetMonth,
  getBudgetRange,
  hapticFeedback,
  safeStorage,
} from '../utils';
import {
  buildCategoryBreakdown,
  CategoryBreakdownItem,
  getExpenseDate,
  getIncomeDate,
  parseMonthKey,
} from '../utils/monthlyAnalytics';
import { calculateSmartFinancialHealth } from '../utils/smartFinancialHealth';

import PageHeader from '../components/ui/PageHeader';
import { DynamicIcon } from '../components/DynamicIcon';
import { ExportReportModal } from '../components/ExportReportModal';

const STORAGE_MONTH_KEY = 'masarifi_monthly_report_month';

type PillarId = 'food' | 'housing' | 'transport' | 'health' | 'lifestyle';

interface PillarSummary {
  id: PillarId;
  title: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  iconBgClass: string;
  barClass: string;
  spent: number;
  budgeted: number;
  sharePercent: number;
}

const PILLAR_DEFS: Omit<PillarSummary, 'spent' | 'budgeted' | 'sharePercent'>[] = [
  {
    id: 'food',
    title: 'الغذاء والتموين',
    icon: ShoppingBag,
    iconBgClass: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400',
    barClass: 'bg-emerald-500',
  },
  {
    id: 'housing',
    title: 'السكن والفواتير',
    icon: Home,
    iconBgClass: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400',
    barClass: 'bg-indigo-500',
  },
  {
    id: 'transport',
    title: 'النقل والمواصلات',
    icon: Car,
    iconBgClass: 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400',
    barClass: 'bg-sky-500',
  },
  {
    id: 'health',
    title: 'الصحة والعناية',
    icon: HeartPulse,
    iconBgClass: 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400',
    barClass: 'bg-rose-500',
  },
  {
    id: 'lifestyle',
    title: 'نمط الحياة ومصاريف أخرى',
    icon: Coffee,
    iconBgClass: 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400',
    barClass: 'bg-amber-500',
  },
];

function classifyCategoryPillar(name: string): PillarId {
  const n = name.toLowerCase();
  if (/سكن|كراء|إيجار|ايجار|منزل|بيت|فاتور|فواتير|كهرباء|ماء|غاز|انترنت|أنترنات|إنترنت|اتصال|هاتف|housing|rent|bill|utilit|steg|sonede/.test(n)) {
    return 'housing';
  }
  if (/صحة|صحه|طبيب|تداوي|دواء|صيدلي|علاج|مستشفى|فحص|أسنان|اسنان|health|doctor|pharmacy|medical/.test(n)) {
    return 'health';
  }
  if (/نقل|مواصلات|سيار|وقود|بنزين|تاكسي|حافل|قطار|مترو|صيانة سيارة|transport|car|fuel|taxi|uber/.test(n)) {
    return 'transport';
  }
  if (/قفة|سوق|تموين|بقال|خضار|غلال|فاكه|لحوم|لحم|مؤون|أكل|اكل|طعام|غذاء|سوبر|مغاز|مخبز|مرشي|grocery|food|market|supermarket/.test(n)) {
    return 'food';
  }
  return 'lifestyle';
}

export const MonthlyReport: React.FC = () => {
  const {
    expenses,
    income = [],
    categories,
    accounts,
    budgets = [],
    goals = [],
    debts = [],
    gamaeyaList = [],
    recurringExpenses = [],
    firstDayOfMonth,
    dailyBudget,
    currency,
    setIsAddModalOpen,
    setEditingExpense,
  } = useAppContext();

  const effectiveFirstDay = firstDayOfMonth || 1;
  const currentMonthKey = useMemo(
    () => getBudgetMonth(new Date(), effectiveFirstDay),
    [effectiveFirstDay]
  );

  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    return safeStorage.getItem(STORAGE_MONTH_KEY) || currentMonthKey;
  });
  const [isExportOpen, setIsExportOpen] = useState(false);

  const updateMonth = (nextMonth: string) => {
    hapticFeedback('light');
    setSelectedMonth(nextMonth);
    safeStorage.setItem(STORAGE_MONTH_KEY, nextMonth);
  };

  const shiftMonth = (delta: number) => {
    const base = parseMonthKey(selectedMonth);
    const next = delta > 0 ? addMonths(base, delta) : subMonths(base, Math.abs(delta));
    updateMonth(format(next, 'yyyy-MM'));
  };

  const isCurrentMonth = selectedMonth === currentMonthKey;

  const { start: monthStart, end: monthEnd } = useMemo(
    () => getBudgetRange(selectedMonth, effectiveFirstDay),
    [selectedMonth, effectiveFirstDay]
  );
  const prevMonthKey = useMemo(
    () => format(subMonths(parseMonthKey(selectedMonth), 1), 'yyyy-MM'),
    [selectedMonth]
  );
  const { start: prevStart, end: prevEnd } = useMemo(
    () => getBudgetRange(prevMonthKey, effectiveFirstDay),
    [prevMonthKey, effectiveFirstDay]
  );

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const currentBudget = useMemo(
    () => budgets.find((b) => b.month === selectedMonth),
    [budgets, selectedMonth]
  );

  const monthExpenses = useMemo(
    () =>
      expenses.filter((e) => {
        const d = getExpenseDate(e);
        return d >= monthStart && d <= monthEnd;
      }),
    [expenses, monthStart, monthEnd]
  );

  const prevMonthExpenses = useMemo(
    () =>
      expenses.filter((e) => {
        const d = getExpenseDate(e);
        return d >= prevStart && d <= prevEnd;
      }),
    [expenses, prevStart, prevEnd]
  );

  const breakdown = useMemo(
    () => buildCategoryBreakdown(monthExpenses, categories, currentBudget),
    [monthExpenses, categories, currentBudget]
  );
  const prevBreakdown = useMemo(
    () => buildCategoryBreakdown(prevMonthExpenses, categories),
    [prevMonthExpenses, categories]
  );

  const totalIncome = useMemo(
    () =>
      income
        .filter((i) => {
          if (i.isTransfer) return false;
          const d = getIncomeDate(i);
          return d >= monthStart && d <= monthEnd;
        })
        .reduce((sum, i) => sum + (Number(i.amount) || 0), 0),
    [income, monthStart, monthEnd]
  );

  const totalConsumption = breakdown.totalConsumption;
  const netBalance = totalIncome - totalConsumption;
  const savingsRate =
    totalIncome > 0 ? Math.round((netBalance / totalIncome) * 100) : null;

  const expenseChangePct = useMemo(() => {
    if (prevBreakdown.totalConsumption <= 0 || totalConsumption <= 0) return null;
    return Math.round(
      ((totalConsumption - prevBreakdown.totalConsumption) / prevBreakdown.totalConsumption) * 100
    );
  }, [totalConsumption, prevBreakdown.totalConsumption]);

  const elapsedDays = useMemo(() => {
    const totalDays = Math.max(1, differenceInDays(monthEnd, monthStart) + 1);
    const today = startOfDay(new Date());
    if (today < startOfDay(monthStart)) return 1;
    if (today > startOfDay(monthEnd)) return totalDays;
    return Math.max(1, differenceInDays(today, startOfDay(monthStart)) + 1);
  }, [monthStart, monthEnd]);

  const dailyAverage = totalConsumption / elapsedDays;

  const healthReport = useMemo(
    () =>
      calculateSmartFinancialHealth({
        expenses,
        income,
        categories,
        accounts,
        budgets,
        goals,
        debts,
        gamaeyaList,
        recurringExpenses,
        selectedMonth,
        firstDayOfMonth: effectiveFirstDay,
        dailyBudget: dailyBudget || 35,
        currency,
      }),
    [
      expenses,
      income,
      categories,
      accounts,
      budgets,
      goals,
      debts,
      gamaeyaList,
      recurringExpenses,
      selectedMonth,
      effectiveFirstDay,
      dailyBudget,
      currency,
    ]
  );

  const activePillars = useMemo<PillarSummary[]>(() => {
    const spentByPillar = new Map<PillarId, number>();
    const budgetByPillar = new Map<PillarId, number>();
    for (const def of PILLAR_DEFS) {
      spentByPillar.set(def.id, 0);
      budgetByPillar.set(def.id, 0);
    }
    for (const item of breakdown.items) {
      const pid = classifyCategoryPillar(item.name);
      spentByPillar.set(pid, (spentByPillar.get(pid) || 0) + item.value);
    }
    if (currentBudget?.categoryBudgets) {
      for (const [catId, rawLim] of Object.entries(currentBudget.categoryBudgets)) {
        const lim = Number(rawLim) || 0;
        if (lim <= 0) continue;
        const cat = categoryMap.get(catId);
        if (cat?.type === 'saving') continue;
        const pid = classifyCategoryPillar(cat?.name || '');
        budgetByPillar.set(pid, (budgetByPillar.get(pid) || 0) + lim);
      }
    }

    return PILLAR_DEFS.map((def) => {
      const spent = spentByPillar.get(def.id) || 0;
      const budgeted = budgetByPillar.get(def.id) || 0;
      const sharePercent =
        totalConsumption > 0 ? Math.round((spent / totalConsumption) * 100) : 0;
      return { ...def, spent, budgeted, sharePercent };
    })
      .filter((p) => p.spent > 0 || p.budgeted > 0)
      .sort((a, b) => b.spent - a.spent);
  }, [breakdown.items, currentBudget, categoryMap, totalConsumption]);

  const topCategories = useMemo<CategoryBreakdownItem[]>(
    () => [...breakdown.items].sort((a, b) => b.value - a.value).slice(0, 4),
    [breakdown.items]
  );

  const totalGoalsSaved = useMemo(
    () => goals.reduce((sum, g) => sum + (Number(g.currentAmount) || 0), 0),
    [goals]
  );
  const totalGoalsTarget = useMemo(
    () => goals.reduce((sum, g) => sum + (Number(g.targetAmount) || 0), 0),
    [goals]
  );
  const goalsPct =
    totalGoalsTarget > 0 ? Math.min(100, Math.round((totalGoalsSaved / totalGoalsTarget) * 100)) : 0;

  const formattedMonthLabel = useMemo(
    () => format(parseMonthKey(selectedMonth), 'MMMM yyyy', { locale: ar }),
    [selectedMonth]
  );
  const rangeLabel = useMemo(
    () =>
      `${format(monthStart, 'd MMM', { locale: ar })} – ${format(monthEnd, 'd MMM', { locale: ar })}`,
    [monthStart, monthEnd]
  );

  const hasAnyData = totalIncome > 0 || totalConsumption > 0 || topCategories.length > 0;
  const topCategory = topCategories[0];
  const totalCommitments =
    (healthReport.metrics.monthlyCommitments || 0) + (healthReport.metrics.totalDebtOwed || 0);
  const topTip = healthReport.instantTips[0];

  const handleOpenAddExpense = () => {
    hapticFeedback('light');
    setEditingExpense(null);
    setIsAddModalOpen(true);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="space-y-4 pb-24 w-full max-w-5xl mx-auto font-tajawal text-right"
      dir="rtl"
    >
      {/* Compact Header with Month Switcher & Export */}
      <PageHeader
        title="ملخص الشهر"
        subtitle={`${formattedMonthLabel} • ${rangeLabel}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-1 rounded-2xl">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="الشهر السابق"
                className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <ChevronRight size={17} />
              </button>
              <span className="px-2 text-xs font-extrabold text-slate-800 dark:text-white min-w-[96px] text-center">
                {formattedMonthLabel}
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="الشهر التالي"
                className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <ChevronLeft size={17} />
              </button>
            </div>

            {!isCurrentMonth && (
              <button
                type="button"
                onClick={() => updateMonth(currentMonthKey)}
                className="inline-flex items-center gap-1.5 px-3 h-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-400/60 text-slate-700 dark:text-slate-200 text-xs font-extrabold transition-colors cursor-pointer"
              >
                <RotateCcw size={13} />
                <span>الحالي</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                hapticFeedback('light');
                setIsExportOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white text-xs font-extrabold transition-colors cursor-pointer"
            >
              <Download size={14} />
              <span>تصدير</span>
            </button>
          </div>
        }
      />

      {!hasAnyData ? (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/70 dark:border-slate-800 p-8 sm:p-10 text-center space-y-3">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center">
            <Receipt size={26} />
          </div>
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
            لا توجد عمليات مسجلة في {formattedMonthLabel}
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            أضف أول مصروف أو دخل لهذا الشهر ليظهر ملخصك المالي هنا فوراً.
          </p>
          <button
            type="button"
            onClick={handleOpenAddExpense}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-extrabold transition-colors cursor-pointer"
          >
            <Plus size={16} />
            <span>إضافة مصروف</span>
          </button>
        </div>
      ) : (
        <>
          {/* Hero Digest Card */}
          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  صافي الشهر (الدخل − المصاريف)
                </p>
                <div
                  dir="ltr"
                  className={cn(
                    'mt-1 text-2xl sm:text-3xl font-black font-mono tabular-nums',
                    netBalance >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  )}
                >
                  {netBalance >= 0 ? '+' : ''}
                  {formatCurrency(netBalance, currency)}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {savingsRate !== null && (
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold',
                      savingsRate >= 0
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                        : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                    )}
                  >
                    نسبة الادخار: <span dir="ltr" className="font-mono tabular-nums">{savingsRate}%</span>
                  </span>
                )}
                {expenseChangePct !== null && (
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold',
                      expenseChangePct <= 0
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                    )}
                  >
                    {expenseChangePct <= 0 ? (
                      <TrendingDown size={13} />
                    ) : (
                      <TrendingUp size={13} />
                    )}
                    <span dir="ltr" className="font-mono tabular-nums">
                      {expenseChangePct > 0 ? '+' : ''}
                      {expenseChangePct}%
                    </span>
                    <span>عن السابق</span>
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-900/50 p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                  <ArrowDownLeft size={14} />
                  <span>الدخل</span>
                </div>
                <p
                  dir="ltr"
                  className="mt-1 text-sm sm:text-base font-black font-mono tabular-nums text-emerald-900 dark:text-emerald-200 truncate"
                >
                  {formatCurrency(totalIncome, currency)}
                </p>
              </div>

              <div className="rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/60 dark:border-rose-900/50 p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                  <ArrowUpRight size={14} />
                  <span>المصروف</span>
                </div>
                <p
                  dir="ltr"
                  className="mt-1 text-sm sm:text-base font-black font-mono tabular-nums text-rose-900 dark:text-rose-200 truncate"
                >
                  {formatCurrency(totalConsumption, currency)}
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 p-3">
                <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  المعدل اليومي
                </div>
                <p
                  dir="ltr"
                  className="mt-1 text-sm sm:text-base font-black font-mono tabular-nums text-slate-900 dark:text-white truncate"
                >
                  {formatCurrency(dailyAverage, currency)}
                </p>
              </div>
            </div>
          </section>

          {/* 4-Card Snapshot Grid */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-1.5">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                أكبر فئة إنفاق
              </span>
              {topCategory ? (
                <>
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-white"
                      style={{ backgroundColor: topCategory.color || '#10b981' }}
                    >
                      <DynamicIcon name={topCategory.icon} size={14} />
                    </span>
                    <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                      {topCategory.name}
                    </span>
                  </div>
                  <p dir="ltr" className="text-xs font-mono font-bold tabular-nums text-slate-600 dark:text-slate-300">
                    {formatCurrency(topCategory.value, currency)} ({topCategory.percent}%)
                  </p>
                </>
              ) : (
                <p className="text-xs text-slate-400">لا توجد مصاريف</p>
              )}
            </div>

            <Link
              to="/recurring"
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 p-3.5 flex flex-col justify-between gap-1.5 transition-colors"
            >
              <div className="flex items-center justify-between text-indigo-600 dark:text-indigo-400">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  الالتزامات والديون
                </span>
                <Repeat size={14} />
              </div>
              <p dir="ltr" className="text-sm sm:text-base font-black font-mono tabular-nums text-slate-900 dark:text-white">
                {formatCurrency(totalCommitments, currency)}
              </p>
              <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 inline-flex items-center gap-1">
                <span>إدارة الفواتير</span>
                <ArrowLeft size={12} />
              </span>
            </Link>

            <Link
              to="/savings"
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700 p-3.5 flex flex-col justify-between gap-1.5 transition-colors"
            >
              <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  أهداف الادخار
                </span>
                <Target size={14} />
              </div>
              <p dir="ltr" className="text-sm sm:text-base font-black font-mono tabular-nums text-slate-900 dark:text-white">
                {formatCurrency(totalGoalsSaved, currency)}
              </p>
              <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                <span>تقدم {goalsPct}%</span>
                <ArrowLeft size={12} />
              </span>
            </Link>

            <Link
              to="/financial-health"
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 hover:border-sky-300 dark:hover:border-sky-700 p-3.5 flex flex-col justify-between gap-1.5 transition-colors"
            >
              <div className="flex items-center justify-between text-sky-600 dark:text-sky-400">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  الصحة المالية
                </span>
                <Activity size={14} />
              </div>
              <p dir="ltr" className="text-sm sm:text-base font-black font-mono tabular-nums text-slate-900 dark:text-white">
                {healthReport.score}/100 ({healthReport.gradeMeta.grade})
              </p>
              <span className="text-[11px] font-bold text-sky-600 dark:text-sky-400 inline-flex items-center gap-1">
                <span>فتح التقييم</span>
                <ArrowLeft size={12} />
              </span>
            </Link>
          </section>

          {/* Compact Breakdown: Pillars + Top Categories */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Spending Pillars */}
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-black text-slate-900 dark:text-white">
                  توزيع المصاريف حسب المحور
                </h2>
                <Link
                  to="/analytics"
                  className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
                >
                  <BarChart3 size={13} />
                  <span>تحليلات أعمق</span>
                </Link>
              </div>

              {activePillars.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">
                  لا توجد مصاريف مصنفة لهذا الشهر.
                </p>
              ) : (
                <div className="space-y-3">
                  {activePillars.map((pillar) => {
                    const Icon = pillar.icon;
                    const progressPct =
                      pillar.budgeted > 0
                        ? Math.min(100, Math.round((pillar.spent / pillar.budgeted) * 100))
                        : Math.min(100, pillar.sharePercent);
                    const isOverBudget = pillar.budgeted > 0 && pillar.spent > pillar.budgeted;
                    return (
                      <div key={pillar.id} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={cn(
                                'w-8 h-8 rounded-xl flex items-center justify-center shrink-0',
                                pillar.iconBgClass
                              )}
                            >
                              <Icon size={15} />
                            </span>
                            <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                              {pillar.title}
                            </span>
                          </div>
                          <div className="text-left shrink-0">
                            <span
                              dir="ltr"
                              className={cn(
                                'text-xs sm:text-sm font-black font-mono tabular-nums',
                                isOverBudget
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-slate-900 dark:text-white'
                              )}
                            >
                              {formatCurrency(pillar.spent, currency)}
                            </span>
                            <span className="mr-1.5 text-[11px] font-bold text-slate-400">
                              {pillar.budgeted > 0
                                ? `/ ${formatCurrency(pillar.budgeted, currency)}`
                                : `(${pillar.sharePercent}%)`}
                            </span>
                          </div>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all duration-300',
                              isOverBudget ? 'bg-rose-500' : pillar.barClass
                            )}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Top 4 Categories + Smart Tip */}
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-black text-slate-900 dark:text-white">
                    أعلى 4 فئات إنفاق
                  </h2>
                  <Link
                    to="/transactions"
                    className="text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 inline-flex items-center gap-1"
                  >
                    <span>كل العمليات</span>
                    <ArrowLeft size={13} />
                  </Link>
                </div>

                {topCategories.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">
                    لا توجد فئات نشطة بعد.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {topCategories.map((cat) => (
                      <div key={cat.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-white"
                            style={{ backgroundColor: cat.color || '#64748b' }}
                          >
                            <DynamicIcon name={cat.icon} size={15} />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                              {cat.name}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {cat.count} عملية • {cat.percent}%
                            </p>
                          </div>
                        </div>
                        <span
                          dir="ltr"
                          className="text-xs sm:text-sm font-black font-mono tabular-nums text-slate-900 dark:text-white shrink-0"
                        >
                          {formatCurrency(cat.value, currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {topTip && (
                <div className="rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/60 p-3 flex items-start gap-2.5">
                  <Lightbulb size={16} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-amber-900 dark:text-amber-200">
                      {topTip.title}
                    </p>
                    <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80 mt-0.5 leading-relaxed">
                      {topTip.description}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </section>
        </>
      )}

      <ExportReportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        initialMonth={selectedMonth}
        initialPeriodType="month"
        defaultTitle="التقرير الشهري"
      />
    </motion.div>
  );
};

export default MonthlyReport;
