import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  PieChart as RechartsPieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  PieChart,
  BarChart3,
  ChevronLeft,
  SlidersHorizontal,
  Plus,
  X,
} from 'lucide-react';
import {
  CategoryBreakdownItem,
  formatCompactAxis,
} from '../../utils/monthlyAnalytics';
import { DynamicIcon } from '../DynamicIcon';
import { cn, formatCurrency, hapticFeedback } from '../../utils';

const OTHERS_SLICE_ID = '__others__';
const MASK = '••••';
const MAX_VISIBLE_SLICES = 6;

type ChartMode = 'donut' | 'bar';

interface ChartSlice {
  id: string;
  name: string;
  shortName: string;
  value: number;
  count: number;
  color: string;
  icon: string;
  percent: number;
  budgetLimit: number;
  isOthers?: boolean;
}

interface DashboardCategoryChartProps {
  items: CategoryBreakdownItem[];
  totalConsumption: number;
  cycleLabel: string;
  currency: string;
  hideBalances: boolean;
  selectedCategoryId: string | null;
  onSelectCategory: (categoryId: string | null) => void;
  onAddExpense: () => void;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: ChartSlice }>;
  currency: string;
  hideBalances: boolean;
}

const CategoryChartTooltip: React.FC<CustomTooltipProps> = ({
  active,
  payload,
  currency,
  hideBalances,
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const slice = payload[0]?.payload;
  if (!slice) return null;

  const hasCap = !slice.isOthers && slice.budgetLimit > 0;
  const capPct = hasCap ? Math.round((slice.value / slice.budgetLimit) * 100) : 0;

  return (
    <div
      dir="rtl"
      className="font-tajawal rounded-2xl bg-slate-900/95 dark:bg-slate-950/95 text-white border border-slate-700/80 shadow-xl px-3.5 py-2.5 text-right min-w-[170px] space-y-1.5"
    >
      <div className="flex items-center gap-2">
        <span
          className="w-2.5 h-2.5 rounded-full shrink-0"
          style={{ backgroundColor: slice.color }}
        />
        <span className="text-xs font-extrabold truncate">{slice.name}</span>
      </div>

      <div className="flex items-baseline justify-between gap-4">
        <span className="text-sm font-black font-mono tabular-nums" dir="ltr">
          {hideBalances ? MASK : formatCurrency(slice.value, currency)}
        </span>
        <span className="text-[11px] font-extrabold font-mono tabular-nums text-emerald-300" dir="ltr">
          {Math.round(slice.percent)}%
        </span>
      </div>

      <div className="flex items-center justify-between gap-3 text-[10px] font-semibold text-slate-300 pt-1 border-t border-white/10">
        <span>{slice.count} {slice.count === 1 ? 'عملية' : 'عمليات'}</span>
        {hasCap && (
          <span
            className={cn(
              'font-bold',
              slice.value > slice.budgetLimit
                ? 'text-rose-300'
                : capPct >= 80
                ? 'text-amber-300'
                : 'text-emerald-300'
            )}
          >
            {capPct}% من السقف
          </span>
        )}
      </div>
    </div>
  );
};

function truncateLabel(text: string, maxLen = 13): string {
  const clean = text.trim();
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 1)}…` : clean;
}

export const DashboardCategoryChart: React.FC<DashboardCategoryChartProps> = ({
  items,
  totalConsumption,
  cycleLabel,
  currency,
  hideBalances,
  selectedCategoryId,
  onSelectCategory,
  onAddExpense,
}) => {
  const [chartMode, setChartMode] = useState<ChartMode>('donut');
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const fmt = (value: number) => (hideBalances ? MASK : formatCurrency(value, currency));

  const chartData = useMemo<ChartSlice[]>(() => {
    if (items.length === 0) return [];
    const shouldGroup = items.length > MAX_VISIBLE_SLICES + 1;
    const head = shouldGroup ? items.slice(0, MAX_VISIBLE_SLICES) : items;
    const tail = shouldGroup ? items.slice(MAX_VISIBLE_SLICES) : [];

    const mapped: ChartSlice[] = head.map((item) => ({
      id: item.id,
      name: item.name,
      shortName: truncateLabel(item.name, 14),
      value: item.value,
      count: item.count,
      color: item.color,
      icon: item.icon,
      percent: item.percent,
      budgetLimit: item.budgetLimit,
    }));

    if (tail.length > 0) {
      const othersValue = tail.reduce((sum, it) => sum + it.value, 0);
      const othersCount = tail.reduce((sum, it) => sum + it.count, 0);
      const othersPercent =
        totalConsumption > 0 ? Math.round((othersValue / totalConsumption) * 1000) / 10 : 0;
      mapped.push({
        id: OTHERS_SLICE_ID,
        name: `فئات أخرى (${tail.length})`,
        shortName: 'أخرى',
        value: Math.round(othersValue * 1000) / 1000,
        count: othersCount,
        color: '#94a3b8',
        icon: 'MoreHorizontal',
        percent: othersPercent,
        budgetLimit: 0,
        isOthers: true,
      });
    }

    return mapped;
  }, [items, totalConsumption]);

  const totalTxCount = useMemo(
    () => items.reduce((sum, item) => sum + item.count, 0),
    [items]
  );

  const activeId = hoveredId ?? selectedCategoryId;
  const activeSlice = useMemo(
    () => (activeId ? chartData.find((s) => s.id === activeId) ?? null : null),
    [activeId, chartData]
  );

  const handleSliceClick = (slice: ChartSlice) => {
    if (slice.isOthers) return;
    hapticFeedback('light');
    onSelectCategory(selectedCategoryId === slice.id ? null : slice.id);
  };

  const barChartHeight = Math.min(300, Math.max(210, chartData.length * 40));

  return (
    <section
      aria-label="توزيع المصاريف حسب الفئات"
      className="card rounded-3xl font-tajawal space-y-4"
      dir="rtl"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              توزيع المصاريف حسب الفئات
            </h2>
            {selectedCategoryId && (
              <button
                type="button"
                onClick={() => {
                  hapticFeedback('light');
                  onSelectCategory(null);
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors cursor-pointer"
              >
                <span>إلغاء التحديد</span>
                <X size={11} />
              </button>
            )}
          </div>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
            {items.length > 0
              ? `دورة ${cycleLabel} • ${items.length} ${items.length === 1 ? 'فئة' : 'فئات'} • ${totalTxCount} ${totalTxCount === 1 ? 'عملية' : 'عمليات'}`
              : `دورة ${cycleLabel}`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {items.length > 0 && (
            <div
              role="group"
              aria-label="نوع الرسم البياني"
              className="inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70"
            >
              <button
                type="button"
                onClick={() => {
                  hapticFeedback('light');
                  setChartMode('donut');
                }}
                aria-pressed={chartMode === 'donut'}
                className={cn(
                  'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer',
                  chartMode === 'donut'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                )}
              >
                <PieChart size={13} />
                <span>دائري</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  hapticFeedback('light');
                  setChartMode('bar');
                }}
                aria-pressed={chartMode === 'bar'}
                className={cn(
                  'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer',
                  chartMode === 'bar'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                )}
              >
                <BarChart3 size={13} />
                <span>أعمدة</span>
              </button>
            </div>
          )}

          <Link
            to="/categories"
            aria-label="إدارة الفئات"
            title="إدارة الفئات"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <SlidersHorizontal size={15} />
          </Link>

          <Link
            to="/analytics"
            className="inline-flex items-center gap-0.5 text-xs font-extrabold text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap"
          >
            <span>التحليلات</span>
            <ChevronLeft size={14} />
          </Link>
        </div>
      </div>

      {/* Body */}
      {chartData.length === 0 ? (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 py-6 px-5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700/70">
          <div className="flex items-center gap-3.5 text-center sm:text-right flex-col sm:flex-row">
            <div className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center text-slate-400 shrink-0">
              <PieChart size={22} />
            </div>
            <div>
              <p className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
                لا توجد مصاريف مصنّفة لهذا الشهر بعد
              </p>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                أضف أول مصروف ليظهر توزيع إنفاقك تلقائياً عبر الرسم البياني التفاعلي.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onAddExpense}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors shrink-0 cursor-pointer"
          >
            <Plus size={15} />
            <span>إضافة مصروف</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          {/* Interactive Recharts Canvas */}
          <div className="lg:col-span-5">
            {chartMode === 'donut' ? (
              <div
                className="relative h-56 sm:h-60 w-full flex items-center justify-center"
                dir="ltr"
                onMouseLeave={() => setHoveredId(null)}
              >
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <RechartsPieChart>
                    <Pie
                      data={chartData}
                      cx="50%"
                      cy="50%"
                      innerRadius="62%"
                      outerRadius="88%"
                      paddingAngle={chartData.length > 1 ? 3 : 0}
                      cornerRadius={6}
                      dataKey="value"
                      nameKey="name"
                      stroke="none"
                      isAnimationActive
                      animationDuration={450}
                      onMouseEnter={(_, idx) => {
                        const target = chartData[idx];
                        if (target) setHoveredId(target.id);
                      }}
                      onMouseLeave={() => setHoveredId(null)}
                      onClick={(_, idx) => {
                        const target = chartData[idx];
                        if (target) handleSliceClick(target);
                      }}
                    >
                      {chartData.map((entry) => {
                        const isDimmed = activeId !== null && activeId !== entry.id;
                        const isSelected = selectedCategoryId === entry.id;
                        return (
                          <Cell
                            key={entry.id}
                            fill={entry.color}
                            fillOpacity={isDimmed ? 0.28 : 1}
                            stroke={isSelected ? entry.color : 'none'}
                            strokeWidth={isSelected ? 4 : 0}
                            className={cn(
                              'transition-opacity duration-150 outline-none',
                              entry.isOthers ? 'cursor-default' : 'cursor-pointer'
                            )}
                          />
                        );
                      })}
                    </Pie>
                    <Tooltip
                      content={
                        <CategoryChartTooltip
                          currency={currency}
                          hideBalances={hideBalances}
                        />
                      }
                    />
                  </RechartsPieChart>
                </ResponsiveContainer>

                {/* Dynamic Center Readout */}
                <div
                  className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-10"
                  dir="rtl"
                >
                  <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 truncate max-w-full">
                    {activeSlice ? activeSlice.name : 'إجمالي المصاريف'}
                  </span>
                  <span
                    className="text-base sm:text-lg font-black font-mono tabular-nums text-slate-900 dark:text-white mt-0.5 truncate max-w-full"
                    dir="ltr"
                  >
                    {fmt(activeSlice ? activeSlice.value : totalConsumption)}
                  </span>
                  <span className="text-[11px] font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">
                    {activeSlice
                      ? `${Math.round(activeSlice.percent)}%`
                      : `${totalTxCount} ${totalTxCount === 1 ? 'عملية' : 'عمليات'}`}
                  </span>
                </div>
              </div>
            ) : (
              <div
                className="w-full"
                style={{ height: barChartHeight }}
                dir="ltr"
                onMouseLeave={() => setHoveredId(null)}
              >
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart
                    data={chartData}
                    layout="vertical"
                    margin={{ top: 4, right: 14, left: 4, bottom: 4 }}
                    barCategoryGap="22%"
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      horizontal={false}
                      stroke="rgba(148, 163, 184, 0.2)"
                    />
                    <XAxis
                      type="number"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 10, fill: '#94a3b8' }}
                      tickFormatter={(v) => (hideBalances ? '••' : formatCompactAxis(Number(v)))}
                    />
                    <YAxis
                      type="category"
                      dataKey="shortName"
                      width={86}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fontWeight: 700, fill: '#64748b' }}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                      content={
                        <CategoryChartTooltip
                          currency={currency}
                          hideBalances={hideBalances}
                        />
                      }
                    />
                    <Bar
                      dataKey="value"
                      radius={[0, 8, 8, 0]}
                      maxBarSize={22}
                      animationDuration={400}
                      onMouseEnter={(_, idx) => {
                        const target = chartData[idx];
                        if (target) setHoveredId(target.id);
                      }}
                      onMouseLeave={() => setHoveredId(null)}
                      onClick={(_, idx) => {
                        const target = chartData[idx];
                        if (target) handleSliceClick(target);
                      }}
                    >
                      {chartData.map((entry) => {
                        const isDimmed = activeId !== null && activeId !== entry.id;
                        return (
                          <Cell
                            key={entry.id}
                            fill={entry.color}
                            fillOpacity={isDimmed ? 0.3 : 1}
                            className={cn(
                              'transition-opacity duration-150',
                              entry.isOthers ? 'cursor-default' : 'cursor-pointer'
                            )}
                          />
                        );
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Interactive Synced Legend / Category Breakdown */}
          <div className="lg:col-span-7 space-y-1.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {chartData.map((slice) => {
                const isSelected = selectedCategoryId === slice.id;
                const isActive = activeId === slice.id;
                const isDimmed = activeId !== null && !isActive;
                const hasCap = !slice.isOthers && slice.budgetLimit > 0;
                const capPct = hasCap ? Math.round((slice.value / slice.budgetLimit) * 100) : 0;
                const barWidth = hasCap
                  ? Math.min(100, capPct)
                  : Math.min(100, Math.round(slice.percent));
                const isOverCap = hasCap && slice.value > slice.budgetLimit;
                const isWarnCap = hasCap && !isOverCap && capPct >= 80;

                return (
                  <button
                    key={slice.id}
                    type="button"
                    disabled={slice.isOthers}
                    onMouseEnter={() => setHoveredId(slice.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onFocus={() => setHoveredId(slice.id)}
                    onBlur={() => setHoveredId(null)}
                    onClick={() => handleSliceClick(slice)}
                    aria-pressed={isSelected}
                    className={cn(
                      'w-full text-right p-2.5 rounded-2xl border transition-all space-y-1.5',
                      slice.isOthers ? 'cursor-default' : 'cursor-pointer',
                      isSelected
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-400/70 dark:border-emerald-600/70'
                        : isActive
                        ? 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700'
                        : 'bg-white dark:bg-slate-900/50 border-slate-100 dark:border-slate-800/80 hover:border-slate-200 dark:hover:border-slate-700',
                      isDimmed && 'opacity-55'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: `${slice.color}18`,
                            color: slice.color,
                          }}
                        >
                          <DynamicIcon name={slice.icon} size={15} animate={false} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
                            {slice.name}
                          </p>
                          <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 truncate">
                            {hasCap
                              ? `${capPct}% من ${fmt(slice.budgetLimit)}`
                              : `${slice.count} ${slice.count === 1 ? 'عملية' : 'عمليات'}`}
                          </p>
                        </div>
                      </div>

                      <div className="text-left shrink-0">
                        <span
                          className="block text-xs font-black font-mono tabular-nums text-slate-900 dark:text-white"
                          dir="ltr"
                        >
                          {fmt(slice.value)}
                        </span>
                        <span
                          className={cn(
                            'block text-[10px] font-extrabold font-mono tabular-nums',
                            isOverCap
                              ? 'text-rose-600 dark:text-rose-400'
                              : isWarnCap
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-slate-500 dark:text-slate-400'
                          )}
                          dir="ltr"
                        >
                          {Math.round(slice.percent)}%
                        </span>
                      </div>
                    </div>

                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-300',
                          isOverCap ? 'bg-rose-500' : isWarnCap ? 'bg-amber-500' : ''
                        )}
                        style={{
                          width: `${barWidth}%`,
                          ...(isOverCap || isWarnCap ? {} : { backgroundColor: slice.color }),
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 px-1 pt-0.5">
              اضغط على أي فئة لتصفية آخر العمليات أدناه
            </p>
          </div>
        </div>
      )}
    </section>
  );
};
