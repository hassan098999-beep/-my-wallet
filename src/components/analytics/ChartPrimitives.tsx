import React from 'react';
import { BarChart3 } from 'lucide-react';
import { cn, formatCurrency } from '../../utils';

export interface TooltipEntry {
  dataKey?: string | number;
  name?: string;
  value?: number | string | null;
  color?: string;
  stroke?: string;
  fill?: string;
  payload?: Record<string, unknown>;
}

export interface AnalyticsTooltipSeriesMeta {
  label: string;
  color?: string;
  format?: 'currency' | 'percent' | 'number';
  sign?: boolean;
}

interface AnalyticsTooltipProps {
  active?: boolean;
  payload?: readonly TooltipEntry[];
  label?: string | number;
  currency: string;
  labelFormatter?: (label: string | number | undefined, firstPayload?: Record<string, unknown>) => string;
  seriesMeta?: Record<string, AnalyticsTooltipSeriesMeta>;
  footer?: (firstPayload?: Record<string, unknown>) => React.ReactNode;
}

export const AnalyticsTooltip: React.FC<AnalyticsTooltipProps> = ({
  active,
  payload,
  label,
  currency,
  labelFormatter,
  seriesMeta,
  footer,
}) => {
  if (!active || !payload || payload.length === 0) return null;

  const visibleEntries = payload.filter((entry) => entry.value !== null && entry.value !== undefined);
  if (visibleEntries.length === 0) return null;

  const firstRow = visibleEntries[0]?.payload;
  const title = labelFormatter ? labelFormatter(label, firstRow) : String(label ?? '');

  return (
    <div
      dir="rtl"
      className="min-w-[175px] max-w-[260px] rounded-2xl bg-slate-900/95 text-white border border-slate-700/80 shadow-xl backdrop-blur-md px-3.5 py-2.5 text-right font-tajawal pointer-events-none"
    >
      {title && (
        <div className="text-[11px] font-black text-slate-200 border-b border-white/10 pb-1.5 mb-2 truncate">
          {title}
        </div>
      )}

      <div className="space-y-1.5">
        {visibleEntries.map((entry, idx) => {
          const key = String(entry.dataKey ?? entry.name ?? idx);
          const meta = seriesMeta?.[key];
          const displayName = meta?.label ?? String(entry.name ?? key);
          const dotColor = meta?.color ?? entry.color ?? entry.fill ?? entry.stroke ?? '#6366f1';
          const numVal = Number(entry.value);
          const kind = meta?.format ?? 'currency';

          let formatted = '';
          if (!Number.isFinite(numVal)) {
            formatted = '—';
          } else if (kind === 'percent') {
            formatted = `${meta?.sign && numVal > 0 ? '+' : ''}${numVal.toFixed(1)}%`;
          } else if (kind === 'number') {
            formatted = `${meta?.sign && numVal > 0 ? '+' : ''}${numVal.toLocaleString('en-US')}`;
          } else {
            const prefix = meta?.sign && numVal > 0 ? '+' : '';
            formatted = `${prefix}${formatCurrency(numVal, currency)}`;
          }

          return (
            <div key={`${key}-${idx}`} className="flex items-center justify-between gap-3 text-[11px]">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: dotColor }}
                />
                <span className="text-slate-300 font-semibold truncate">{displayName}</span>
              </div>
              <span className="font-mono font-black text-white tabular-nums shrink-0" dir="ltr">
                {formatted}
              </span>
            </div>
          );
        })}
      </div>

      {footer && firstRow && (
        <div className="mt-2 pt-1.5 border-t border-white/10 text-[10px] text-slate-300 font-bold">
          {footer(firstRow)}
        </div>
      )}
    </div>
  );
};

interface SeriesTogglePillProps {
  label: string;
  color: string;
  active: boolean;
  onClick: () => void;
  dashed?: boolean;
}

export const SeriesTogglePill: React.FC<SeriesTogglePillProps> = ({
  label,
  color,
  active,
  onClick,
  dashed = false,
}) => (
  <button
    type="button"
    aria-pressed={active}
    onClick={onClick}
    className={cn(
      'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer select-none',
      active
        ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100 shadow-2xs'
        : 'bg-white dark:bg-slate-900 text-slate-400 border-slate-200 dark:border-slate-700 hover:text-slate-700 dark:hover:text-slate-200 opacity-75'
    )}
  >
    {dashed ? (
      <span
        className="w-3 h-0 border-t-2 border-dashed shrink-0"
        style={{ borderColor: color }}
      />
    ) : (
      <span
        className="w-2 h-2 rounded-full shrink-0 transition-transform"
        style={{ backgroundColor: active ? color : '#94a3b8' }}
      />
    )}
    <span className="whitespace-nowrap">{label}</span>
  </button>
);

interface ChartEmptyStateProps {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export const ChartEmptyState: React.FC<ChartEmptyStateProps> = ({
  title,
  description,
  actionLabel,
  onAction,
  className,
}) => (
  <div
    dir="rtl"
    className={cn(
      'w-full h-full min-h-[200px] flex flex-col items-center justify-center text-center bg-slate-50/80 dark:bg-slate-800/30 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700/80 px-5 py-6 font-tajawal',
      className
    )}
  >
    <div className="w-10 h-10 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center text-slate-400 mb-2.5 shadow-2xs">
      <BarChart3 size={18} />
    </div>
    <p className="text-xs sm:text-sm font-black text-slate-700 dark:text-slate-200">{title}</p>
    {description && (
      <p className="text-[11px] font-medium text-slate-400 mt-1 max-w-xs leading-relaxed">
        {description}
      </p>
    )}
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-3 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition-colors cursor-pointer shadow-xs"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

export const CHART_COLORS = {
  income: '#10b981', // emerald-500
  expense: '#f43f5e', // rose-500
  dedicatedSavings: '#06b6d4', // cyan-500
  netSavings: '#059669', // emerald-600
  savingsRate: '#6366f1', // indigo-500
  savingsAvg: '#8b5cf6', // violet-500
  budget: '#f59e0b', // amber-500
  monthA: '#4f46e5', // indigo-600
  monthB: '#94a3b8', // slate-400
  grid: '#cbd5e1',
  tick: '#64748b',
} as const;
