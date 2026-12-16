import React, { useId, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  CalendarRange,
  CheckCircle2,
  GitCompareArrows,
  Layers,
  PiggyBank,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { format, subMonths, subYears } from 'date-fns';
import { Budget, Category, Expense, Goal, Income } from '../../types';
import { cn, formatCurrency, hapticFeedback } from '../../utils';
import {
  computeMonthComparison,
  formatCompactAxis,
  getAvailableComparisonMonths,
  parseMonthKey,
} from '../../utils/monthlyAnalytics';
import { AnalyticsTooltip, CHART_COLORS, ChartEmptyState } from './ChartPrimitives';

interface MonthlyComparisonSectionProps {
  expenses: Expense[];
  income: Income[];
  categories: Category[];
  budgets?: Budget[];
  goals?: Goal[];
  currency: string;
  selectedMonth: string; // YYYY-MM
  firstDayOfMonth?: number;
  onAddExpense?: () => void;
}

type CategoryFilter = 'all' | 'increased' | 'saved';
type RaceMetric = 'expense' | 'net';

function formatDeltaBadge(percent: number | null, diff: number): string {
  if (Math.abs(diff) < 0.001) return '0%';
  if (percent === null) return diff > 0 ? 'جديد' : '−100%';
  return `${percent > 0 ? '+' : ''}${percent.toFixed(1)}%`;
}

export const MonthlyComparisonSection: React.FC<MonthlyComparisonSectionProps> = React.memo(({
  expenses,
  income,
  categories,
  budgets = [],
  goals = [],
  currency,
  selectedMonth,
  firstDayOfMonth = 1,
  onAddExpense,
}) => {
  const uid = useId().replace(/:/g, '');

  const availableMonths = useMemo(
    () => getAvailableComparisonMonths(expenses, income, firstDayOfMonth, selectedMonth),
    [expenses, income, firstDayOfMonth, selectedMonth]
  );

  const defaultMonthB = useMemo(() => {
    const prev = format(subMonths(parseMonthKey(selectedMonth), 1), 'yyyy-MM');
    if (availableMonths.some((m) => m.monthKey === prev && m.hasData)) return prev;
    const otherWithData = availableMonths.find((m) => m.monthKey !== selectedMonth && m.hasData);
    return otherWithData?.monthKey || prev;
  }, [selectedMonth, availableMonths]);

  const [monthA, setMonthA] = useState<string>(selectedMonth);
  const [monthB, setMonthB] = useState<string>(defaultMonthB);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [raceMetric, setRaceMetric] = useState<RaceMetric>('expense');

  // Keep Month A synced if user switches the page's top month picker
  React.useEffect(() => {
    setMonthA(selectedMonth);
    setMonthB((prevB) => {
      if (prevB === selectedMonth) {
        return format(subMonths(parseMonthKey(selectedMonth), 1), 'yyyy-MM');
      }
      return prevB;
    });
  }, [selectedMonth]);

  const comparison = useMemo(
    () =>
      computeMonthComparison(
        { expenses, income, categories, budgets, goals, firstDayOfMonth },
        monthA,
        monthB
      ),
    [expenses, income, categories, budgets, goals, firstDayOfMonth, monthA, monthB]
  );

  const highestExpenseOtherMonth = useMemo(() => {
    const others = availableMonths.filter((m) => m.monthKey !== monthA && m.totalExpense > 0);
    if (others.length === 0) return null;
    return others.reduce((max, m) => (m.totalExpense > max.totalExpense ? m : max), others[0]);
  }, [availableMonths, monthA]);

  const handleSwap = () => {
    hapticFeedback('light');
    setMonthA(monthB);
    setMonthB(monthA);
  };

  const applyQuickPreset = (preset: 'prev' | 'yoy' | 'peak') => {
    hapticFeedback('light');
    if (preset === 'prev') {
      setMonthB(format(subMonths(parseMonthKey(monthA), 1), 'yyyy-MM'));
    } else if (preset === 'yoy') {
      setMonthB(format(subYears(parseMonthKey(monthA), 1), 'yyyy-MM'));
    } else if (preset === 'peak' && highestExpenseOtherMonth) {
      setMonthB(highestExpenseOtherMonth.monthKey);
    }
  };

  const overviewBarData = useMemo(
    () => [
      { metric: 'الدخل', valueA: comparison.monthA.income, valueB: comparison.monthB.income },
      { metric: 'المصاريف', valueA: comparison.monthA.expense, valueB: comparison.monthB.expense },
      { metric: 'إيداعات الأهداف', valueA: comparison.monthA.dedicatedSavings, valueB: comparison.monthB.dedicatedSavings },
      { metric: 'صافي الادخار', valueA: comparison.monthA.netSavings, valueB: comparison.monthB.netSavings },
    ],
    [comparison]
  );

  const filteredCategories = useMemo(() => {
    if (categoryFilter === 'increased') return comparison.categories.filter((c) => c.diff > 0);
    if (categoryFilter === 'saved') return comparison.categories.filter((c) => c.diff < 0);
    return comparison.categories;
  }, [comparison.categories, categoryFilter]);

  const chartCategories = useMemo(
    () =>
      filteredCategories.slice(0, 8).map((c) => ({
        ...c,
        shortName: c.name.length > 16 ? `${c.name.slice(0, 15)}…` : c.name,
      })),
    [filteredCategories]
  );

  const labelA = comparison.monthA.fullLabel;
  const labelB = comparison.monthB.fullLabel;
  const hasAnyData = comparison.monthA.hasActivity || comparison.monthB.hasActivity;

  const kpiCards = [
    {
      id: 'income',
      label: 'إجمالي الدخل',
      valA: comparison.monthA.income,
      valB: comparison.monthB.income,
      diff: comparison.incomeDiff,
      diffPct: comparison.incomeDiffPercent,
      higherIsBetter: true,
      icon: Wallet,
      sub: `${comparison.monthA.incomeCount} مقابل ${comparison.monthB.incomeCount} عملية`,
    },
    {
      id: 'expense',
      label: 'المصاريف الفعلية',
      valA: comparison.monthA.expense,
      valB: comparison.monthB.expense,
      diff: comparison.expenseDiff,
      diffPct: comparison.expenseDiffPercent,
      higherIsBetter: false,
      icon: Activity,
      sub: `${comparison.monthA.expenseCount} مقابل ${comparison.monthB.expenseCount} عملية`,
    },
    {
      id: 'savings',
      label: 'صافي الادخار',
      valA: comparison.monthA.netSavings,
      valB: comparison.monthB.netSavings,
      diff: comparison.netSavingsDiff,
      diffPct: comparison.netSavingsDiffPercent,
      higherIsBetter: true,
      icon: PiggyBank,
      sub:
        comparison.monthA.savingsRate !== null || comparison.monthB.savingsRate !== null
          ? `النسبة: ${comparison.monthA.savingsRate !== null ? `${comparison.monthA.savingsRate.toFixed(0)}%` : '—'} مقابل ${comparison.monthB.savingsRate !== null ? `${comparison.monthB.savingsRate.toFixed(0)}%` : '—'}${
              comparison.savingsRateDiffPoints !== null
                ? ` (${comparison.savingsRateDiffPoints > 0 ? '+' : ''}${comparison.savingsRateDiffPoints.toFixed(1)} ن.م)`
                : ''
            }`
          : `إيداعات أهداف: ${formatCurrency(comparison.monthA.dedicatedSavings, currency, 0)}`,
    },
    {
      id: 'daily',
      label: 'متوسط الصرف اليومي',
      valA: comparison.monthA.dailyAverageExpense,
      valB: comparison.monthB.dailyAverageExpense,
      diff: comparison.dailyAvgDiff,
      diffPct: comparison.dailyAvgDiffPercent,
      higherIsBetter: false,
      icon: CalendarRange,
      sub: `محسوب على ${comparison.monthA.elapsedDays || comparison.monthA.daysInMonth} يوم مقابل ${comparison.monthB.elapsedDays || comparison.monthB.daysInMonth} يوم`,
    },
  ];

  // Ensure arbitrary selected months (like YoY outside 12m) remain visible in <select>
  const selectOptions = useMemo(() => {
    const map = new Map(availableMonths.map((m) => [m.monthKey, m]));
    [monthA, monthB].forEach((k) => {
      if (!map.has(k)) {
        map.set(k, {
          monthKey: k,
          label: k === monthA ? labelA : labelB,
          hasData: false,
          totalExpense: 0,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  }, [availableMonths, monthA, monthB, labelA, labelB]);

  return (
    <div className="space-y-5 text-right w-full font-tajawal" dir="rtl">
      {/* 1. Month Selector Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-4 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-2.5">
            <div className="p-2.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/50 shrink-0">
              <GitCompareArrows size={18} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                المقارنة الشهرية الدقيقة
              </h3>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                قارن بين أي شهرين في الدخل، المصاريف، المدخرات، وتيرة الصرف اليومية، وكل فئة على حدة
              </p>
            </div>
          </div>

          {/* Month A <-> Month B pickers */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <label className="flex-1 sm:flex-none flex items-center gap-2 bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-800/70 rounded-2xl px-3 py-2">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 shrink-0" />
              <select
                aria-label="الشهر الأساسي"
                value={monthA}
                onChange={(e) => {
                  hapticFeedback('light');
                  setMonthA(e.target.value);
                }}
                className="bg-transparent text-xs font-black text-slate-900 dark:text-white focus:outline-none cursor-pointer w-full"
              >
                {selectOptions.map((m) => (
                  <option key={`a-${m.monthKey}`} value={m.monthKey} className="text-slate-900 bg-white">
                    {m.label}{m.hasData ? ' ●' : ''}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={handleSwap}
              aria-label="تبديل الشهرين"
              title="تبديل الشهرين"
              className="p-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeftRight size={15} />
            </button>

            <label className="flex-1 sm:flex-none flex items-center gap-2 bg-slate-100/80 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-2xl px-3 py-2">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-400 shrink-0" />
              <select
                aria-label="شهر المقارنة"
                value={monthB}
                onChange={(e) => {
                  hapticFeedback('light');
                  setMonthB(e.target.value);
                }}
                className="bg-transparent text-xs font-black text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer w-full"
              >
                {selectOptions.map((m) => (
                  <option key={`b-${m.monthKey}`} value={m.monthKey} className="text-slate-900 bg-white">
                    {m.label}{m.hasData ? ' ●' : ''}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Quick presets */}
        <div className="mt-3.5 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold text-slate-400 ml-1">مقارنة سريعة مع:</span>
            <button
              type="button"
              onClick={() => applyQuickPreset('prev')}
              className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors cursor-pointer"
            >
              الشهر السابق
            </button>
            <button
              type="button"
              onClick={() => applyQuickPreset('yoy')}
              className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors cursor-pointer"
            >
              نفس الشهر العام الماضي
            </button>
            {highestExpenseOtherMonth && (
              <button
                type="button"
                onClick={() => applyQuickPreset('peak')}
                className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors cursor-pointer"
              >
                أعلى شهر صرفاً ({highestExpenseOtherMonth.label})
              </button>
            )}
          </div>

          <span className="text-[10px] font-medium text-slate-400">
            النقطة (●) تشير إلى الأشهر التي تحتوي على عمليات مسجلة
          </span>
        </div>

        {/* Fair Same-Day Pace Banner when one month is in progress */}
        {comparison.paceDeltaAtElapsedDay !== null && hasAnyData && (
          <div
            className={cn(
              'mt-3.5 rounded-2xl px-3.5 py-2.5 border flex items-center gap-2.5 text-xs font-bold',
              comparison.paceDeltaAtElapsedDay <= 0
                ? 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-900/50 text-emerald-800 dark:text-emerald-300'
                : 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-200 dark:border-amber-900/50 text-amber-800 dark:text-amber-300'
            )}
          >
            {comparison.paceDeltaAtElapsedDay <= 0 ? (
              <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <TrendingUp size={16} className="text-amber-600 dark:text-amber-400 shrink-0" />
            )}
            <span className="leading-relaxed">
              مقارنة عادلة حتى اليوم <strong>{comparison.paceElapsedDay}</strong> من الدورة:{' '}
              {comparison.paceDeltaAtElapsedDay === 0
                ? `نفس مستوى الصرف تماماً بين ${labelA} و${labelB}.`
                : comparison.paceDeltaAtElapsedDay < 0
                ? `وفّرت ${formatCurrency(Math.abs(comparison.paceDeltaAtElapsedDay), currency)} في ${labelA} مقارنة بنفس التوقيت من ${labelB}.`
                : `أنفقت ${formatCurrency(comparison.paceDeltaAtElapsedDay, currency)} أكثر في ${labelA} مقارنة بنفس التوقيت من ${labelB}.`}
            </span>
          </div>
        )}
      </div>

      {/* 2. 4 Delta KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const isZero = Math.abs(card.diff) < 0.001;
          const isPositiveOutcome = isZero
            ? true
            : card.higherIsBetter
            ? card.diff > 0
            : card.diff < 0;

          return (
            <div
              key={card.id}
              className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-4 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-black text-slate-500 dark:text-slate-400">
                  {card.label}
                </span>
                <div className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  <Icon size={14} />
                </div>
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <span className="text-base sm:text-lg font-black font-mono tabular-nums text-slate-900 dark:text-white truncate">
                  {formatCurrency(card.valA, currency)}
                </span>
                <span
                  className={cn(
                    'inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-black font-mono tabular-nums shrink-0',
                    isZero
                      ? 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                      : isPositiveOutcome
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                  )}
                  dir="ltr"
                >
                  {!isZero && (card.diff > 0 ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />)}
                  {formatDeltaBadge(card.diffPct, card.diff)}
                </span>
              </div>

              <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-0.5 text-[10px] font-bold">
                <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
                  <span className="truncate">{comparison.monthB.shortLabel}:</span>
                  <span className="font-mono tabular-nums shrink-0">{formatCurrency(card.valB, currency)}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">الفارق:</span>
                  <span
                    className={cn(
                      'font-mono tabular-nums shrink-0',
                      isZero
                        ? 'text-slate-400'
                        : isPositiveOutcome
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    )}
                    dir="ltr"
                  >
                    {card.diff > 0 ? '+' : ''}
                    {formatCurrency(card.diff, currency)}
                  </span>
                </div>
                <p className="text-[9px] text-slate-400 font-medium pt-0.5 truncate">{card.sub}</p>
              </div>
            </div>
          );
        })}
      </div>

      {!hasAnyData ? (
        <ChartEmptyState
          title="لا توجد بيانات مسجلة في الشهرين المختارين"
          description="اختر شهرين يحتويان على معاملات (معلّمة بنقطة ●) أو سجّل مصروفاً جديداً لبدء المقارنة."
          actionLabel={onAddExpense ? 'إضافة عملية جديدة' : undefined}
          onAction={onAddExpense}
          className="min-h-[260px]"
        />
      ) : (
        <>
          {/* 3. Side-by-Side Overview Bar + Daily Cumulative Race */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Overview Metrics Bar */}
            <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-4 sm:p-6">
              <div className="mb-4">
                <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                  مقارنة المؤشرات الرئيسية
                </h4>
                <p className="text-[10px] font-medium text-slate-400 mt-0.5">
                  {labelA} مقابل {labelB}
                </p>
              </div>

              <div dir="ltr" className="w-full h-64 min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart data={overviewBarData} margin={{ top: 8, right: 8, left: 0, bottom: 2 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={CHART_COLORS.grid} opacity={0.35} />
                    <XAxis
                      dataKey="metric"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 10, fontWeight: 700, fill: CHART_COLORS.tick }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      width={44}
                      tickFormatter={formatCompactAxis}
                      tick={{ fontSize: 10, fontWeight: 700, fill: CHART_COLORS.tick }}
                    />
                    <ReferenceLine y={0} stroke="#94a3b8" strokeOpacity={0.5} />
                    <Tooltip
                      cursor={{ fill: '#64748b', opacity: 0.08 }}
                      content={
                        <AnalyticsTooltip
                          currency={currency}
                          seriesMeta={{
                            valueA: { label: labelA, color: CHART_COLORS.monthA },
                            valueB: { label: labelB, color: CHART_COLORS.monthB },
                          }}
                          footer={(row) => {
                            const r = row as { valueA?: number; valueB?: number };
                            const d = (r.valueA || 0) - (r.valueB || 0);
                            return (
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-400">الفارق:</span>
                                <span className="font-mono tabular-nums text-white" dir="ltr">
                                  {d > 0 ? '+' : ''}{formatCurrency(d, currency)}
                                </span>
                              </div>
                            );
                          }}
                        />
                      }
                    />
                    <Bar dataKey="valueA" fill={CHART_COLORS.monthA} radius={[5, 5, 0, 0]} barSize={18} />
                    <Bar dataKey="valueB" fill={CHART_COLORS.monthB} radius={[5, 5, 0, 0]} barSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-center gap-4 text-[11px] font-bold">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-600" />
                  <span className="text-slate-700 dark:text-slate-200">{labelA}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
                  <span className="text-slate-500 dark:text-slate-400">{labelB}</span>
                </div>
              </div>
            </div>

            {/* Daily Cumulative Spending / Net Race */}
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-4 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-4">
                <div>
                  <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                    {raceMetric === 'expense'
                      ? 'سباق وتيرة الصرف التراكمي (يوم بيوم)'
                      : 'تطور صافي الادخار التراكمي (يوم بيوم)'}
                  </h4>
                  <p className="text-[10px] font-medium text-slate-400 mt-0.5">
                    تتبّع الفارق التراكمي من اليوم الأول حتى نهاية الدورة الشهرية
                  </p>
                </div>

                <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl gap-0.5 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setRaceMetric('expense')}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer',
                      raceMetric === 'expense'
                        ? 'bg-white dark:bg-slate-700 text-rose-600 dark:text-rose-400 shadow-2xs font-black'
                        : 'text-slate-500 dark:text-slate-400'
                    )}
                  >
                    المصاريف التراكمية
                  </button>
                  <button
                    type="button"
                    onClick={() => setRaceMetric('net')}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer',
                      raceMetric === 'net'
                        ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-2xs font-black'
                        : 'text-slate-500 dark:text-slate-400'
                    )}
                  >
                    صافي الادخار
                  </button>
                </div>
              </div>

              <div dir="ltr" className="w-full h-64 min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <AreaChart data={comparison.dailyRace} margin={{ top: 8, right: 8, left: 0, bottom: 2 }}>
                    <defs>
                      <linearGradient id={`raceA-${uid}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={CHART_COLORS.monthA} stopOpacity={0.28} />
                        <stop offset="95%" stopColor={CHART_COLORS.monthA} stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={CHART_COLORS.grid} opacity={0.35} />
                    <XAxis
                      dataKey="day"
                      axisLine={false}
                      tickLine={false}
                      interval={4}
                      tick={{ fontSize: 10, fontWeight: 700, fill: CHART_COLORS.tick }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      width={44}
                      tickFormatter={formatCompactAxis}
                      tick={{ fontSize: 10, fontWeight: 700, fill: CHART_COLORS.tick }}
                    />
                    {raceMetric === 'net' && <ReferenceLine y={0} stroke="#94a3b8" strokeDasharray="3 3" />}
                    <Tooltip
                      content={
                        <AnalyticsTooltip
                          currency={currency}
                          labelFormatter={(lbl) => `اليوم ${lbl} من الدورة`}
                          seriesMeta={
                            raceMetric === 'expense'
                              ? {
                                  cumExpenseA: { label: labelA, color: CHART_COLORS.monthA },
                                  cumExpenseB: { label: labelB, color: CHART_COLORS.monthB },
                                }
                              : {
                                  cumNetA: { label: labelA, color: CHART_COLORS.monthA, sign: true },
                                  cumNetB: { label: labelB, color: CHART_COLORS.monthB, sign: true },
                                }
                          }
                          footer={(row) => {
                            const r = row as {
                              cumExpenseA?: number | null;
                              cumExpenseB?: number | null;
                              cumNetA?: number | null;
                              cumNetB?: number | null;
                            };
                            const a = raceMetric === 'expense' ? r.cumExpenseA : r.cumNetA;
                            const b = raceMetric === 'expense' ? r.cumExpenseB : r.cumNetB;
                            if (a === null || a === undefined || b === null || b === undefined) return null;
                            const d = a - b;
                            const good = raceMetric === 'expense' ? d <= 0 : d >= 0;
                            return (
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-400">الفارق حتى هذا اليوم:</span>
                                <span className={cn('font-mono tabular-nums', good ? 'text-emerald-400' : 'text-rose-400')} dir="ltr">
                                  {d > 0 ? '+' : ''}{formatCurrency(d, currency)}
                                </span>
                              </div>
                            );
                          }}
                        />
                      }
                    />
                    <Area
                      type="monotone"
                      dataKey={raceMetric === 'expense' ? 'cumExpenseB' : 'cumNetB'}
                      stroke={CHART_COLORS.monthB}
                      strokeWidth={2}
                      strokeDasharray="5 4"
                      fill="transparent"
                      connectNulls={false}
                    />
                    <Area
                      type="monotone"
                      dataKey={raceMetric === 'expense' ? 'cumExpenseA' : 'cumNetA'}
                      stroke={CHART_COLORS.monthA}
                      strokeWidth={2.6}
                      fill={`url(#raceA-${uid})`}
                      connectNulls={false}
                      activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Biggest Shifts Strip */}
              {(comparison.topIncreaseCategory || comparison.topSavedCategory) && (
                <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  {comparison.topIncreaseCategory && (
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-rose-50/70 dark:bg-rose-950/25 px-3 py-1.5 border border-rose-100 dark:border-rose-900/40">
                      <span className="inline-flex items-center gap-1.5 font-bold text-rose-700 dark:text-rose-300 truncate">
                        <TrendingUp size={13} className="shrink-0" />
                        <span className="truncate">أكبر زيادة: {comparison.topIncreaseCategory.name}</span>
                      </span>
                      <span className="font-mono font-black text-rose-600 dark:text-rose-400 tabular-nums shrink-0" dir="ltr">
                        +{formatCurrency(comparison.topIncreaseCategory.diff, currency)}
                      </span>
                    </div>
                  )}
                  {comparison.topSavedCategory && (
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 px-3 py-1.5 border border-emerald-100 dark:border-emerald-900/40">
                      <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-300 truncate">
                        <TrendingDown size={13} className="shrink-0" />
                        <span className="truncate">أكبر توفير: {comparison.topSavedCategory.name}</span>
                      </span>
                      <span className="font-mono font-black text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0" dir="ltr">
                        {formatCurrency(comparison.topSavedCategory.diff, currency)}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 4. Category-by-Category Comparison Chart & Table */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-4 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  <Layers size={16} />
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                    مقارنة المصاريف حسب الفئة
                  </h4>
                  <p className="text-[10px] font-medium text-slate-400">
                    اكتشف بدقة أين زاد أو انخفض إنفاقك بين الشهرين
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl gap-0.5 self-start sm:self-auto">
                {[
                  { id: 'all' as const, label: `الكل (${comparison.categories.length})` },
                  { id: 'increased' as const, label: 'الزيادات' },
                  { id: 'saved' as const, label: 'التوفير' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setCategoryFilter(f.id)}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer',
                      categoryFilter === f.id
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs font-black'
                        : 'text-slate-500 dark:text-slate-400'
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredCategories.length === 0 ? (
              <ChartEmptyState
                title="لا توجد فئات مطابقة لهذا التصنيف"
                description="جرّب عرض جميع الفئات لرؤية التوزيع الكامل بين الشهرين."
                className="min-h-[160px]"
              />
            ) : (
              <div className="space-y-5">
                <div
                  dir="ltr"
                  className="w-full min-w-0"
                  style={{ height: Math.max(210, Math.min(380, chartCategories.length * 44)) }}
                >
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <BarChart
                      data={chartCategories}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 6, bottom: 4 }}
                      barGap={4}
                    >
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={CHART_COLORS.grid} opacity={0.35} />
                      <XAxis
                        type="number"
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={formatCompactAxis}
                        tick={{ fontSize: 10, fontWeight: 700, fill: CHART_COLORS.tick }}
                      />
                      <YAxis
                        type="category"
                        dataKey="shortName"
                        axisLine={false}
                        tickLine={false}
                        width={102}
                        tick={{ fontSize: 10, fontWeight: 700, fill: CHART_COLORS.tick }}
                      />
                      <Tooltip
                        cursor={{ fill: '#64748b', opacity: 0.08 }}
                        content={
                          <AnalyticsTooltip
                            currency={currency}
                            labelFormatter={(_, row) => String((row as { name?: string } | undefined)?.name ?? '')}
                            seriesMeta={{
                              amountA: { label: labelA, color: CHART_COLORS.monthA },
                              amountB: { label: labelB, color: CHART_COLORS.monthB },
                            }}
                            footer={(row) => {
                              const r = row as { diff?: number; diffPercent?: number | null };
                              const d = r.diff || 0;
                              return (
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-slate-400">التغيير:</span>
                                  <span className={cn('font-mono tabular-nums', d <= 0 ? 'text-emerald-400' : 'text-rose-400')} dir="ltr">
                                    {d > 0 ? '+' : ''}{formatCurrency(d, currency)} ({formatDeltaBadge(r.diffPercent ?? null, d)})
                                  </span>
                                </div>
                              );
                            }}
                          />
                        }
                      />
                      <Bar dataKey="amountA" fill={CHART_COLORS.monthA} radius={[0, 5, 5, 0]} barSize={11} />
                      <Bar dataKey="amountB" fill={CHART_COLORS.monthB} radius={[0, 5, 5, 0]} barSize={11} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Detailed compact comparison table */}
                <div className="overflow-x-auto rounded-2xl border border-slate-100 dark:border-slate-800">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] font-black text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="py-2.5 px-3">الفئة</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">{comparison.monthA.shortLabel}</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">{comparison.monthB.shortLabel}</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">الفارق</th>
                        <th className="py-2.5 px-3 text-left whitespace-nowrap">النسبة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {filteredCategories.map((row) => {
                        const isZero = Math.abs(row.diff) < 0.001;
                        const isSaved = row.diff < 0;
                        return (
                          <tr key={row.categoryId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                            <td className="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-200">
                              <div className="flex items-center gap-2 min-w-[120px]">
                                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: row.color }} />
                                <span className="truncate">{row.name}</span>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 font-mono font-black text-slate-900 dark:text-white tabular-nums whitespace-nowrap" dir="ltr">
                              {formatCurrency(row.amountA, currency)}
                            </td>
                            <td className="py-2.5 px-3 font-mono font-bold text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap" dir="ltr">
                              {formatCurrency(row.amountB, currency)}
                            </td>
                            <td
                              className={cn(
                                'py-2.5 px-3 font-mono font-black tabular-nums whitespace-nowrap',
                                isZero
                                  ? 'text-slate-400'
                                  : isSaved
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              )}
                              dir="ltr"
                            >
                              {row.diff > 0 ? '+' : ''}{formatCurrency(row.diff, currency)}
                            </td>
                            <td className="py-2.5 px-3 text-left whitespace-nowrap">
                              <span
                                className={cn(
                                  'inline-block px-2 py-0.5 rounded-full text-[10px] font-mono font-black tabular-nums',
                                  isZero
                                    ? 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                                    : isSaved
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                    : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                                )}
                                dir="ltr"
                              >
                                {formatDeltaBadge(row.diffPercent, row.diff)}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
});

MonthlyComparisonSection.displayName = 'MonthlyComparisonSection';
