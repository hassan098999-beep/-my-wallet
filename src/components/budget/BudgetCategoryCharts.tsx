import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import {
  PieChart as PieChartIcon,
  BarChart3,
  GitCompareArrows,
  TrendingUp,
  AlertTriangle,
  Layers,
} from 'lucide-react';
import { Category } from '../../types';
import { cn, formatCurrency, hapticFeedback } from '../../utils';
import { formatCompactAxis } from '../../utils/monthlyAnalytics';

type ChartViewMode = 'share' | 'usage' | 'compare';

interface CategoryChartDatum {
  id: string;
  name: string;
  shortName: string;
  spent: number;
  limit: number;
  sharePercent: number;
  usagePercent: number;
  color: string;
  isSaving: boolean;
  isOver: boolean;
  isWarning: boolean;
}

interface BudgetCategoryChartsProps {
  categories: Category[];
  categorySpentMap: Record<string, number>;
  categoryBudgets: Record<string, number>;
  totalSpent: number;
  currency: string;
  thresholdPercent?: number;
  hideBalances?: boolean;
  monthLabel?: string;
  defaultMode?: ChartViewMode;
  onSelectCategory?: (categoryId: string) => void;
}

const MASK = '••••';
const MAX_DONUT_SLICES = 8;

const truncateLabel = (name: string, max = 14) =>
  name.length > max ? `${name.slice(0, max - 1)}…` : name;

interface TooltipPayloadEntry {
  payload?: CategoryChartDatum;
}

interface ShareTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  currency: string;
  hideBalances: boolean;
  mode: ChartViewMode;
  thresholdPercent: number;
}

const CustomCategoryTooltip: React.FC<ShareTooltipProps> = ({
  active,
  payload,
  currency,
  hideBalances,
  mode,
  thresholdPercent,
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  const fmt = (val: number) => (hideBalances ? MASK : formatCurrency(val, currency));
  const diff = item.limit - item.spent;

  return (
    <div
      dir="rtl"
      className="font-tajawal rounded-2xl bg-slate-900 dark:bg-slate-950 text-white border border-slate-700/80 shadow-xl px-3.5 py-2.5 text-right min-w-[185px] space-y-1.5"
    >
      <div className="flex items-center gap-2">
        <span
          className="w-2.5 h-2.5 rounded-full shrink-0"
          style={{ backgroundColor: item.color }}
        />
        <span className="text-xs font-black truncate">{item.name}</span>
      </div>

      {mode === 'share' && (
        <div className="flex items-baseline justify-between gap-4 pt-0.5">
          <span className="text-sm font-black font-mono tabular-nums" dir="ltr">
            {fmt(item.spent)}
          </span>
          <span className="text-xs font-black font-mono tabular-nums text-emerald-300" dir="ltr">
            {item.sharePercent.toFixed(1)}%
          </span>
        </div>
      )}

      {mode === 'usage' && (
        <div className="space-y-1 pt-0.5 text-[11px]">
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-300">نسبة الاستهلاك:</span>
            <span
              dir="ltr"
              className={cn(
                'font-black font-mono tabular-nums',
                item.isSaving
                  ? 'text-emerald-300'
                  : item.usagePercent >= 100
                  ? 'text-rose-300'
                  : item.usagePercent >= thresholdPercent
                  ? 'text-amber-300'
                  : 'text-emerald-300'
              )}
            >
              {item.usagePercent.toFixed(0)}%
            </span>
          </div>
          <div className="flex items-center justify-between gap-3 font-mono tabular-nums">
            <span className="font-tajawal text-slate-400">المصروف / السقف:</span>
            <span dir="ltr" className="font-bold">
              {fmt(item.spent)} / {fmt(item.limit)}
            </span>
          </div>
        </div>
      )}

      {mode === 'compare' && (
        <div className="space-y-1 pt-0.5 text-[11px]">
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-300">المصروف:</span>
            <span dir="ltr" className="font-black font-mono tabular-nums text-rose-300">
              {fmt(item.spent)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-300">المخصص:</span>
            <span dir="ltr" className="font-black font-mono tabular-nums text-indigo-300">
              {fmt(item.limit)}
            </span>
          </div>
          {item.limit > 0 && (
            <div className="flex items-center justify-between gap-3 pt-1 border-t border-white/10">
              <span className="text-slate-400">{diff >= 0 ? 'المتبقي:' : 'التجاوز:'}</span>
              <span
                dir="ltr"
                className={cn(
                  'font-black font-mono tabular-nums',
                  diff >= 0 ? 'text-emerald-300' : 'text-rose-300'
                )}
              >
                {fmt(Math.abs(diff))}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const BudgetCategoryCharts: React.FC<BudgetCategoryChartsProps> = React.memo(
  ({
    categories,
    categorySpentMap,
    categoryBudgets,
    totalSpent,
    currency,
    thresholdPercent = 80,
    hideBalances = false,
    monthLabel,
    defaultMode = 'share',
    onSelectCategory,
  }) => {
    const [mode, setMode] = useState<ChartViewMode>(defaultMode);
    const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

    const fmt = (val: number) => (hideBalances ? MASK : formatCurrency(val, currency));

    const allCategoryData = useMemo<CategoryChartDatum[]>(() => {
      const safeTotal = totalSpent > 0 ? totalSpent : 0;
      return categories
        .map((cat) => {
          const spent = Math.max(0, categorySpentMap[cat.id] || 0);
          const limit = Math.max(0, categoryBudgets[cat.id] || 0);
          const sharePercent = safeTotal > 0 ? (spent / safeTotal) * 100 : 0;
          const usagePercent = limit > 0 ? (spent / limit) * 100 : 0;
          const isSaving = cat.type === 'saving';
          return {
            id: cat.id,
            name: cat.name,
            shortName: truncateLabel(cat.name),
            spent,
            limit,
            sharePercent,
            usagePercent,
            color: cat.color || '#6366f1',
            isSaving,
            isOver: !isSaving && limit > 0 && spent > limit,
            isWarning: !isSaving && limit > 0 && usagePercent >= thresholdPercent && spent <= limit,
          };
        })
        .filter((d) => d.spent > 0 || d.limit > 0);
    }, [categories, categorySpentMap, categoryBudgets, totalSpent, thresholdPercent]);

    // Data for Share Donut (only categories with spending > 0, grouping tiny tail into "أخرى")
    const shareData = useMemo<CategoryChartDatum[]>(() => {
      const withSpend = allCategoryData
        .filter((d) => d.spent > 0)
        .sort((a, b) => b.spent - a.spent);

      if (withSpend.length <= MAX_DONUT_SLICES) return withSpend;

      const top = withSpend.slice(0, MAX_DONUT_SLICES - 1);
      const rest = withSpend.slice(MAX_DONUT_SLICES - 1);
      const restSpent = rest.reduce((s, x) => s + x.spent, 0);
      const restLimit = rest.reduce((s, x) => s + x.limit, 0);
      const restShare = totalSpent > 0 ? (restSpent / totalSpent) * 100 : 0;

      return [
        ...top,
        {
          id: '__others__',
          name: `أخرى (${rest.length} فئات)`,
          shortName: 'أخرى',
          spent: restSpent,
          limit: restLimit,
          sharePercent: restShare,
          usagePercent: restLimit > 0 ? (restSpent / restLimit) * 100 : 0,
          color: '#94a3b8',
          isSaving: false,
          isOver: false,
          isWarning: false,
        },
      ];
    }, [allCategoryData, totalSpent]);

    // Data for Cap Usage % Horizontal BarChart
    const usageData = useMemo<CategoryChartDatum[]>(() => {
      return allCategoryData
        .filter((d) => d.limit > 0)
        .sort((a, b) => b.usagePercent - a.usagePercent)
        .slice(0, 10);
    }, [allCategoryData]);

    // Data for Spent vs Allocated Grouped BarChart
    const compareData = useMemo<CategoryChartDatum[]>(() => {
      return [...allCategoryData]
        .sort((a, b) => Math.max(b.spent, b.limit) - Math.max(a.spent, a.limit))
        .slice(0, 8);
    }, [allCategoryData]);

    const topCategory = shareData.find((d) => d.id !== '__others__') || shareData[0] || null;
    const activeSlice = hoveredIdx !== null ? shareData[hoveredIdx] || null : null;
    const overCapCount = allCategoryData.filter((d) => d.isOver).length;
    const activeSpendCount = allCategoryData.filter((d) => d.spent > 0).length;

    const usageChartHeight = Math.max(220, usageData.length * 42);
    const compareChartHeight = Math.max(240, 260);
    const maxUsageDomain = useMemo(() => {
      const highest = usageData.reduce((m, d) => Math.max(m, d.usagePercent), 100);
      return Math.min(200, Math.max(100, Math.ceil(highest / 20) * 20));
    }, [usageData]);

    const handleCategoryClick = (id: string) => {
      if (!onSelectCategory || id === '__others__') return;
      hapticFeedback('light');
      onSelectCategory(id);
    };

    const modeTabs: {
      id: ChartViewMode;
      label: string;
      icon: React.ComponentType<{ size?: number; className?: string }>;
    }[] = [
      { id: 'share', label: 'نسبة الصرف', icon: PieChartIcon },
      { id: 'usage', label: 'استهلاك السقف', icon: BarChart3 },
      { id: 'compare', label: 'مصروف مقابل مخصص', icon: GitCompareArrows },
    ];

    return (
      <div
        dir="rtl"
        className="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4 font-tajawal"
      >
        {/* Header & Mode Switcher */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <PieChartIcon size={20} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                تحليل الصرف الشهري حسب الفئات
              </h3>
              <p className="text-[11px] text-slate-400 font-semibold truncate">
                {monthLabel ? `توزيع مصاريف ${monthLabel} — انقر أو مرّر على أي فئة لعرض التفاصيل` : 'رسوم بيانية تفاعلية لنسبة الصرف واستهلاك السقف المخصص'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 overflow-x-auto no-scrollbar shrink-0">
            {modeTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    hapticFeedback('light');
                    setHoveredIdx(null);
                    setMode(tab.id);
                  }}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-black whitespace-nowrap transition-colors cursor-pointer shrink-0',
                    isActive
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-300 shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  )}
                >
                  <Icon size={13} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick Insight Pills */}
        {(topCategory || overCapCount > 0 || activeSpendCount > 0) && (
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
            {topCategory && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-slate-700/70">
                <TrendingUp size={12} className="text-indigo-500 shrink-0" />
                <span>الأعلى صرفاً:</span>
                <span className="font-black" style={{ color: topCategory.color }}>
                  {topCategory.name}
                </span>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400" dir="ltr">
                  ({topCategory.sharePercent.toFixed(1)}%)
                </span>
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700/70">
              <Layers size={12} className="text-emerald-500 shrink-0" />
              <span>{activeSpendCount} فئات بها إنفاق</span>
            </span>
            {overCapCount > 0 && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60">
                <AlertTriangle size={12} className="shrink-0" />
                <span>{overCapCount} تجاوزت السقف المخصص</span>
              </span>
            )}
          </div>
        )}

        {/* Mode 1: Interactive Share Donut Chart */}
        {mode === 'share' && (
          <>
            {shareData.length === 0 ? (
              <div className="py-10 text-center rounded-2xl bg-slate-50 dark:bg-slate-800/40 text-xs font-bold text-slate-400">
                لا توجد مصاريف مسجلة في هذا الشهر لعرض نسب الفئات بعد
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-5 h-56 relative flex items-center justify-center" dir="ltr">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <PieChart>
                      <Pie
                        data={shareData}
                        cx="50%"
                        cy="50%"
                        innerRadius="58%"
                        outerRadius="86%"
                        paddingAngle={2.5}
                        dataKey="spent"
                        nameKey="name"
                        stroke="none"
                        isAnimationActive={true}
                        animationDuration={450}
                        onMouseEnter={(_, idx) => setHoveredIdx(idx)}
                        onMouseLeave={() => setHoveredIdx(null)}
                        onClick={(_, idx) => {
                          const target = shareData[idx];
                          if (target) handleCategoryClick(target.id);
                        }}
                      >
                        {shareData.map((entry, idx) => (
                          <Cell
                            key={entry.id}
                            fill={entry.color}
                            fillOpacity={hoveredIdx === null || hoveredIdx === idx ? 1 : 0.3}
                            className={cn(
                              'transition-opacity duration-150',
                              onSelectCategory && entry.id !== '__others__' && 'cursor-pointer'
                            )}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        content={
                          <CustomCategoryTooltip
                            currency={currency}
                            hideBalances={hideBalances}
                            mode="share"
                            thresholdPercent={thresholdPercent}
                          />
                        }
                      />
                    </PieChart>
                  </ResponsiveContainer>

                  {/* Center Readout */}
                  <div
                    dir="rtl"
                    className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-6"
                  >
                    <span className="text-[10px] font-bold text-slate-400 truncate max-w-full">
                      {activeSlice ? activeSlice.name : 'إجمالي الصرف'}
                    </span>
                    <span
                      dir="ltr"
                      className="text-sm sm:text-base font-black font-mono tabular-nums text-slate-900 dark:text-white mt-0.5"
                    >
                      {fmt(activeSlice ? activeSlice.spent : totalSpent)}
                    </span>
                    <span className="text-[11px] font-black font-mono tabular-nums text-indigo-600 dark:text-indigo-400 mt-0.5" dir="ltr">
                      {activeSlice ? `${activeSlice.sharePercent.toFixed(1)}%` : '100%'}
                    </span>
                  </div>
                </div>

                {/* Interactive Legend List with Share Bars */}
                <div className="md:col-span-7 space-y-2 max-h-60 overflow-y-auto custom-scrollbar pl-1">
                  {shareData.map((item, idx) => {
                    const isHighlighted = hoveredIdx === idx;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setHoveredIdx(idx)}
                        onMouseLeave={() => setHoveredIdx(null)}
                        onClick={() => handleCategoryClick(item.id)}
                        className={cn(
                          'w-full p-2.5 rounded-2xl border text-right transition-colors space-y-1.5',
                          onSelectCategory && item.id !== '__others__' ? 'cursor-pointer' : 'cursor-default',
                          isHighlighted
                            ? 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-600'
                            : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/60 dark:border-slate-700/60 hover:bg-slate-100/80 dark:hover:bg-slate-800/70'
                        )}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: item.color }}
                            />
                            <span className="font-black text-slate-800 dark:text-slate-100 truncate">
                              {item.name}
                            </span>
                            {item.isOver && (
                              <span className="text-[9px] font-black px-1.5 py-0.2 rounded-full bg-rose-500 text-white shrink-0">
                                تجاوز
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums" dir="ltr">
                            <span className="font-black text-slate-900 dark:text-white text-[11px]">
                              {fmt(item.spent)}
                            </span>
                            <span
                              className="text-[10px] font-black px-1.5 py-0.5 rounded-md min-w-[42px] text-center"
                              style={{
                                backgroundColor: `${item.color}1F`,
                                color: item.color,
                              }}
                            >
                              {item.sharePercent.toFixed(1)}%
                            </span>
                          </div>
                        </div>

                        <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-700/80 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.min(100, Math.max(2, item.sharePercent))}%`,
                              backgroundColor: item.color,
                            }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}

        {/* Mode 2: Category Budget Limit Usage % Horizontal Bar Chart */}
        {mode === 'usage' && (
          <>
            {usageData.length === 0 ? (
              <div className="py-10 text-center rounded-2xl bg-slate-50 dark:bg-slate-800/40 text-xs font-bold text-slate-400">
                خصص سقفاً لفئة واحدة على الأقل لعرض نسبة استهلاك كل فئة من ميزانيتها
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-end gap-3 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                    ضمن السقف
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" />
                    فوق {thresholdPercent}%
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" />
                    تجاوز 100%
                  </span>
                </div>

                <div style={{ height: usageChartHeight }} dir="ltr" className="w-full">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <BarChart
                      data={usageData}
                      layout="vertical"
                      margin={{ top: 6, right: 20, left: 10, bottom: 6 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" horizontal={false} />
                      <XAxis
                        type="number"
                        domain={[0, maxUsageDomain]}
                        tickFormatter={(v) => `${v}%`}
                        tick={{ fontSize: 11, fill: '#94a3b8', fontWeight: 700 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="shortName"
                        width={96}
                        tick={{ fontSize: 11, fill: '#64748b', fontWeight: 700 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <ReferenceLine
                        x={thresholdPercent}
                        stroke="#f59e0b"
                        strokeDasharray="4 4"
                        strokeWidth={1.5}
                      />
                      <ReferenceLine
                        x={100}
                        stroke="#f43f5e"
                        strokeDasharray="4 4"
                        strokeWidth={1.5}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(148,163,184,0.08)' }}
                        content={
                          <CustomCategoryTooltip
                            currency={currency}
                            hideBalances={hideBalances}
                            mode="usage"
                            thresholdPercent={thresholdPercent}
                          />
                        }
                      />
                      <Bar
                        dataKey="usagePercent"
                        radius={[0, 8, 8, 0]}
                        barSize={20}
                        animationDuration={400}
                        onClick={(entry) => {
                          if (entry && entry.id) handleCategoryClick(String(entry.id));
                        }}
                      >
                        {usageData.map((entry) => {
                          const fill = entry.isSaving
                            ? '#10b981'
                            : entry.usagePercent >= 100
                            ? '#f43f5e'
                            : entry.usagePercent >= thresholdPercent
                            ? '#f59e0b'
                            : '#10b981';
                          return (
                            <Cell
                              key={entry.id}
                              fill={fill}
                              className={onSelectCategory ? 'cursor-pointer' : undefined}
                            />
                          );
                        })}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </>
        )}

        {/* Mode 3: Actual Spent vs Allocated Budget Grouped BarChart */}
        {mode === 'compare' && (
          <>
            {compareData.length === 0 ? (
              <div className="py-10 text-center rounded-2xl bg-slate-50 dark:bg-slate-800/40 text-xs font-bold text-slate-400">
                لا توجد بيانات إنفاق أو ميزانية مخصصة للمقارنة هذا الشهر
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-end gap-4 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-indigo-500" />
                    السقف المخصص
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" />
                    المصروف الفعلي
                  </span>
                </div>

                <div style={{ height: compareChartHeight }} dir="ltr" className="w-full">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <BarChart
                      data={compareData}
                      margin={{ top: 10, right: 12, left: 0, bottom: 10 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                      <XAxis
                        dataKey="shortName"
                        tick={{ fontSize: 10, fill: '#64748b', fontWeight: 700 }}
                        axisLine={false}
                        tickLine={false}
                        interval={0}
                      />
                      <YAxis
                        tickFormatter={(v) => (hideBalances ? '' : formatCompactAxis(v))}
                        tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 700 }}
                        axisLine={false}
                        tickLine={false}
                        width={42}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(148,163,184,0.08)' }}
                        content={
                          <CustomCategoryTooltip
                            currency={currency}
                            hideBalances={hideBalances}
                            mode="compare"
                            thresholdPercent={thresholdPercent}
                          />
                        }
                      />
                      <Bar
                        dataKey="limit"
                        name="المخصص"
                        fill="#6366f1"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={24}
                        animationDuration={400}
                        onClick={(entry) => {
                          if (entry && entry.id) handleCategoryClick(String(entry.id));
                        }}
                        className={onSelectCategory ? 'cursor-pointer' : undefined}
                      />
                      <Bar
                        dataKey="spent"
                        name="المصروف"
                        fill="#f43f5e"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={24}
                        animationDuration={400}
                        onClick={(entry) => {
                          if (entry && entry.id) handleCategoryClick(String(entry.id));
                        }}
                        className={onSelectCategory ? 'cursor-pointer' : undefined}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    );
  }
);

BudgetCategoryCharts.displayName = 'BudgetCategoryCharts';

export default BudgetCategoryCharts;
