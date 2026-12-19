import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, AlertTriangle, CalendarClock, HandCoins, ChevronLeft } from 'lucide-react';
import { parseISO, isValid } from 'date-fns';
import { RecurringExpense, Debt, Gamaeya } from '../../types';
import { cn, formatCurrency, hapticFeedback } from '../../utils';

interface RemainingAfterCommitmentsCardProps {
  liquidBalance: number;
  recurringExpenses: RecurringExpense[];
  debts: Debt[];
  gamaeyaList: Gamaeya[];
  cycleEnd: Date;
  currency: string;
  hideBalances: boolean;
}

export const RemainingAfterCommitmentsCard: React.FC<RemainingAfterCommitmentsCardProps> = ({
  liquidBalance,
  recurringExpenses,
  debts,
  gamaeyaList,
  cycleEnd,
  currency,
  hideBalances,
}) => {
  const breakdown = useMemo(() => {
    const billsDue = (recurringExpenses || [])
      .filter((bill) => {
        if (!bill.nextDate) return false;
        const d = parseISO(bill.nextDate);
        return isValid(d) && d <= cycleEnd;
      })
      .reduce((sum, b) => sum + (Number(b.amount) || 0), 0);

    const billsCount = (recurringExpenses || []).filter((bill) => {
      if (!bill.nextDate) return false;
      const d = parseISO(bill.nextDate);
      return isValid(d) && d <= cycleEnd;
    }).length;

    const debtsOwed = (debts || [])
      .filter((d) => !d.isSettled && d.direction === 'i_owe')
      .reduce((sum, d) => {
        const rem = typeof d.remainingAmount === 'number' ? d.remainingAmount : d.totalAmount;
        return sum + Math.max(0, Number(rem) || 0);
      }, 0);

    const gamaeyaDue = (gamaeyaList || [])
      .filter((g) => g.status === 'active')
      .reduce((sum, g) => {
        const monthlyAmt = Number(g.monthlyAmount || g.monthlyContribution) || 0;
        const payments = g.payments || [];
        if (payments.length > 0) {
          const hasUnpaid = payments.some((p) => !p.paid);
          return sum + (hasUnpaid ? monthlyAmt : 0);
        }
        return sum + monthlyAmt;
      }, 0);

    const totalCommitments = billsDue + debtsOwed + gamaeyaDue;
    const freeRemaining = liquidBalance - totalCommitments;

    return {
      billsDue,
      billsCount,
      debtsOwed,
      gamaeyaDue,
      totalCommitments,
      freeRemaining,
    };
  }, [liquidBalance, recurringExpenses, debts, gamaeyaList, cycleEnd]);

  // Only show if user has upcoming bills, debts, or gamaeya commitments
  if (breakdown.totalCommitments <= 0) return null;

  const isNegative = breakdown.freeRemaining < 0;
  const mask = (val: number) => (hideBalances ? '••••' : formatCurrency(val, currency));

  return (
    <Link
      to="/recurring"
      onClick={() => hapticFeedback('light')}
      className={cn(
        'block rounded-2xl sm:rounded-3xl p-4 sm:p-5 border transition-all group',
        isNegative
          ? 'bg-rose-50/70 dark:bg-rose-950/25 border-rose-200/80 dark:border-rose-900/50 hover:border-rose-300'
          : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-800'
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={cn(
              'w-10 h-10 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center shrink-0',
              isNegative
                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
            )}
          >
            {isNegative ? <AlertTriangle size={20} /> : <ShieldCheck size={20} />}
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              المتبقي الفعلي بعد الالتزامات
            </p>
            <div className="flex items-baseline gap-2 flex-wrap">
              <span
                dir="ltr"
                className={cn(
                  'text-lg sm:text-2xl font-black font-mono tabular-nums tracking-tight',
                  isNegative
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-700 dark:text-emerald-300'
                )}
              >
                {hideBalances
                  ? '••••'
                  : `${isNegative ? '-' : ''}${formatCurrency(
                      Math.abs(breakdown.freeRemaining),
                      currency
                    )}`}
              </span>
              {isNegative && (
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-200">
                  عجز متوقع
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 text-[11px] font-bold text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors shrink-0">
          <span className="hidden sm:inline">التفاصيل</span>
          <ChevronLeft size={16} />
        </div>
      </div>

      {/* Compact Breakdown Chips */}
      <div className="mt-3 pt-2.5 border-t border-slate-200/60 dark:border-slate-800/80 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
        <span>
          الرصيد:{' '}
          <strong dir="ltr" className="font-mono text-slate-800 dark:text-slate-200">
            {mask(liquidBalance)}
          </strong>
        </span>

        {breakdown.billsDue > 0 && (
          <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
            <CalendarClock size={12} />
            <span>فواتير ({breakdown.billsCount}):</span>
            <strong dir="ltr" className="font-mono">
              −{mask(breakdown.billsDue)}
            </strong>
          </span>
        )}

        {breakdown.debtsOwed > 0 && (
          <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
            <HandCoins size={12} />
            <span>ديون عليك:</span>
            <strong dir="ltr" className="font-mono">
              −{mask(breakdown.debtsOwed)}
            </strong>
          </span>
        )}

        {breakdown.gamaeyaDue > 0 && (
          <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400">
            <span>قسط جمعية:</span>
            <strong dir="ltr" className="font-mono">
              −{mask(breakdown.gamaeyaDue)}
            </strong>
          </span>
        )}
      </div>
    </Link>
  );
};
