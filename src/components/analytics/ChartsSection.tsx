import React, { useId, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CalendarRange,
  ChartColumn as BarChart3,
  ChartPie as PieChartIcon,
  PiggyBank,
  Target,
  TrendingUp,
} from 'lucide-react';
import { Budget, Category, Expense, Goal, Income } from '../../types';
import { cn, formatCurrency, hapticFeedback } from '../../utils';
import {
  CategoryBreakdownItem,
  formatCompactAxis,
} from '../../utils/monthlyAnalytics';
import {
  AnalyticsTooltip,
  CHART_COLORS,
  ChartEmptyState,
  SeriesTogglePill,
} from './ChartPrimitives';
import { SavingsTrendChart } from './SavingsTrendChart';
import { BudgetCategoryCharts } from '../budget/BudgetCategoryCharts';
import { useAppContext } from '../../store/AppContext';

export type ChartSubTab = 'monthly' | 'savings' | 'daily' | 'cumulative';

export interface DailyChartPoint {
  date: string;
  fullDate: string;
  expenseAmount: number;
  incomeAmount: number;
  savingsAmount?: number;
}

export interface IncomeSourceItem {
  name: string;
  value: number;
  color: string;
}

interface ChartsSectionProps {
  chartSubTab: ChartSubTab;
  setChartSubTab: (tab: ChartSubTab) => void;
  dailyData: DailyChartPoint[];
  categoryData: CategoryBreakdownItem[];
  byTypeTotals: { need: number; want: number; saving: number };
  incomeSourceData: IncomeSourceItem[];
  totalMonthlyExpense: number;
  totalDedicatedSavings: number;
  totalMonthlyIncome: number;
  dailyBudget: number;
  currency: string;
  width: number;
  expenses: Expense[];
  income: Income[];
  categories: Category[];
  budgets: Budget[];
  goals: Goal[];
  budget?: Budget;
  selectedMonth: string;
  firstDayOfMonth: number;
  onSelectMonth?: (monthKey: string) => void;
  onAddExpense?: () => void;
}

const SUB_TABS: {
  id: ChartSubTab;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}[] = [
  { id: 'monthly', label: 'المقارنة الشهرية', icon: CalendarRange },
  { id: 'savings', label: 'المدخرات والأهداف', icon: PiggyBank },
  { id: 'daily', label: 'التدفق اليومي', icon: BarChart3 },
  { id: 'cumulative', label: 'الرصيد التراكمي', icon: TrendingUp },
];

export const ChartsSection: React.FC<ChartsSectionProps> = React.memo(({
  chartSubTab,
  setChartSubTab,
  dailyData,
  categoryData,
  byTypeTotals,
  incomeSourceData,
  totalMonthlyExpense,
  totalDedicatedSavings,
  totalMonthlyIncome,
  dailyBudget,
  currency,
  width,
  expenses,
  income,
  categories,
  budgets,
  goals,
  budget,
  selectedMonth,
  firstDayOfMonth,
  onSelectMonth,
  onAddExpense,
}) => {
  const { hideBalances } = useAppContext();
  const uid = useId().replace(/:/g, '');
  const categorySpentMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of categoryData) {
      map[item.id] = item.value;
    }
    return map;
  }, [categoryData]);
  const [dailyVisible, setDailyVisible] = useState({
    incomeAmount: true,
    expenseAmount: true,
    savingsAmount: true,
  });
  const [expenseDonutMode, setExpenseDonutMode] = useState<'category' | 'rule'>('category');
  const [hoveredCatIdx, setHoveredCatIdx] = useState<number | null>(null);
  const [hoveredIncIdx, setHoveredIncIdx] = useState<number | null>(null);

  const isMobile = width < 640;

  const hasDailyActivity = useMemo(
    () =>
      (dailyData || []).some(
        (d) => (d.expenseAmount || 0) > 0 || (d.incomeAmount || 0) > 0 || (d.savingsAmount || 0) > 0
      ),
    [dailyData]
  );

  const hasDailySavings = useMemo(
    () => (dailyData || []).some((d) => (d.savingsAmount || 0) > 0),
    [dailyData]
  );

  const dailyTickInterval = useMemo(() => {
    const len = dailyData?.length || 0;
    if (len <= 10) return 0;
    if (len <= 31) return isMobile ? 4 : 2;
    if (len <= 100) return isMobile ? 14 : 7;
    return isMobile ? 45 : 25;
  }, [dailyData, isMobile]);

  const cumulativeData = useMemo(() => {
    let runningNet = 0;
    let runningExpense = 0;
    return (dailyData || []).map((d) => {
      const inc = d.incomeAmount || 0;
      const exp = d.expenseAmount || 0;
      runningNet += inc - exp;
      runningExpense += exp;
      return {
        ...d,
        cumulativeBalance: Math.round(runningNet * 1000) / 1000,
        cumulativeExpense: Math.round(runningExpense * 1000) / 1000,
      };
    });
  }, [dailyData]);

  const rule503020Data = useMemo(() => {
    const total = byTypeTotals.need + byTypeTotals.want + byTypeTotals.saving;
    const rows = [
      { id: 'need', name: 'الاحتياجات الضرورية', value: byTypeTotals.need, color: '#6366f1', ideal: '50%' },
      { id: 'want', name: 'الرغبات والكماليات', value: byTypeTotals.want, color: '#f59e0b', ideal: '30%' },
      { id: 'saving', name: 'إيداعات الادخار', value: byTypeTotals.saving, color: '#10b981', ideal: '20%' },
    ];
    return rows
      .filter((r) => r.value > 0)
      .map((r) => ({
        ...r,
        percent: total > 0 ? Math.round((r.value / total) * 100) : 0,
      }));
  }, [byTypeTotals]);

  const expenseDonutTotal = useMemo(() => {
    if (expenseDonutMode === 'rule') {
      return byTypeTotals.need + byTypeTotals.want + byTypeTotals.saving;
    }
    return totalMonthlyExpense;
  }, [expenseDonutMode, byTypeTotals, totalMonthlyExpense]);

  const expenseDonutItems = useMemo(() => {
    if (expenseDonutMode === 'rule') return rule503020Data;
    return (categoryData || []).slice(0, 7).map((c) => ({
      id: c.id,
      name: c.name,
      value: c.value,
      color: c.color,
      percent: Math.round(c.percent),
    }));
  }, [expenseDonutMode, rule503020Data, categoryData]);

  const incomeDonutItems = useMemo(() => {
    const total = totalMonthlyIncome > 0 ? totalMonthlyIncome : 1;
    return (incomeSourceData || []).slice(0, 6).map((s) => ({
      ...s,
      percent: Math.round((s.value / total) * 100),
    }));
  }, [incomeSourceData, totalMonthlyIncome]);

  const budgetVsActualData = useMemo(() => {
    const catBudgets = budget?.categoryBudgets;
    if (!catBudgets) return [];
    const spentMap = new Map(categoryData.map((c) => [c.id, c.value]));
    return categories
      .filter((c) => c.type !== 'saving')
      .map((c) => {
        const limit = Number(catBudgets[c.id]) || 0;
        const spent = spentMap.get(c.id) || 0;
        return {
          id: c.id,
          name: c.name,
          shortName: c.name.length > 16 ? `${c.name.slice(0, 15)}…` : c.name,
          budgeted: limit,
          spent,
          ratio: limit > 0 ? Math.round((spent / limit) * 100) : 0,
        };
      })
      .filter((r) => r.budgeted > 0)
      .sort((a, b) => b.ratio - a.ratio)
      .slice(0, 7);
  }, [budget, categories, categoryData]);

  const activeExpenseSlice = hoveredCatIdx !== null ? expenseDonutItems[hoveredCatIdx] : null;
  const activeIncomeSlice = hoveredIncIdx !== null ? incomeDonutItems[hoveredIncIdx] : null;

  const toggleDaily = (key: keyof typeof dailyVisible) => {
    hapticFeedback('light');
    setDailyVisible((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (!next.incomeAmount && !next.expenseAmount && !(hasDailySavings && next.savingsAmount)) {
        return prev;
      }
      return next;
    });
  };

  return (
    <div className="space-y-5 text-right w-full font-tajawal" dir="rtl">
      {/* Sub-tab Switcher Bar */}
      <div className="flex items-center gap-1.5 p-1.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-x-auto no-scrollbar">
        {SUB_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = chartSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                hapticFeedback('light');
                setChartSubTab(tab.id);
              }}
              className={cn(
                'flex-1 min-w-[125px] sm:min-w-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0',
                active
                  ? 'bg-emerald-600 text-white shadow-xs font-black'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              )}
            >
              <Icon size={14} className="shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. Primary Interactive Chart Panel */}
      {chartSubTab === 'monthly' && (
        <SavingsTrendChart
          key="monthly-flow"
          expenses={expenses}
          income={income}
          categories={categories}
          budgets={budgets}
          goals={goals}
          currency={currency}
          anchorMonth={selectedMonth}
          firstDayOfMonth={firstDayOfMonth}
          initialWindow="6m"
          initialMode="flow"
          selectedMonthKey={selectedMonth}
          onSelectMonth={onSelectMonth}
          onAddExpense={onAddExpense}
          title="المقارنة الشهرية للمصاريف والدخل والمدخرات"
          subtitle="اضغط على أي شهر لعرض تفاصيله، أو فعّل وأخفِ السلاسل البيانية من الأزرار أدناه"
        />
      )}

      {chartSubTab === 'savings' && (
        <SavingsTrendChart
          key="savings-growth"
          expenses={expenses}
          income={income}
          categories={categories}
          budgets={budgets}
          goals={goals}
          currency={currency}
          anchorMonth={selectedMonth}
          firstDayOfMonth={firstDayOfMonth}
          initialWindow="6m"
          initialMode="cumulative"
          showGoals
          selectedMonthKey={selectedMonth}
          onSelectMonth={onSelectMonth}
          onAddExpense={onAddExpense}
          title="تحليل نمو المدخرات ومعدل الادخار الشهري"
          subtitle="تتبّع تراكم صافي الادخار وإيداعات الأهداف مقارنة بمعدل الادخار المستهدف (20%)"
        />
      )}

      {(chartSubTab === 'daily' || chartSubTab === 'cumulative') && (
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden w-full">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
            <div className="flex items-start gap-2.5">
              <div className="p-2.5 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-2xl border border-indigo-100 dark:border-indigo-900/50 shrink-0">
                {chartSubTab === 'daily' ? <BarChart3 size={18} /> : <TrendingUp size={18} />}
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                  {chartSubTab === 'daily'
                    ? 'حركة التدفقات اليومية (الدخل، المصاريف، والادخار)'
                    : 'المنحنى التراكمي لصافي الرصيد والمصاريف'}
                </h3>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                  متابعة يومية دقيقة لوتيرة الصرف وتراكم السيولة خلال الفترة المختارة
                </p>
              </div>
            </div>

            {chartSubTab === 'daily' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <SeriesTogglePill
                  label="الدخل"
                  color={CHART_COLORS.income}
                  active={dailyVisible.incomeAmount}
                  onClick={() => toggleDaily('incomeAmount')}
                />
                <SeriesTogglePill
                  label="المصاريف"
                  color={CHART_COLORS.expense}
                  active={dailyVisible.expenseAmount}
                  onClick={() => toggleDaily('expenseAmount')}
                />
                {hasDailySavings && (
                  <SeriesTogglePill
                    label="ادخار أهداف"
                    color={CHART_COLORS.dedicatedSavings}
                    active={dailyVisible.savingsAmount}
                    onClick={() => toggleDaily('savingsAmount')}
                  />
                )}
              </div>
            )}
          </div>

          <div className="h-64 sm:h-76 w-full min-w-0">
            {!hasDailyActivity ? (
              <ChartEmptyState
                title="لا توجد عمليات مسجلة في هذه الفترة"
                description="أضف مصروفاً أو دخلاً لرؤية الحركة اليومية والمنحنى التراكمي."
                actionLabel={onAddExpense ? 'إضافة عملية' : undefined}
                onAction={onAddExpense}
              />
            ) : chartSubTab === 'daily' ? (
              <div dir="ltr" className="w-full h-full">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart data={dailyData} margin={{ top: 10, right: 10, left: 0, bottom: 2 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={CHART_COLORS.grid} opacity={0.35} />
                    <XAxis
                      dataKey="date"
                      axisLine={false}
                      tickLine={false}
                      interval={dailyTickInterval}
                      tick={{ fontSize: 10, fontWeight: 700, fill: CHART_COLORS.tick }}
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
                          labelFormatter={(lbl, row) =>
                            String((row as { fullDate?: string } | undefined)?.fullDate || lbl || '')
                          }
                          seriesMeta={{
                            incomeAmount: { label: 'المقبوضات (الدخل)', color: CHART_COLORS.income },
                            expenseAmount: { label: 'المصاريف الفعلية', color: CHART_COLORS.expense },
                            savingsAmount: { label: 'إيداعات الأهداف', color: CHART_COLORS.dedicatedSavings },
                          }}
                        />
                      }
                    />
                    {dailyBudget > 0 && dailyData.length <= 45 && (
                      <ReferenceLine
                        y={dailyBudget}
                        stroke={CHART_COLORS.budget}
                        strokeDasharray="4 3"
                        label={{
                          value: `الحد اليومي`,
                          fill: CHART_COLORS.budget,
                          fontSize: 10,
                          fontWeight: 700,
                          position: 'insideTopRight',
                        }}
                      />
                    )}
                    {dailyVisible.incomeAmount && (
                      <Bar
                        dataKey="incomeAmount"
                        fill={CHART_COLORS.income}
                        radius={[4, 4, 0, 0]}
                        maxBarSize={14}
                      />
                    )}
                    {dailyVisible.expenseAmount && (
                      <Bar
                        dataKey="expenseAmount"
                        fill={CHART_COLORS.expense}
                        radius={[4, 4, 0, 0]}
                        maxBarSize={14}
                      />
                    )}
                    {hasDailySavings && dailyVisible.savingsAmount && (
                      <Bar
                        dataKey="savingsAmount"
                        fill={CHART_COLORS.dedicatedSavings}
                        radius={[4, 4, 0, 0]}
                        maxBarSize={14}
                      />
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div dir="ltr" className="w-full h-full">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <AreaChart data={cumulativeData} margin={{ top: 10, right: 10, left: 0, bottom: 2 }}>
                    <defs>
                      <linearGradient id={`cumBal-${uid}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={CHART_COLORS.savingsRate} stopOpacity={0.35} />
                        <stop offset="95%" stopColor={CHART_COLORS.savingsRate} stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id={`cumExp-${uid}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={CHART_COLORS.expense} stopOpacity={0.22} />
                        <stop offset="95%" stopColor={CHART_COLORS.expense} stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={CHART_COLORS.grid} opacity={0.35} />
                    <XAxis
                      dataKey="date"
                      axisLine={false}
                      tickLine={false}
                      interval={dailyTickInterval}
                      tick={{ fontSize: 10, fontWeight: 700, fill: CHART_COLORS.tick }}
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
                          labelFormatter={(lbl, row) =>
                            String((row as { fullDate?: string } | undefined)?.fullDate || lbl || '')
                          }
                          seriesMeta={{
                            cumulativeBalance: { label: 'صافي الرصيد التراكمي', color: CHART_COLORS.savingsRate, sign: true },
                            cumulativeExpense: { label: 'المصاريف التراكمية', color: CHART_COLORS.expense },
                          }}
                        />
                      }
                    />
                    <Area
                      type="monotone"
                      dataKey="cumulativeBalance"
                      stroke={CHART_COLORS.savingsRate}
                      strokeWidth={2.5}
                      fill={`url(#cumBal-${uid})`}
                      activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }}
                    />
                    <Area
                      type="monotone"
                      dataKey="cumulativeExpense"
                      stroke={CHART_COLORS.expense}
                      strokeWidth={2}
                      strokeDasharray="4 3"
                      fill={`url(#cumExp-${uid})`}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
            <div className="flex flex-wrap items-center gap-3 text-slate-500 dark:text-slate-400">
              <span>
                الدخل: <strong className="font-mono text-emerald-600 dark:text-emerald-400">{formatCurrency(totalMonthlyIncome, currency)}</strong>
              </span>
              <span>
                المصاريف: <strong className="font-mono text-rose-600 dark:text-rose-400">{formatCurrency(totalMonthlyExpense, currency)}</strong>
              </span>
              {totalDedicatedSavings > 0 && (
                <span>
                  إيداعات الأهداف: <strong className="font-mono text-cyan-600 dark:text-cyan-400">{formatCurrency(totalDedicatedSavings, currency)}</strong>
                </span>
              )}
            </div>
            <span className="text-slate-500 dark:text-slate-400">
              صافي الفترة:{' '}
              <strong
                className={cn(
                  'font-mono tabular-nums',
                  totalMonthlyIncome - totalMonthlyExpense >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                )}
              >
                {totalMonthlyIncome - totalMonthlyExpense > 0 ? '+' : ''}
                {formatCurrency(totalMonthlyIncome - totalMonthlyExpense, currency)}
              </strong>
            </span>
          </div>
        </div>
      )}

      {/* 2. Side-By-Side Interactive Distribution Donuts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Expenses Distribution (Categories / 50-30-20 toggle) */}
        <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2 min-w-0">
              <div className="p-2 bg-rose-50 dark:bg-rose-950/40 text-rose-500 rounded-xl shrink-0">
                <PieChartIcon size={16} />
              </div>
              <div className="min-w-0">
                <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
                  {expenseDonutMode === 'category' ? 'توزيع فئات المصاريف' : 'توازن الصرف والادخار'}
                </h4>
                <span className="text-[10px] font-medium text-slate-400">
                  {expenseDonutMode === 'category'
                    ? `${categoryData.length} فئات نشطة`
                    : 'قاعدة 50/30/20'}
                </span>
              </div>
            </div>

            <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl text-[10px] font-bold shrink-0">
              <button
                type="button"
                onClick={() => {
                  setExpenseDonutMode('category');
                  setHoveredCatIdx(null);
                }}
                className={cn(
                  'px-2.5 py-1 rounded-lg transition-colors cursor-pointer',
                  expenseDonutMode === 'category'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs font-black'
                    : 'text-slate-500 dark:text-slate-400'
                )}
              >
                الفئات
              </button>
              <button
                type="button"
                onClick={() => {
                  setExpenseDonutMode('rule');
                  setHoveredCatIdx(null);
                }}
                className={cn(
                  'px-2.5 py-1 rounded-lg transition-colors cursor-pointer',
                  expenseDonutMode === 'rule'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs font-black'
                    : 'text-slate-500 dark:text-slate-400'
                )}
              >
                50/30/20
              </button>
            </div>
          </div>

          {expenseDonutItems.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              <div className="h-44 relative sm:col-span-5 flex items-center justify-center" dir="ltr">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <PieChart>
                    <Pie
                      data={expenseDonutItems}
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={68}
                      paddingAngle={3}
                      dataKey="value"
                      stroke="none"
                      onMouseEnter={(_, idx) => setHoveredCatIdx(idx)}
                      onMouseLeave={() => setHoveredCatIdx(null)}
                    >
                      {expenseDonutItems.map((entry, idx) => (
                        <Cell
                          key={`ec-${entry.id}`}
                          fill={entry.color}
                          fillOpacity={hoveredCatIdx === null || hoveredCatIdx === idx ? 1 : 0.32}
                          className="cursor-pointer transition-opacity duration-150"
                        />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-3" dir="rtl">
                  <span className="text-[9px] font-bold text-slate-400 truncate max-w-full">
                    {activeExpenseSlice ? activeExpenseSlice.name : 'الإجمالي'}
                  </span>
                  <span className="text-xs font-black font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                    {formatCurrency(activeExpenseSlice ? activeExpenseSlice.value : expenseDonutTotal, currency, 0)}
                  </span>
                  {activeExpenseSlice && (
                    <span className="text-[9px] font-black font-mono text-rose-500">
                      {activeExpenseSlice.percent}%
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-1 sm:col-span-7 max-h-44 overflow-y-auto custom-scrollbar pl-1">
                {expenseDonutItems.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setHoveredCatIdx(idx)}
                    onMouseLeave={() => setHoveredCatIdx(null)}
                    onClick={() => setHoveredCatIdx(hoveredCatIdx === idx ? null : idx)}
                    className={cn(
                      'w-full flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded-xl transition-colors cursor-pointer text-right',
                      hoveredCatIdx === idx
                        ? 'bg-slate-100 dark:bg-slate-800'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                      <span className="font-bold text-slate-700 dark:text-slate-300 truncate">{item.name}</span>
                    </div>
                    <div className="font-mono font-bold tabular-nums shrink-0" dir="ltr">
                      <span className="text-slate-900 dark:text-white">{formatCurrency(item.value, currency)}</span>
                      <span className="text-[10px] text-slate-400 ml-1">({item.percent}%)</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <ChartEmptyState
              title="لا توجد عمليات صرف في هذه الفترة"
              className="min-h-[176px]"
            />
          )}
        </div>

        {/* Income Sources Distribution */}
        <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-500 rounded-xl shrink-0">
                <PieChartIcon size={16} />
              </div>
              <div>
                <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                  توزيع مصادر الدخل
                </h4>
                <span className="text-[10px] font-medium text-slate-400">
                  {incomeSourceData.length} مصادر مسجلة
                </span>
              </div>
            </div>
          </div>

          {incomeDonutItems.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              <div className="h-44 relative sm:col-span-5 flex items-center justify-center" dir="ltr">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <PieChart>
                    <Pie
                      data={incomeDonutItems}
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={68}
                      paddingAngle={3}
                      dataKey="value"
                      stroke="none"
                      onMouseEnter={(_, idx) => setHoveredIncIdx(idx)}
                      onMouseLeave={() => setHoveredIncIdx(null)}
                    >
                      {incomeDonutItems.map((entry, idx) => (
                        <Cell
                          key={`ic-${entry.name}-${idx}`}
                          fill={entry.color}
                          fillOpacity={hoveredIncIdx === null || hoveredIncIdx === idx ? 1 : 0.32}
                          className="cursor-pointer transition-opacity duration-150"
                        />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-3" dir="rtl">
                  <span className="text-[9px] font-bold text-slate-400 truncate max-w-full">
                    {activeIncomeSlice ? activeIncomeSlice.name : 'الإجمالي'}
                  </span>
                  <span className="text-xs font-black font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                    {formatCurrency(activeIncomeSlice ? activeIncomeSlice.value : totalMonthlyIncome, currency, 0)}
                  </span>
                  {activeIncomeSlice && (
                    <span className="text-[9px] font-black font-mono text-emerald-500">
                      {activeIncomeSlice.percent}%
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-1 sm:col-span-7 max-h-44 overflow-y-auto custom-scrollbar pl-1">
                {incomeDonutItems.map((source, idx) => (
                  <button
                    key={`${source.name}-${idx}`}
                    type="button"
                    onMouseEnter={() => setHoveredIncIdx(idx)}
                    onMouseLeave={() => setHoveredIncIdx(null)}
                    onClick={() => setHoveredIncIdx(hoveredIncIdx === idx ? null : idx)}
                    className={cn(
                      'w-full flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded-xl transition-colors cursor-pointer text-right',
                      hoveredIncIdx === idx
                        ? 'bg-slate-100 dark:bg-slate-800'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: source.color }} />
                      <span className="font-bold text-slate-700 dark:text-slate-300 truncate">{source.name}</span>
                    </div>
                    <div className="font-mono font-bold tabular-nums shrink-0" dir="ltr">
                      <span className="text-slate-900 dark:text-white">{formatCurrency(source.value, currency)}</span>
                      <span className="text-[10px] text-slate-400 ml-1">({source.percent}%)</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <ChartEmptyState
              title="لا توجد مصادر دخل مسجلة في هذه الفترة"
              className="min-h-[176px]"
            />
          )}
        </div>
      </div>

      {/* Interactive Category Cap Usage & Spending Share Analysis */}
      <BudgetCategoryCharts
        categories={categories}
        categorySpentMap={categorySpentMap}
        categoryBudgets={budget?.categoryBudgets || {}}
        totalSpent={totalMonthlyExpense}
        currency={currency}
        hideBalances={hideBalances}
        defaultMode="usage"
      />

      {/* 3. Budget vs Actual Category Bar Chart (shown when category budgets exist) */}
      {budgetVsActualData.length > 0 && (
        <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 rounded-xl shrink-0">
                <Target size={16} />
              </div>
              <div>
                <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                  الصرف الفعلي مقابل الميزانية المخصصة
                </h4>
                <p className="text-[10px] font-medium text-slate-400">
                  مرتّبة حسب نسبة الاستهلاك الأعلى لسرعة اكتشاف التجاوزات
                </p>
              </div>
            </div>
          </div>

          <div
            dir="ltr"
            className="w-full min-w-0"
            style={{ height: Math.max(190, Math.min(340, budgetVsActualData.length * 44)) }}
          >
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={budgetVsActualData}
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
                        spent: { label: 'المصروف الفعلي', color: CHART_COLORS.expense },
                        budgeted: { label: 'الميزانية المحددة', color: CHART_COLORS.monthB },
                      }}
                      footer={(row) => {
                        const r = row as { ratio?: number; budgeted?: number; spent?: number };
                        const rem = (r.budgeted || 0) - (r.spent || 0);
                        return (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-400">نسبة الاستهلاك:</span>
                            <span
                              className={cn(
                                'font-mono tabular-nums',
                                (r.ratio || 0) > 100
                                  ? 'text-rose-400'
                                  : (r.ratio || 0) > 85
                                  ? 'text-amber-400'
                                  : 'text-emerald-400'
                              )}
                              dir="ltr"
                            >
                              {r.ratio ?? 0}% ({rem >= 0 ? `متبقي ${formatCurrency(rem, currency, 0)}` : `تجاوز ${formatCurrency(Math.abs(rem), currency, 0)}`})
                            </span>
                          </div>
                        );
                      }}
                    />
                  }
                />
                <Bar dataKey="budgeted" fill="#cbd5e1" radius={[0, 5, 5, 0]} barSize={10} />
                <Bar dataKey="spent" radius={[0, 5, 5, 0]} barSize={10}>
                  {budgetVsActualData.map((r) => (
                    <Cell
                      key={`ba-${r.id}`}
                      fill={r.ratio > 100 ? '#f43f5e' : r.ratio > 85 ? '#f59e0b' : '#10b981'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
});

ChartsSection.displayName = 'ChartsSection';
