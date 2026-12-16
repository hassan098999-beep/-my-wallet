import React, { useId, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  BarChart3,
  Percent,
  PiggyBank,
  Target,
  TrendingUp,
} from 'lucide-react';
import { Budget, Category, Expense, Goal, Income } from '../../types';
import { cn, formatCurrency, hapticFeedback } from '../../utils';
import {
  MonthlyAnalyticsPoint,
  MonthlyWindow,
  buildGoalProgressData,
  computeMonthlySeries,
  formatCompactAxis,
} from '../../utils/monthlyAnalytics';
import {
  AnalyticsTooltip,
  CHART_COLORS,
  ChartEmptyState,
  SeriesTogglePill,
} from './ChartPrimitives';

export type SavingsChartMode = 'flow' | 'cumulative' | 'rate';

const WINDOW_OPTIONS: { id: MonthlyWindow; label: string }[] = [
  { id: '3m', label: '3 أشهر' },
  { id: '6m', label: '6 أشهر' },
  { id: '12m', label: '12 شهراً' },
  { id: 'year', label: 'السنة' },
];

const MODE_OPTIONS: { id: SavingsChartMode; label: string; icon: React.ComponentType<{ size?: number; className?: string }> }[] = [
  { id: 'flow', label: 'الدخل والمصاريف والادخار', icon: BarChart3 },
  { id: 'cumulative', label: 'نمو المدخرات', icon: TrendingUp },
  { id: 'rate', label: 'معدل الادخار %', icon: Percent },
];

interface SavingsTrendChartProps {
  expenses: Expense[];
  income: Income[];
  categories: Category[];
  budgets?: Budget[];
  goals?: Goal[];
  currency: string;
  anchorMonth: string; // YYYY-MM
  firstDayOfMonth?: number;
  initialWindow?: MonthlyWindow;
  initialMode?: SavingsChartMode;
  compact?: boolean;
  showGoals?: boolean;
  title?: string;
  subtitle?: string;
  selectedMonthKey?: string;
  onSelectMonth?: (monthKey: string) => void;
  onAddExpense?: () => void;
  onAddGoal?: () => void;
  headerAction?: React.ReactNode;
}

export const SavingsTrendChart: React.FC<SavingsTrendChartProps> = React.memo(({
  expenses,
  income,
  categories,
  budgets = [],
  goals = [],
  currency,
  anchorMonth,
  firstDayOfMonth = 1,
  initialWindow = '6m',
  initialMode = 'flow',
  compact = false,
  showGoals = false,
  title = 'تحليل المصاريف والمدخرات الشهري',
  subtitle = 'مقارنة تفاعلية بين الدخل، المصاريف الفعلية، وإيداعات الادخار مع نسب التغير الشهرية',
  selectedMonthKey,
  onSelectMonth,
  onAddExpense,
  onAddGoal,
  headerAction,
}) => {
  const uid = useId().replace(/:/g, '');
  const [windowRange, setWindowRange] = useState<MonthlyWindow>(initialWindow);
  const [mode, setMode] = useState<SavingsChartMode>(initialMode);
  const [hoveredGoalIdx, setHoveredGoalIdx] = useState<number | null>(null);

  const [visibleSeries, setVisibleSeries] = useState({
    income: true,
    expense: true,
    dedicatedSavings: true,
    netSavings: false,
    budgetLimit: false,
  });

  const { points, summary } = useMemo(
    () =>
      computeMonthlySeries(
        { expenses, income, categories, budgets, goals, firstDayOfMonth },
        anchorMonth,
        windowRange
      ),
    [expenses, income, categories, budgets, goals, firstDayOfMonth, anchorMonth, windowRange]
  );

  const hasAnyBudget = useMemo(() => points.some((p) => p.budgetLimit > 0), [points]);
  const hasAnyDedicatedSavings = useMemo(() => points.some((p) => p.dedicatedSavings > 0), [points]);
  const hasAnyIncome = useMemo(() => points.some((p) => p.income > 0), [points]);
  const hasAnyActivity = summary.activeMonthsCount > 0;

  const goalItems = useMemo(() => (showGoals ? buildGoalProgressData(goals) : []), [showGoals, goals]);
  const goalPieItems = useMemo(() => goalItems.filter((g) => g.current > 0), [goalItems]);
  const totalGoalSaved = useMemo(() => goalItems.reduce((s, g) => s + g.current, 0), [goalItems]);

  const toggleSeries = (key: keyof typeof visibleSeries) => {
    hapticFeedback('light');
    setVisibleSeries((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      // Prevent turning off every single series at once
      if (!Object.values(next).some(Boolean)) return prev;
      return next;
    });
  };

  const handleBarClick = (data: unknown, index?: number) => {
    if (!onSelectMonth) return;
    const payload = (data as { payload?: MonthlyAnalyticsPoint } | undefined)?.payload;
    const key = payload?.monthKey ?? (typeof index === 'number' ? points[index]?.monthKey : undefined);
    if (key) {
      hapticFeedback('light');
      onSelectMonth(key);
    }
  };

  const barSize = windowRange === '3m' ? 22 : windowRange === '6m' ? 16 : 10;
  const chartHeightClass = compact ? 'h-56 sm:h-64' : 'h-68 sm:h-80';
  const activeGoal = hoveredGoalIdx !== null ? goalPieItems[hoveredGoalIdx] : null;

  return (
    <div className="space-y-5 w-full text-right font-tajawal" dir="rtl">
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-4 sm:p-6 overflow-hidden">
        {/* Header Row */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 mb-4">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="p-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/50 shrink-0">
              <PiggyBank size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white leading-snug">
                {title}
              </h3>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                {subtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Window selector */}
            <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 gap-0.5">
              {WINDOW_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    hapticFeedback('light');
                    setWindowRange(opt.id);
                  }}
                  className={cn(
                    'px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap',
                    windowRange === opt.id
                      ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-2xs font-black'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {headerAction}
          </div>
        </div>

        {/* Mode Switcher + Series Toggles */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-800/60 p-1 rounded-2xl overflow-x-auto no-scrollbar border border-slate-200/50 dark:border-slate-700/50">
            {MODE_OPTIONS.map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    hapticFeedback('light');
                    setMode(m.id);
                  }}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap shrink-0',
                    mode === m.id
                      ? 'bg-slate-900 dark:bg-emerald-600 text-white shadow-2xs font-black'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  )}
                >
                  <Icon size={13} className="shrink-0" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>

          {mode === 'flow' && (
            <div className="flex flex-wrap items-center gap-1.5">
              <SeriesTogglePill
                label="الدخل"
                color={CHART_COLORS.income}
                active={visibleSeries.income}
                onClick={() => toggleSeries('income')}
              />
              <SeriesTogglePill
                label="المصاريف"
                color={CHART_COLORS.expense}
                active={visibleSeries.expense}
                onClick={() => toggleSeries('expense')}
              />
              <SeriesTogglePill
                label="إيداعات الادخار"
                color={CHART_COLORS.dedicatedSavings}
                active={visibleSeries.dedicatedSavings}
                onClick={() => toggleSeries('dedicatedSavings')}
              />
              <SeriesTogglePill
                label="صافي الادخار"
                color={CHART_COLORS.savingsRate}
                active={visibleSeries.netSavings}
                onClick={() => toggleSeries('netSavings')}
              />
              {hasAnyBudget && (
                <SeriesTogglePill
                  label="سقف الميزانية"
                  color={CHART_COLORS.budget}
                  active={visibleSeries.budgetLimit}
                  onClick={() => toggleSeries('budgetLimit')}
                  dashed
                />
              )}
            </div>
          )}
        </div>

        {/* Chart Canvas */}
        <div className={cn('w-full min-w-0', chartHeightClass)}>
          {!hasAnyActivity ? (
            <ChartEmptyState
              title="لا توجد معاملات مسجلة في هذه الفترة بعد"
              description="أضف دخلك أو مصاريفك اليومية لتظهر المقارنات الشهرية ومنحنى المدخرات تلقائياً."
              actionLabel={onAddExpense ? 'إضافة أول عملية' : undefined}
              onAction={onAddExpense}
            />
          ) : mode === 'flow' ? (
            <div dir="ltr" className="w-full h-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <ComposedChart data={points} margin={{ top: 10, right: 10, left: 0, bottom: 2 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={CHART_COLORS.grid} opacity={0.35} />
                  <XAxis
                    dataKey="axisLabel"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fontWeight: 700, fill: CHART_COLORS.tick }}
                    dy={6}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    width={46}
                    tickFormatter={formatCompactAxis}
                    tick={{ fontSize: 10, fontWeight: 700, fill: CHART_COLORS.tick }}
                  />
                  <Tooltip
                    cursor={{ fill: '#64748b', opacity: 0.08 }}
                    content={
                      <AnalyticsTooltip
                        currency={currency}
                        labelFormatter={(_, row) => String((row as unknown as MonthlyAnalyticsPoint | undefined)?.fullLabel ?? '')}
                        seriesMeta={{
                          income: { label: 'الدخل', color: CHART_COLORS.income },
                          expense: { label: 'المصاريف الفعلية', color: CHART_COLORS.expense },
                          dedicatedSavings: { label: 'إيداعات الأهداف', color: CHART_COLORS.dedicatedSavings },
                          netSavings: { label: 'صافي الادخار', color: CHART_COLORS.savingsRate, sign: true },
                          budgetLimit: { label: 'سقف الميزانية', color: CHART_COLORS.budget },
                        }}
                        footer={(row) => {
                          const pt = row as unknown as MonthlyAnalyticsPoint;
                          if (!pt) return null;
                          return (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-400">صافي الادخار:</span>
                                <span className={cn('font-mono tabular-nums', pt.netSavings >= 0 ? 'text-emerald-400' : 'text-rose-400')} dir="ltr">
                                  {pt.netSavings > 0 ? '+' : ''}{formatCurrency(pt.netSavings, currency)}
                                  {pt.savingsRate !== null ? ` (${pt.savingsRate.toFixed(0)}%)` : ''}
                                </span>
                              </div>
                              {pt.expenseMoM !== null && (
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-slate-400">المصاريف عن السابق:</span>
                                  <span className={cn('font-mono tabular-nums', pt.expenseMoM <= 0 ? 'text-emerald-400' : 'text-rose-400')} dir="ltr">
                                    {pt.expenseMoM > 0 ? '+' : ''}{pt.expenseMoM.toFixed(1)}%
                                  </span>
                                </div>
                              )}
                              {onSelectMonth && (
                                <div className="text-[9px] text-indigo-300 pt-0.5">
                                  اضغط على الشهر لعرض تفاصيله
                                </div>
                              )}
                            </div>
                          );
                        }}
                      />
                    }
                  />
                  <ReferenceLine y={0} stroke="#94a3b8" strokeOpacity={0.4} />

                  {visibleSeries.income && (
                    <Bar
                      dataKey="income"
                      fill={CHART_COLORS.income}
                      radius={[5, 5, 0, 0]}
                      barSize={barSize}
                      className={onSelectMonth ? 'cursor-pointer' : undefined}
                      onClick={(d, idx) => handleBarClick(d, idx)}
                    >
                      {points.map((pt) => (
                        <Cell
                          key={`inc-${pt.monthKey}`}
                          fill={CHART_COLORS.income}
                          fillOpacity={!selectedMonthKey || pt.monthKey === selectedMonthKey ? 1 : 0.72}
                        />
                      ))}
                    </Bar>
                  )}

                  {visibleSeries.expense && (
                    <Bar
                      dataKey="expense"
                      fill={CHART_COLORS.expense}
                      radius={[5, 5, 0, 0]}
                      barSize={barSize}
                      className={onSelectMonth ? 'cursor-pointer' : undefined}
                      onClick={(d, idx) => handleBarClick(d, idx)}
                    >
                      {points.map((pt) => (
                        <Cell
                          key={`exp-${pt.monthKey}`}
                          fill={CHART_COLORS.expense}
                          fillOpacity={!selectedMonthKey || pt.monthKey === selectedMonthKey ? 1 : 0.72}
                        />
                      ))}
                    </Bar>
                  )}

                  {visibleSeries.dedicatedSavings && (
                    <Bar
                      dataKey="dedicatedSavings"
                      fill={CHART_COLORS.dedicatedSavings}
                      radius={[5, 5, 0, 0]}
                      barSize={barSize}
                      className={onSelectMonth ? 'cursor-pointer' : undefined}
                      onClick={(d, idx) => handleBarClick(d, idx)}
                    >
                      {points.map((pt) => (
                        <Cell
                          key={`sav-${pt.monthKey}`}
                          fill={CHART_COLORS.dedicatedSavings}
                          fillOpacity={!selectedMonthKey || pt.monthKey === selectedMonthKey ? 1 : 0.72}
                        />
                      ))}
                    </Bar>
                  )}

                  {visibleSeries.netSavings && (
                    <Line
                      type="monotone"
                      dataKey="netSavings"
                      stroke={CHART_COLORS.savingsRate}
                      strokeWidth={2.5}
                      dot={{ r: 3.5, fill: CHART_COLORS.savingsRate, strokeWidth: 0 }}
                      activeDot={{ r: 5.5, stroke: '#fff', strokeWidth: 2 }}
                    />
                  )}

                  {visibleSeries.budgetLimit && hasAnyBudget && (
                    <Line
                      type="monotone"
                      dataKey="budgetLimit"
                      stroke={CHART_COLORS.budget}
                      strokeWidth={2}
                      strokeDasharray="5 4"
                      dot={{ r: 3, fill: CHART_COLORS.budget, strokeWidth: 0 }}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          ) : mode === 'cumulative' ? (
            <div dir="ltr" className="w-full h-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <AreaChart data={points} margin={{ top: 10, right: 10, left: 0, bottom: 2 }}>
                  <defs>
                    <linearGradient id={`cumNet-${uid}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={CHART_COLORS.income} stopOpacity={0.35} />
                      <stop offset="95%" stopColor={CHART_COLORS.income} stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id={`cumDed-${uid}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={CHART_COLORS.dedicatedSavings} stopOpacity={0.32} />
                      <stop offset="95%" stopColor={CHART_COLORS.dedicatedSavings} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={CHART_COLORS.grid} opacity={0.35} />
                  <XAxis
                    dataKey="axisLabel"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fontWeight: 700, fill: CHART_COLORS.tick }}
                    dy={6}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    width={46}
                    tickFormatter={formatCompactAxis}
                    tick={{ fontSize: 10, fontWeight: 700, fill: CHART_COLORS.tick }}
                  />
                  <ReferenceLine y={0} stroke="#94a3b8" strokeDasharray="3 3" />
                  <Tooltip
                    content={
                      <AnalyticsTooltip
                        currency={currency}
                        labelFormatter={(_, row) => String((row as unknown as MonthlyAnalyticsPoint | undefined)?.fullLabel ?? '')}
                        seriesMeta={{
                          cumulativeNetSavings: { label: 'صافي الادخار التراكمي', color: CHART_COLORS.income, sign: true },
                          cumulativeDedicatedSavings: { label: 'إيداعات الأهداف التراكمية', color: CHART_COLORS.dedicatedSavings },
                        }}
                        footer={(row) => {
                          const pt = row as unknown as MonthlyAnalyticsPoint;
                          if (!pt) return null;
                          return (
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-slate-400">صافي هذا الشهر:</span>
                              <span className={cn('font-mono tabular-nums', pt.netSavings >= 0 ? 'text-emerald-400' : 'text-rose-400')} dir="ltr">
                                {pt.netSavings > 0 ? '+' : ''}{formatCurrency(pt.netSavings, currency)}
                              </span>
                            </div>
                          );
                        }}
                      />
                    }
                  />
                  {hasAnyIncome && (
                    <Area
                      type="monotone"
                      dataKey="cumulativeNetSavings"
                      stroke={CHART_COLORS.income}
                      strokeWidth={2.5}
                      fill={`url(#cumNet-${uid})`}
                      activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }}
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey="cumulativeDedicatedSavings"
                    stroke={CHART_COLORS.dedicatedSavings}
                    strokeWidth={2.2}
                    fill={`url(#cumDed-${uid})`}
                    activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : !hasAnyIncome ? (
            <ChartEmptyState
              title="سجّل دخلك الشهري لحساب معدل الادخار"
              description="يُحسب معدل الادخار بقسمة (الدخل − المصاريف الفعلية) على الدخل الشهري لكل شهر."
            />
          ) : (
            <div dir="ltr" className="w-full h-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <ComposedChart data={points} margin={{ top: 12, right: 10, left: 0, bottom: 2 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={CHART_COLORS.grid} opacity={0.35} />
                  <XAxis
                    dataKey="axisLabel"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 10, fontWeight: 700, fill: CHART_COLORS.tick }}
                    dy={6}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    width={42}
                    tickFormatter={(v: number) => `${Math.round(v)}%`}
                    tick={{ fontSize: 10, fontWeight: 700, fill: CHART_COLORS.tick }}
                  />
                  <ReferenceLine y={0} stroke="#94a3b8" strokeOpacity={0.6} />
                  <ReferenceLine
                    y={20}
                    stroke={CHART_COLORS.income}
                    strokeDasharray="4 4"
                    label={{ value: 'هدف 20%', position: 'insideTopRight', fill: CHART_COLORS.income, fontSize: 10, fontWeight: 700 }}
                  />
                  <Tooltip
                    cursor={{ fill: '#64748b', opacity: 0.08 }}
                    content={
                      <AnalyticsTooltip
                        currency={currency}
                        labelFormatter={(_, row) => String((row as unknown as MonthlyAnalyticsPoint | undefined)?.fullLabel ?? '')}
                        seriesMeta={{
                          savingsRate: { label: 'معدل الادخار', color: CHART_COLORS.savingsRate, format: 'percent', sign: true },
                          savingsRateAvg3: { label: 'متوسط 3 أشهر', color: CHART_COLORS.savingsAvg, format: 'percent', sign: true },
                        }}
                        footer={(row) => {
                          const pt = row as unknown as MonthlyAnalyticsPoint;
                          if (!pt) return null;
                          return (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-400">المبلغ المدخر:</span>
                                <span className={cn('font-mono tabular-nums', pt.netSavings >= 0 ? 'text-emerald-400' : 'text-rose-400')} dir="ltr">
                                  {formatCurrency(pt.netSavings, currency)}
                                </span>
                              </div>
                              {pt.savingsRateDelta !== null && (
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-slate-400">عن الشهر السابق:</span>
                                  <span className={cn('font-mono tabular-nums', pt.savingsRateDelta >= 0 ? 'text-emerald-400' : 'text-rose-400')} dir="ltr">
                                    {pt.savingsRateDelta > 0 ? '+' : ''}{pt.savingsRateDelta.toFixed(1)} ن.م
                                  </span>
                                </div>
                              )}
                            </div>
                          );
                        }}
                      />
                    }
                  />
                  <Bar
                    dataKey="savingsRate"
                    radius={[6, 6, 0, 0]}
                    barSize={windowRange === '3m' ? 32 : windowRange === '6m' ? 24 : 16}
                    className={onSelectMonth ? 'cursor-pointer' : undefined}
                    onClick={(d, idx) => handleBarClick(d, idx)}
                  >
                    {points.map((pt) => {
                      const rate = pt.savingsRate ?? 0;
                      const color =
                        pt.savingsRate === null
                          ? '#cbd5e1'
                          : rate >= 20
                          ? '#10b981'
                          : rate >= 10
                          ? '#6366f1'
                          : rate >= 0
                          ? '#f59e0b'
                          : '#f43f5e';
                      return <Cell key={`rate-${pt.monthKey}`} fill={color} />;
                    })}
                  </Bar>
                  <Line
                    type="monotone"
                    dataKey="savingsRateAvg3"
                    stroke={CHART_COLORS.savingsAvg}
                    strokeWidth={2.2}
                    strokeDasharray="4 3"
                    dot={{ r: 3, fill: CHART_COLORS.savingsAvg, strokeWidth: 0 }}
                    connectNulls
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Summary KPI Strip */}
        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/50 dark:border-slate-700/50 px-3 py-2.5">
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block">
              متوسط الصرف الشهري
            </span>
            <span className="text-xs sm:text-sm font-black font-mono tabular-nums text-rose-600 dark:text-rose-400 mt-0.5 block truncate">
              {formatCurrency(summary.avgMonthlyExpense, currency)}
            </span>
          </div>

          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/50 dark:border-slate-700/50 px-3 py-2.5">
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block">
              إجمالي صافي الادخار
            </span>
            <span
              className={cn(
                'text-xs sm:text-sm font-black font-mono tabular-nums mt-0.5 block truncate',
                summary.totalNetSavings >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              )}
            >
              {summary.totalNetSavings > 0 ? '+' : ''}
              {formatCurrency(summary.totalNetSavings, currency)}
            </span>
          </div>

          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/50 dark:border-slate-700/50 px-3 py-2.5">
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block">
              {hasAnyDedicatedSavings ? 'إيداعات الأهداف بالفترة' : 'متوسط معدل الادخار'}
            </span>
            <span className="text-xs sm:text-sm font-black font-mono tabular-nums text-cyan-600 dark:text-cyan-400 mt-0.5 block truncate">
              {hasAnyDedicatedSavings
                ? formatCurrency(summary.totalDedicatedSavings, currency)
                : summary.avgSavingsRate !== null
                ? `${summary.avgSavingsRate.toFixed(1)}%`
                : '—'}
            </span>
          </div>

          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/50 dark:border-slate-700/50 px-3 py-2.5">
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Award size={11} className="text-amber-500 shrink-0" />
              <span>أفضل شهر ادخاراً</span>
            </span>
            <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-white mt-0.5 block truncate">
              {summary.bestSavingsMonth
                ? `${summary.bestSavingsMonth.shortLabel} (${formatCurrency(summary.bestSavingsMonth.netSavings, currency, 0)})`
                : '—'}
            </span>
          </div>
        </div>
      </div>

      {/* Optional Goals Progress & Distribution Charts */}
      {showGoals && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Horizontal Bar: Saved vs Target per goal */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-4 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
                  <Target size={16} />
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                    تقدم الأهداف: المدخر مقابل المستهدف
                  </h4>
                  <p className="text-[10px] font-medium text-slate-400">
                    مقارنة بصرية مباشرة لما تم جمعه مع المبلغ المتبقي لكل هدف
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-mono font-bold text-slate-400">
                {goalItems.length} أهداف
              </span>
            </div>

            {goalItems.length > 0 ? (
              <div dir="ltr" className="w-full" style={{ height: Math.max(190, Math.min(340, goalItems.length * 52)) }}>
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart
                    data={goalItems.slice(0, 6)}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 6, bottom: 4 }}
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
                      width={96}
                      tick={{ fontSize: 10, fontWeight: 700, fill: CHART_COLORS.tick }}
                    />
                    <Tooltip
                      cursor={{ fill: '#64748b', opacity: 0.08 }}
                      content={
                        <AnalyticsTooltip
                          currency={currency}
                          labelFormatter={(_, row) => String((row as { name?: string } | undefined)?.name ?? '')}
                          seriesMeta={{
                            current: { label: 'المدخر فعلياً', color: CHART_COLORS.income },
                            remaining: { label: 'المتبقي للإنجاز', color: '#cbd5e1' },
                          }}
                          footer={(row) => {
                            const g = row as { target?: number; percent?: number };
                            return (
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-400">المستهدف الكلي:</span>
                                <span className="font-mono tabular-nums text-emerald-400" dir="ltr">
                                  {formatCurrency(g.target || 0, currency)} ({g.percent ?? 0}%)
                                </span>
                              </div>
                            );
                          }}
                        />
                      }
                    />
                    <Bar dataKey="current" stackId="goal" radius={[0, 0, 0, 0]} barSize={18}>
                      {goalItems.slice(0, 6).map((g) => (
                        <Cell key={`gc-${g.id}`} fill={g.color} />
                      ))}
                    </Bar>
                    <Bar dataKey="remaining" stackId="goal" fill="#e2e8f0" radius={[0, 6, 6, 0]} barSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <ChartEmptyState
                title="لا توجد أهداف ادخارية بعد"
                description="أنشئ هدفاً ادخارياً لمتابعة تقدمه عبر الرسم البياني."
                actionLabel={onAddGoal ? 'إنشاء هدف جديد' : undefined}
                onAction={onAddGoal}
                className="min-h-[190px]"
              />
            )}
          </div>

          {/* Donut: Share of Total Saved */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-4 sm:p-6 flex flex-col justify-between">
            <div className="mb-3">
              <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                توزيع رصيد المدخرات بين الأهداف
              </h4>
              <p className="text-[10px] font-medium text-slate-400">
                مرّر المؤشر أو اضغط على أي هدف لمعرفة حصته
              </p>
            </div>

            {goalPieItems.length > 0 ? (
              <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-4">
                <div className="relative w-40 h-40 shrink-0" dir="ltr">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <PieChart>
                      <Pie
                        data={goalPieItems}
                        dataKey="current"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={68}
                        paddingAngle={3}
                        stroke="none"
                        onMouseEnter={(_, idx) => setHoveredGoalIdx(idx)}
                        onMouseLeave={() => setHoveredGoalIdx(null)}
                      >
                        {goalPieItems.map((entry, idx) => (
                          <Cell
                            key={`gp-${entry.id}`}
                            fill={entry.color}
                            fillOpacity={hoveredGoalIdx === null || hoveredGoalIdx === idx ? 1 : 0.35}
                            className="cursor-pointer transition-opacity duration-150"
                          />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-3" dir="rtl">
                    <span className="text-[9px] font-bold text-slate-400 truncate max-w-full">
                      {activeGoal ? activeGoal.shortName : 'إجمالي المدخر'}
                    </span>
                    <span className="text-xs font-black font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                      {formatCurrency(activeGoal ? activeGoal.current : totalGoalSaved, currency, 0)}
                    </span>
                    {activeGoal && totalGoalSaved > 0 && (
                      <span className="text-[9px] font-black font-mono text-emerald-600 dark:text-emerald-400">
                        {Math.round((activeGoal.current / totalGoalSaved) * 100)}%
                      </span>
                    )}
                  </div>
                </div>

                <div className="w-full space-y-1.5 max-h-40 overflow-y-auto custom-scrollbar">
                  {goalPieItems.slice(0, 5).map((g, idx) => {
                    const share = totalGoalSaved > 0 ? Math.round((g.current / totalGoalSaved) * 100) : 0;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onMouseEnter={() => setHoveredGoalIdx(idx)}
                        onMouseLeave={() => setHoveredGoalIdx(null)}
                        onClick={() => setHoveredGoalIdx(hoveredGoalIdx === idx ? null : idx)}
                        className={cn(
                          'w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-[11px] transition-colors cursor-pointer text-right',
                          hoveredGoalIdx === idx
                            ? 'bg-slate-100 dark:bg-slate-800'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        )}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: g.color }} />
                          <span className="font-bold text-slate-700 dark:text-slate-200 truncate">{g.name}</span>
                        </div>
                        <span className="font-mono font-black text-slate-900 dark:text-white tabular-nums shrink-0" dir="ltr">
                          {share}%
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <ChartEmptyState
                title="لا توجد مبالغ مدخرة بعد"
                description="عند إيداع أول مبلغ في أحد أهدافك سيظهر التوزيع هنا."
                className="min-h-[160px]"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
});

SavingsTrendChart.displayName = 'SavingsTrendChart';
