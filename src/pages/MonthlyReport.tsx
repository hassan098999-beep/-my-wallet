import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { addMonths, differenceInDays, format, startOfDay, subMonths } from 'date-fns';
import { ar } from 'date-fns/locale';
import { motion } from 'motion/react';
import {
  ChevronRight,
  ChevronLeft,
  Download,
  ShoppingBag,
  Home,
  HeartPulse,
  Car,
  Coffee,
  TrendingDown,
  TrendingUp,
  ArrowDownLeft,
  ArrowUpRight,
  Plus,
  Receipt,
  Target,
  Repeat,
  HandCoins,
  Lightbulb,
  Activity,
  RotateCcw,
} from 'lucide-react';

import { useAppContext } from '../store/AppContext';
import { Category, Expense } from '../types';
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
  isSavingExpense,
  parseMonthKey,
} from '../utils/monthlyAnalytics';
import { calculateSmartFinancialHealth } from '../utils/smartFinancialHealth';

import PageHeader from '../components/ui/PageHeader';
import { DynamicIcon } from '../components/DynamicIcon';
import { ExportReportModal } from '../components/ExportReportModal';

const STORAGE_MONTH_KEY = 'masarifi_monthly_report_month';

type PillarId = 'food' | 'housing' | 'transport' | 'health' | 'lifestyle';

interface SpendingPillar {
  id: PillarId;
  title: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  iconBgClass: string;
  barClass: string;
  spent: number;
  budgeted: number;
  sharePercent: number;
  categories: CategoryBreakdownItem[];
}

const PILLAR_DEFS: {
  id: PillarId;
  title: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  iconBgClass: string;
  barClass: string;
}[] = [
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
  if (
    /سكن|كراء|إيجار|ايجار|منزل|بيت|فاتور|فواتير|كهرباء|ماء|غاز|انترنت|أنترنات|إنترنت|اتصال|هاتف|housing|rent|bill|utilit|steg|sonede/.test(
      n
    )
  ) {
    return 'housing';
  }
  if (
    /صحة|صحه|طبيب|تداوي|دواء|صيدلي|علاج|مستشفى|فحص|أسنان|اسنان|health|doctor|pharmacy|medical/.test(
      n
    )
  ) {
    return 'health';
  }
  if (
    /نقل|مواصلات|سيار|وقود|بنزين|تاكسي|حافل|قطار|مترو|صيانة سيارة|transport|car|fuel|taxi|uber/.test(
      n
    )
  ) {
    return 'transport';
  }
  if (
    /قفة|سوق|تموين|بقال|خضار|غلال|فاكه|لحوم|لحم|مؤون|أكل|اكل|طعام|غذاء|سوبر|مغاز|مخبز|مرشي|grocery|food|market|supermarket/.test(
      n
    )
  ) {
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
    const saved = safeStorage.getItem(STORAGE_MONTH_KEY);
    return saved || currentMonthKey;
  });
  const [txSort, setTxSort] = useState<'recent' | 'largest'>('recent');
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
  const netSavings = totalIncome - totalConsumption;
  const savingsRate =
    totalIncome > 0 ? Math.round((netSavings / totalIncome) * 100) : null;

  const expenseChangePct = useMemo(() => {
    if (prevBreakdown.totalConsumption <= 0 || totalConsumption <= 0) return null;
    return Math.round(
      ((totalConsumption - prevBreakdown.totalConsumption) / prevBreakdown.totalConsumption) * 100
    );
  }, [totalConsumption, prevBreakdown.totalConsumption]);

  const budgetLimit = useMemo(() => {
    if (!currentBudget) return 0;
    if (typeof currentBudget.totalLimit === 'number' && currentBudget.totalLimit > 0) {
      return currentBudget.totalLimit;
    }
    if (typeof currentBudget.amount === 'number' && currentBudget.amount > 0) {
      return currentBudget.amount;
    }
    if (currentBudget.categoryBudgets) {
      return Object.values(currentBudget.categoryBudgets).reduce(
        (sum, v) => sum + (Number(v) || 0),
        0
      );
    }
    return 0;
  }, [currentBudget]);

  const budgetUsagePct =
    budgetLimit > 0 ? Math.round((totalConsumption / budgetLimit) * 100) : null;

  const elapsedDays = useMemo(() => {
    const totalDays = Math.max(1, differenceInDays(monthEnd, monthStart) + 1);
    const today = startOfDay(new Date());
    if (today < startOfDay(monthStart)) return 1;
    if (today > startOfDay(monthEnd)) return totalDays;
    return Math.max(1, differenceInDays(today, startOfDay(monthStart)) + 1);
  }, [monthStart, monthEnd]);

  const dailyAverage = totalConsumption / elapsedDays;

  // Smart Financial Health report for the selected month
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

  // Neutral grouped living pillars (only active groups rendered)
  const activePillars = useMemo<SpendingPillar[]>(() => {
    const grouped = new Map<PillarId, CategoryBreakdownItem[]>();
    const budgetByPillar = new Map<PillarId, number>();

    for (const def of PILLAR_DEFS) {
      grouped.set(def.id, []);
      budgetByPillar.set(def.id, 0);
    }

    for (const item of breakdown.items) {
      const pid = classifyCategoryPillar(item.name);
      grouped.get(pid)!.push(item);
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
      const items = (grouped.get(def.id) || []).sort((a, b) => b.value - a.value);
      const spent = items.reduce((sum, it) => sum + it.value, 0);
      const budgeted = budgetByPillar.get(def.id) || 0;
      const sharePercent =
        totalConsumption > 0 ? Math.round((spent / totalConsumption) * 100) : 0;
      return {
        ...def,
        spent,
        budgeted,
        sharePercent,
        categories: items,
      };
    })
      .filter((p) => p.spent > 0 || p.budgeted > 0)
      .sort((a, b) => b.spent - a.spent);
  }, [breakdown.items, currentBudget, categoryMap, totalConsumption]);

  // Consumption transactions in selected month
  const consumptionTransactions = useMemo<Expense[]>(() => {
    const list = monthExpenses.filter(
      (e) => !e.isTransfer && !isSavingExpense(e, categoryMap) && (Number(e.amount) || 0) > 0
    );
    if (txSort === 'largest') {
      return [...list].sort((a, b) => (Number(b.amount) || 0) - (Number(a.amount) || 0)).slice(0, 5);
    }
    return [...list]
      .sort((a, b) => getExpenseDate(b).getTime() - getExpenseDate(a).getTime())
      .slice(0, 5);
  }, [monthExpenses, categoryMap, txSort]);

  // 50/30/20 proportions
  const { need, want, saving } = breakdown.byType;
  const typeTotal = need + want + saving;
  const needPct = typeTotal > 0 ? Math.round((need / typeTotal) * 100) : 0;
  const wantPct = typeTotal > 0 ? Math.round((want / typeTotal) * 100) : 0;
  const savingPct = typeTotal > 0 ? Math.max(0, 100 - needPct - wantPct) : 0;

  // Active savings goals (up to 3)
  const visibleGoals = useMemo(
    () =>
      goals
        .filter((g) => (Number(g.targetAmount) || 0) > 0)
        .sort((a, b) => {
          const pctA = (a.currentAmount || 0) / a.targetAmount;
          const pctB = (b.currentAmount || 0) / b.targetAmount;
          if (pctA >= 1 && pctB < 1) return 1;
          if (pctB >= 1 && pctA < 1) return -1;
          return pctB - pctA;
        })
        .slice(0, 3),
    [goals]
  );

  const formattedMonthLabel = useMemo(
    () => format(parseMonthKey(selectedMonth), 'MMMM yyyy', { locale: ar }),
    [selectedMonth]
  );

  const rangeLabel = useMemo(
    () =>
      `${format(monthStart, 'd MMM', { locale: ar })} – ${format(monthEnd, 'd MMM', { locale: ar })}`,
    [monthStart, monthEnd]
  );

  const hasAnyData = totalIncome > 0 || totalConsumption > 0 || activePillars.length > 0;
  const topTip = healthReport.instantTips[0];

  const handleOpenAddExpense = () => {
    hapticFeedback('light');
    setEditingExpense(null);
    setIsAddModalOpen(true);
  };

  const handleEditExpense = (exp: Expense) => {
    hapticFeedback('light');
    setEditingExpense(exp);
    setIsAddModalOpen(true);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className="space-y-5 pb-24 w-full max-w-7xl mx-auto font-tajawal text-right"
      dir="rtl"
    >
      {/* Header & Controls */}
      <PageHeader
        title="التقرير الشهري"
        subtitle={`${formattedMonthLabel} (${rangeLabel}) • ملخص مبسّط للدخل والمصاريف وأهم المحاور`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-1 rounded-2xl">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="الشهر السابق"
                title="الشهر السابق"
                className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <ChevronRight size={17} />
              </button>
              <span className="px-2.5 text-xs font-extrabold text-slate-800 dark:text-white min-w-[108px] text-center">
                {formattedMonthLabel}
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="الشهر التالي"
                title="الشهر التالي"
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
              className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-xs font-extrabold shadow-xs shadow-emerald-600/20 transition-all cursor-pointer"
            >
              <Download size={15} />
              <span>تصدير التقرير</span>
            </button>
          </div>
        }
      />

      {/* 1. Unified Monthly Snapshot Card */}
      <section className="rounded-3xl bg-gradient-to-bl from-slate-900 via-slate-900 to-emerald-950 text-white p-5 sm:p-6 border border-slate-800/90 shadow-lg shadow-slate-900/10 dark:shadow-black/30 space-y-5 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -left-20 w-60 h-60 rounded-full bg-emerald-500/12 blur-3xl"
        />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="text-sm font-black text-white">ملخص {formattedMonthLabel}</span>
            {expenseChangePct !== null && (
              <span
                className={cn(
                  'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border',
                  expenseChangePct <= 0
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                    : 'bg-rose-500/15 text-rose-300 border-rose-400/25'
                )}
              >
                {expenseChangePct <= 0 ? <TrendingDown size={12} /> : <TrendingUp size={12} />}
                <span>
                  {expenseChangePct === 0
                    ? 'نفس مستوى الشهر السابق'
                    : expenseChangePct < 0
                    ? `أقل بـ ${Math.abs(expenseChangePct)}% عن الشهر السابق`
                    : `أعلى بـ ${expenseChangePct}% عن الشهر السابق`}
                </span>
              </span>
            )}
          </div>

          <Link
            to="/financial-health"
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-white/[0.07] hover:bg-white/[0.13] border border-white/10 text-xs font-extrabold text-white transition-colors"
          >
            <Activity size={14} className="text-emerald-300" />
            <span>الصحة المالية:</span>
            <span className="font-mono tabular-nums text-emerald-300" dir="ltr">
              {healthReport.score}/100
            </span>
            <span className="text-[11px] text-slate-300 font-bold">
              ({healthReport.gradeMeta.grade})
            </span>
            <ChevronLeft size={13} className="text-slate-400" />
          </Link>
        </div>

        <div className="relative z-10 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Link
            to="/income"
            className="rounded-2xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 p-3.5 transition-colors"
          >
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
              <span>إجمالي الدخل</span>
              <ArrowDownLeft size={14} className="text-emerald-400" />
            </div>
            <p className="mt-1.5 text-base sm:text-lg font-black font-mono tabular-nums text-emerald-300 truncate" dir="ltr">
              {formatCurrency(totalIncome, currency)}
            </p>
          </Link>

          <Link
            to="/transactions"
            className="rounded-2xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 p-3.5 transition-colors"
          >
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
              <span>إجمالي المصاريف</span>
              <ArrowUpRight size={14} className="text-rose-400" />
            </div>
            <p className="mt-1.5 text-base sm:text-lg font-black font-mono tabular-nums text-rose-300 truncate" dir="ltr">
              {formatCurrency(totalConsumption, currency)}
            </p>
          </Link>

          <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-3.5">
            <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-slate-300">
              <span>الصافي الشهري</span>
              {savingsRate !== null && (
                <span className="font-mono tabular-nums text-[10px] text-slate-300" dir="ltr">
                  {savingsRate}%
                </span>
              )}
            </div>
            <p
              className={cn(
                'mt-1.5 text-base sm:text-lg font-black font-mono tabular-nums truncate',
                netSavings >= 0 ? 'text-white' : 'text-rose-300'
              )}
              dir="ltr"
            >
              {`${netSavings > 0 ? '+' : ''}${formatCurrency(netSavings, currency)}`}
            </p>
          </div>

          <Link
            to="/budget"
            className="rounded-2xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 p-3.5 transition-colors"
          >
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
              <span>{budgetUsagePct !== null ? 'استهلاك الميزانية' : 'المعدل اليومي'}</span>
              <ChevronLeft size={13} className="text-slate-400" />
            </div>
            {budgetUsagePct !== null ? (
              <div className="mt-1.5 flex items-baseline gap-2">
                <span
                  className={cn(
                    'text-base sm:text-lg font-black font-mono tabular-nums',
                    budgetUsagePct > 100
                      ? 'text-rose-300'
                      : budgetUsagePct >= 80
                      ? 'text-amber-300'
                      : 'text-emerald-300'
                  )}
                  dir="ltr"
                >
                  {budgetUsagePct}%
                </span>
                <span className="text-[10px] font-bold text-slate-400 font-mono truncate" dir="ltr">
                  / {formatCurrency(budgetLimit, currency)}
                </span>
              </div>
            ) : (
              <p className="mt-1.5 text-base sm:text-lg font-black font-mono tabular-nums text-white truncate" dir="ltr">
                {formatCurrency(dailyAverage, currency)}
              </p>
            )}
          </Link>
        </div>

        {typeTotal > 0 && (
          <div className="relative z-10 space-y-2 pt-1 border-t border-white/10">
            <div className="h-2 w-full rounded-full overflow-hidden flex bg-white/10 gap-0.5">
              {needPct > 0 && <div className="bg-emerald-400 h-full" style={{ width: `${needPct}%` }} />}
              {wantPct > 0 && <div className="bg-amber-400 h-full" style={{ width: `${wantPct}%` }} />}
              {savingPct > 0 && <div className="bg-sky-400 h-full" style={{ width: `${savingPct}%` }} />}
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] font-bold text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                ضروريات {needPct}%
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                كماليات {wantPct}%
              </span>
              {savingPct > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-sky-400" />
                  ادخار {savingPct}%
                </span>
              )}
            </div>
          </div>
        )}
      </section>

      {!hasAnyData ? (
        <section className="card rounded-3xl py-12 px-6 flex flex-col items-center justify-center text-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-3">
            <Receipt size={22} />
          </div>
          <h2 className="text-base font-black text-slate-900 dark:text-white">
            لا توجد بيانات مسجلة لشهر {formattedMonthLabel}
          </h2>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1 max-w-sm leading-relaxed">
            ابدأ بتسجيل دخلك أو مصاريفك لهذا الشهر، أو انتقل لشهر آخر من الأعلى لعرض تقريره الكامل.
          </p>
          <div className="flex items-center gap-2.5 mt-5">
            <button
              type="button"
              onClick={handleOpenAddExpense}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors cursor-pointer"
            >
              <Plus size={15} />
              <span>إضافة مصروف</span>
            </button>
            <Link
              to="/income"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-extrabold hover:border-emerald-400/60 transition-colors"
            >
              <span>تسجيل دخل</span>
            </Link>
          </div>
        </section>
      ) : (
        <>
          {/* 2. Active Spending Pillars */}
          {activePillars.length > 0 && (
            <section className="space-y-3" aria-label="محاور الصرف الرئيسية">
              <div className="flex items-center justify-between gap-2 px-1">
                <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                  أهم محاور الصرف
                </h2>
                <Link
                  to="/analytics"
                  className="inline-flex items-center gap-0.5 text-xs font-extrabold text-emerald-600 dark:text-emerald-400 hover:underline"
                >
                  <span>تحليل تفصيلي</span>
                  <ChevronLeft size={14} />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {activePillars.map((pillar) => {
                  const Icon = pillar.icon;
                  const hasBudget = pillar.budgeted > 0;
                  const capPct = hasBudget
                    ? Math.round((pillar.spent / pillar.budgeted) * 100)
                    : 0;
                  const barWidth = hasBudget
                    ? Math.min(100, capPct)
                    : Math.min(100, pillar.sharePercent);
                  const isOver = hasBudget && pillar.spent > pillar.budgeted;
                  const isWarn = hasBudget && !isOver && capPct >= 80;

                  return (
                    <div key={pillar.id} className="card rounded-3xl flex flex-col justify-between gap-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={cn(
                              'w-9 h-9 rounded-2xl flex items-center justify-center shrink-0',
                              pillar.iconBgClass
                            )}
                          >
                            <Icon size={18} />
                          </span>
                          <div className="min-w-0">
                            <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
                              {pillar.title}
                            </h3>
                            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500">
                              {hasBudget
                                ? `${capPct}% من سقف ${formatCurrency(pillar.budgeted, currency)}`
                                : `${pillar.sharePercent}% من المصاريف`}
                            </p>
                          </div>
                        </div>

                        <span
                          className="text-sm font-black font-mono tabular-nums text-slate-900 dark:text-white shrink-0"
                          dir="ltr"
                        >
                          {formatCurrency(pillar.spent, currency)}
                        </span>
                      </div>

                      <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={cn(
                            'h-full rounded-full transition-all duration-500',
                            isOver ? 'bg-rose-500' : isWarn ? 'bg-amber-500' : pillar.barClass
                          )}
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>

                      {pillar.categories.length > 0 && (
                        <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                          {pillar.categories.slice(0, 3).map((cat) => (
                            <div
                              key={cat.id}
                              className="flex items-center justify-between gap-2 text-[11px]"
                            >
                              <span className="inline-flex items-center gap-1.5 font-bold text-slate-600 dark:text-slate-300 truncate">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: cat.color }}
                                />
                                <span className="truncate">{cat.name}</span>
                              </span>
                              <span
                                className="font-mono tabular-nums font-extrabold text-slate-800 dark:text-slate-200 shrink-0"
                                dir="ltr"
                              >
                                {formatCurrency(cat.value, currency)}
                              </span>
                            </div>
                          ))}
                          {pillar.categories.length > 3 && (
                            <p className="text-[10px] font-bold text-slate-400">
                              +{pillar.categories.length - 3} فئات أخرى
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 3. Transactions Highlight + Goals & Commitments */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-5">
            {/* Key Transactions */}
            <div className="lg:col-span-7 card rounded-3xl flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                  أبرز مصاريف الشهر
                </h2>
                <div className="flex items-center gap-2">
                  <div className="inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70">
                    <button
                      type="button"
                      onClick={() => setTxSort('recent')}
                      className={cn(
                        'px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer',
                        txSort === 'recent'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                      )}
                    >
                      الأحدث
                    </button>
                    <button
                      type="button"
                      onClick={() => setTxSort('largest')}
                      className={cn(
                        'px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer',
                        txSort === 'largest'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                      )}
                    >
                      الأكبر
                    </button>
                  </div>

                  <Link
                    to="/transactions"
                    className="inline-flex items-center gap-0.5 text-xs font-extrabold text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap"
                  >
                    <span>عرض الكل</span>
                    <ChevronLeft size={14} />
                  </Link>
                </div>
              </div>

              {consumptionTransactions.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-8 px-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40">
                  <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    لا توجد مصاريف استهلاكية مسجلة في هذا الشهر.
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenAddExpense}
                    className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>إضافة مصروف</span>
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {consumptionTransactions.map((exp) => {
                    const cat = categoryMap.get(exp.categoryId);
                    const title = exp.note?.trim() || exp.subcategoryId?.trim() || cat?.name || 'مصروف';
                    const color = cat?.color || '#64748b';
                    return (
                      <button
                        key={exp.id}
                        type="button"
                        onClick={() => handleEditExpense(exp)}
                        className="w-full flex items-center justify-between gap-3 py-3 px-2 -mx-2 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors text-right cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
                            style={{ backgroundColor: `${color}18`, color }}
                          >
                            <DynamicIcon name={cat?.icon || 'Tag'} size={17} animate={false} />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                              {title}
                            </p>
                            <p className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 truncate mt-0.5">
                              {cat?.name || 'غير مصنّف'} •{' '}
                              {format(getExpenseDate(exp), 'd MMM', { locale: ar })}
                            </p>
                          </div>
                        </div>
                        <span
                          className="text-xs sm:text-sm font-black font-mono tabular-nums text-rose-600 dark:text-rose-400 shrink-0"
                          dir="ltr"
                        >
                          -{formatCurrency(exp.amount, currency)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Goals & Commitments */}
            <div className="lg:col-span-5 flex flex-col gap-4">
              <div className="card rounded-3xl space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <Target size={16} />
                    </span>
                    <h2 className="text-sm font-black text-slate-900 dark:text-white">
                      أهداف الادخار
                    </h2>
                  </div>
                  <Link
                    to="/savings"
                    className="inline-flex items-center gap-0.5 text-xs font-extrabold text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    <span>إدارة</span>
                    <ChevronLeft size={14} />
                  </Link>
                </div>

                {visibleGoals.length === 0 ? (
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 py-2">
                    لا توجد أهداف ادخار نشطة حالياً. يمكنك إضافة هدف مثل صندوق الطوارئ من صفحة الادخار.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {visibleGoals.map((goal) => {
                      const pct = Math.min(
                        100,
                        Math.round(((goal.currentAmount || 0) / goal.targetAmount) * 100)
                      );
                      return (
                        <div key={goal.id} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-extrabold text-slate-800 dark:text-slate-100 truncate">
                              {goal.name}
                            </span>
                            <span className="font-mono tabular-nums font-bold text-slate-500 dark:text-slate-400 shrink-0" dir="ltr">
                              {pct}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-amber-500 transition-all duration-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[10px] font-bold text-slate-400">
                            <span className="font-mono tabular-nums" dir="ltr">
                              {formatCurrency(goal.currentAmount || 0, currency)}
                            </span>
                            <span className="font-mono tabular-nums" dir="ltr">
                              {formatCurrency(goal.targetAmount, currency)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {(healthReport.metrics.monthlyCommitments > 0 ||
                healthReport.metrics.totalDebtOwed > 0) && (
                <div className="card rounded-3xl p-4 space-y-2">
                  {healthReport.metrics.monthlyCommitments > 0 && (
                    <Link
                      to="/recurring"
                      className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-xs"
                    >
                      <span className="inline-flex items-center gap-2 font-extrabold text-slate-800 dark:text-slate-100">
                        <Repeat size={14} className="text-indigo-600 dark:text-indigo-400" />
                        <span>الالتزامات الشهرية</span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-black text-slate-800 dark:text-slate-100">
                        <span className="font-mono tabular-nums" dir="ltr">
                          {formatCurrency(healthReport.metrics.monthlyCommitments, currency)}
                        </span>
                        <ChevronLeft size={13} className="text-slate-400" />
                      </span>
                    </Link>
                  )}

                  {healthReport.metrics.totalDebtOwed > 0 && (
                    <Link
                      to="/debts"
                      className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-xs"
                    >
                      <span className="inline-flex items-center gap-2 font-extrabold text-slate-800 dark:text-slate-100">
                        <HandCoins size={14} className="text-rose-600 dark:text-rose-400" />
                        <span>ديون مستحقة عليك</span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-black text-rose-600 dark:text-rose-400">
                        <span className="font-mono tabular-nums" dir="ltr">
                          {formatCurrency(healthReport.metrics.totalDebtOwed, currency)}
                        </span>
                        <ChevronLeft size={13} className="text-slate-400" />
                      </span>
                    </Link>
                  )}
                </div>
              )}

              {topTip && (
                <Link
                  to="/financial-health"
                  className="card-interactive rounded-3xl p-4 flex items-start gap-3 bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200/70 dark:border-emerald-900/50"
                >
                  <span className="w-9 h-9 rounded-2xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                    <Lightbulb size={17} />
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <span className="block text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
                      ملاحظة ذكية لهذا الشهر
                    </span>
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white leading-snug">
                      {topTip.title}
                    </p>
                  </div>
                  <ChevronLeft size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-1" />
                </Link>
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
