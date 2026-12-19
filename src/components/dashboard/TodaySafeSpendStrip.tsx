import React from 'react';
import { AlertTriangle, CheckCircle2, Plus, ShieldCheck } from 'lucide-react';
import { cn, formatCurrency } from '../../utils';
import { DailySpendStatus } from './DashboardOverviewHero';

interface TodaySafeSpendStripProps {
  todaySpent: number;
  effectiveDailyLimit: number;
  effectiveRemainingToday: number;
  effectiveOverToday: number;
  dailySpendStatus: DailySpendStatus;
  currency: string;
  hideBalances: boolean;
  onQuickAddExpense: () => void;
}

export const TodaySafeSpendStrip: React.FC<TodaySafeSpendStripProps> = ({
  todaySpent,
  effectiveDailyLimit,
  effectiveRemainingToday,
  effectiveOverToday,
  dailySpendStatus,
  currency,
  hideBalances,
  onQuickAddExpense,
}) => {
  const pct =
    effectiveDailyLimit > 0
      ? Math.min(100, Math.round((todaySpent / effectiveDailyLimit) * 100))
      : todaySpent > 0
      ? 100
      : 0;

  const isOver = dailySpendStatus === 'over';
  const isWarning = dailySpendStatus === 'warning';

  const mask = (val: string) => (hideBalances ? '•••••' : val);

  return (
    <section
      aria-label="ملخص اليوم والحد الآمن للصرف"
      className={cn(
        'rounded-2xl border p-3 sm:p-3.5 transition-colors shadow-2xs',
        isOver
          ? 'bg-rose-50/80 dark:bg-rose-950/25 border-rose-200/80 dark:border-rose-900/50'
          : isWarning
          ? 'bg-amber-50/80 dark:bg-amber-950/25 border-amber-200/80 dark:border-amber-900/50'
          : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800'
      )}
    >
      <div className="flex items-center justify-between gap-2.5 flex-wrap sm:flex-nowrap">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <span
            className={cn(
              'w-9 h-9 rounded-xl flex items-center justify-center shrink-0',
              isOver
                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                : isWarning
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                : 'bg-primary-500/15 text-primary-600 dark:text-primary-400'
            )}
          >
            {isOver ? (
              <AlertTriangle size={18} />
            ) : isWarning ? (
              <CheckCircle2 size={18} />
            ) : (
              <ShieldCheck size={18} />
            )}
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-black text-slate-900 dark:text-white truncate">
                {isOver ? (
                  <>
                    تجاوزت حد اليوم بـ{' '}
                    <span dir="ltr" className="font-mono tabular-nums text-rose-600 dark:text-rose-400">
                      {mask(formatCurrency(effectiveOverToday, currency))}
                    </span>
                  </>
                ) : (
                  <>
                    متاح لصرف اليوم:{' '}
                    <span dir="ltr" className="font-mono tabular-nums text-primary-600 dark:text-primary-400">
                      {mask(formatCurrency(effectiveRemainingToday, currency))}
                    </span>
                  </>
                )}
              </p>
              <span
                dir="ltr"
                className="text-[11px] font-mono font-bold tabular-nums text-slate-500 dark:text-slate-400 shrink-0"
              >
                {mask(formatCurrency(todaySpent, currency))} / {mask(formatCurrency(effectiveDailyLimit, currency))}
              </span>
            </div>

            <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
              <div
                className={cn(
                  'h-full rounded-full transition-all duration-300',
                  isOver
                    ? 'bg-rose-500'
                    : isWarning
                    ? 'bg-amber-500'
                    : 'bg-primary-500'
                )}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onQuickAddExpense}
          className="hidden sm:inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-[11px] font-black transition-colors cursor-pointer shrink-0"
        >
          <Plus size={13} strokeWidth={2.5} />
          <span>تسجيل</span>
        </button>
      </div>
    </section>
  );
};
