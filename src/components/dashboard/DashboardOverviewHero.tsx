import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  Landmark,
  Banknote,
  PiggyBank,
  ShieldCheck,
  AlertTriangle,
  AlertCircle,
  CalendarClock,
  ChevronLeft,
} from 'lucide-react';
import { Account } from '../../types';
import { cn, formatCurrency } from '../../utils';

export type DailySpendStatus = 'safe' | 'warning' | 'over';

interface DashboardOverviewHeroProps {
  totalNetWorth: number;
  totalGoals: number;
  totalMonthlyIncome: number;
  totalMonthlyExpense: number;
  accounts: Account[];
  currency: string;
  hideBalances: boolean;
  effectiveDailyLimit: number;
  todaySpent: number;
  effectiveRemainingToday: number;
  effectiveOverToday: number;
  dailySpendStatus: DailySpendStatus;
  dailyLimitSourceLabel: string;
  dailyAverage: number;
  remainingDays: number;
  daysInMonth: number;
  hasMonthlyBudget: boolean;
  onOpenVaults: () => void;
}

const MASK = '••••';

const STATUS_META: Record<
  DailySpendStatus,
  {
    label: string;
    badgeClass: string;
    barClass: string;
    amountClass: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
  }
> = {
  safe: {
    label: 'ضمن المسموح',
    badgeClass:
      'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/70',
    barClass: 'bg-emerald-500',
    amountClass: 'text-slate-900 dark:text-white',
    icon: ShieldCheck,
  },
  warning: {
    label: 'قريب من الحد',
    badgeClass:
      'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/70',
    barClass: 'bg-amber-500',
    amountClass: 'text-amber-600 dark:text-amber-400',
    icon: AlertTriangle,
  },
  over: {
    label: 'تجاوز الحد',
    badgeClass:
      'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200/80 dark:border-rose-800/70',
    barClass: 'bg-rose-500',
    amountClass: 'text-rose-600 dark:text-rose-400',
    icon: AlertCircle,
  },
};

export const DashboardOverviewHero: React.FC<DashboardOverviewHeroProps> = ({
  totalNetWorth,
  totalGoals,
  totalMonthlyIncome,
  totalMonthlyExpense,
  accounts,
  currency,
  hideBalances,
  effectiveDailyLimit,
  todaySpent,
  effectiveRemainingToday,
  effectiveOverToday,
  dailySpendStatus,
  dailyLimitSourceLabel,
  dailyAverage,
  remainingDays,
  daysInMonth,
  hasMonthlyBudget,
  onOpenVaults,
}) => {
  const fmt = (value: number) => (hideBalances ? MASK : formatCurrency(value, currency));

  const freeBalance = Math.max(0, totalNetWorth - totalGoals);
  const netSavings = totalMonthlyIncome - totalMonthlyExpense;
  const savingsRate =
    totalMonthlyIncome > 0 ? Math.round((netSavings / totalMonthlyIncome) * 100) : null;

  const dailyUsagePct =
    effectiveDailyLimit > 0
      ? Math.min(100, Math.round((todaySpent / effectiveDailyLimit) * 100))
      : todaySpent > 0
      ? 100
      : 0;

  const statusMeta = STATUS_META[dailySpendStatus];
  const StatusIcon = statusMeta.icon;

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: 'easeOut' }}
      aria-label="ملخص الرصيد والمصروف اليومي"
      className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-5 font-tajawal"
      dir="rtl"
    >
      {/* Primary Balance & Monthly Cash Flow Card */}
      <div className="lg:col-span-7 relative overflow-hidden rounded-3xl bg-gradient-to-bl from-slate-900 via-slate-900 to-emerald-950 text-white p-5 sm:p-6 border border-slate-800/90 shadow-lg shadow-slate-900/10 dark:shadow-black/30 flex flex-col justify-between gap-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -left-20 w-64 h-64 rounded-full bg-emerald-500/12 blur-3xl"
        />

        {/* Balance Header */}
        <div className="relative z-10 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-slate-300">
              <span className="w-7 h-7 rounded-xl bg-white/10 flex items-center justify-center text-emerald-300">
                <Wallet size={15} />
              </span>
              <span>إجمالي الرصيد المتاح</span>
            </div>

            {savingsRate !== null && (
              <span
                className={cn(
                  'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold border',
                  netSavings >= 0
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                    : 'bg-rose-500/15 text-rose-300 border-rose-400/25'
                )}
              >
                <span>معدل الادخار</span>
                <span className="font-mono tabular-nums" dir="ltr">
                  {savingsRate}%
                </span>
              </span>
            )}
          </div>

          <div>
            <div
              className="text-3xl sm:text-4xl font-black font-mono tabular-nums text-white tracking-tight inline-block"
              dir="ltr"
            >
              {fmt(totalNetWorth)}
            </div>

            {totalGoals > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300 font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span>حر للإنفاق:</span>
                  <span className="font-mono tabular-nums text-white font-bold" dir="ltr">
                    {fmt(freeBalance)}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-300" />
                  <span>مدخرات وأهداف:</span>
                  <span className="font-mono tabular-nums text-white font-bold" dir="ltr">
                    {fmt(totalGoals)}
                  </span>
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Monthly Cash Flow Strip */}
        <div className="relative z-10 grid grid-cols-3 gap-2.5 sm:gap-3">
          <Link
            to="/income"
            className="group rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 p-3 transition-colors"
          >
            <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-slate-300">
              <span>دخل الشهر</span>
              <ArrowDownLeft size={14} className="text-emerald-400 shrink-0" />
            </div>
            <div
              className="mt-1.5 text-xs sm:text-sm md:text-base font-black font-mono tabular-nums text-emerald-300 truncate"
              dir="ltr"
            >
              {fmt(totalMonthlyIncome)}
            </div>
          </Link>

          <Link
            to="/transactions"
            className="group rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 p-3 transition-colors"
          >
            <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-slate-300">
              <span>مصاريف الشهر</span>
              <ArrowUpRight size={14} className="text-rose-400 shrink-0" />
            </div>
            <div
              className="mt-1.5 text-xs sm:text-sm md:text-base font-black font-mono tabular-nums text-rose-300 truncate"
              dir="ltr"
            >
              {fmt(totalMonthlyExpense)}
            </div>
          </Link>

          <Link
            to="/analytics"
            className="group rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 p-3 transition-colors"
          >
            <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-slate-300">
              <span>الصافي</span>
              <ChevronLeft
                size={13}
                className="text-slate-400 group-hover:text-white transition-colors shrink-0"
              />
            </div>
            <div
              className={cn(
                'mt-1.5 text-xs sm:text-sm md:text-base font-black font-mono tabular-nums truncate',
                netSavings >= 0 ? 'text-white' : 'text-rose-300'
              )}
              dir="ltr"
            >
              {hideBalances
                ? MASK
                : `${netSavings > 0 ? '+' : ''}${formatCurrency(netSavings, currency)}`}
            </div>
          </Link>
        </div>

        {/* Accounts Pills Row */}
        {accounts.length > 0 && (
          <div className="relative z-10 flex items-center gap-2 overflow-x-auto no-scrollbar pt-1 border-t border-white/10">
            {accounts.map((acc) => {
              const isBank = acc.type === 'bank' || acc.id === 'bank';
              const isSavings = acc.type === 'savings';
              const AccIcon = isBank ? Landmark : isSavings ? PiggyBank : Banknote;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={onOpenVaults}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-[11px] font-bold text-slate-200 whitespace-nowrap transition-colors cursor-pointer shrink-0"
                >
                  <AccIcon size={13} className="text-emerald-300 shrink-0" />
                  <span className="max-w-[140px] truncate">{acc.name}</span>
                  <span className="text-white/40">•</span>
                  <span className="font-mono tabular-nums text-white font-extrabold" dir="ltr">
                    {fmt(acc.balance)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Daily Safe-to-Spend Allowance Card */}
      <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800/80 p-5 sm:p-6 shadow-sm shadow-slate-200/40 dark:shadow-black/20 flex flex-col justify-between gap-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-extrabold text-slate-600 dark:text-slate-300">
              {dailySpendStatus === 'over' ? 'تجاوز الحد اليومي' : 'المتبقي الآمن اليوم'}
            </p>
            <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500 mt-0.5">
              {dailyLimitSourceLabel}
            </p>
          </div>
          <span
            className={cn(
              'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold border shrink-0',
              statusMeta.badgeClass
            )}
          >
            <StatusIcon size={13} />
            <span>{statusMeta.label}</span>
          </span>
        </div>

        {/* Big Daily Amount */}
        <div className="space-y-3">
          <div
            className={cn(
              'text-3xl sm:text-4xl font-black font-mono tabular-nums tracking-tight inline-block',
              statusMeta.amountClass
            )}
            dir="ltr"
          >
            {dailySpendStatus === 'over'
              ? hideBalances
                ? MASK
                : `-${formatCurrency(effectiveOverToday, currency)}`
              : fmt(effectiveRemainingToday)}
          </div>

          <div className="space-y-1.5">
            <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={cn('h-full rounded-full transition-all duration-500', statusMeta.barClass)}
                style={{ width: `${dailyUsagePct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
              <span>
                صرفت اليوم:{' '}
                <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200" dir="ltr">
                  {fmt(todaySpent)}
                </span>
              </span>
              <span>
                الحد اليومي:{' '}
                <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200" dir="ltr">
                  {fmt(effectiveDailyLimit)}
                </span>
              </span>
            </div>
          </div>
        </div>

        {/* Compact Footer Metadata */}
        <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 px-3 py-2">
            <span className="block text-[10px] font-bold text-slate-400 dark:text-slate-500">
              معدلك اليومي
            </span>
            <span
              className="block text-xs font-black font-mono tabular-nums text-slate-800 dark:text-slate-100 mt-0.5 truncate"
              dir="ltr"
            >
              {fmt(dailyAverage)}
            </span>
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 px-3 py-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="block text-[10px] font-bold text-slate-400 dark:text-slate-500">
                المتبقي بالدورة
              </span>
              <span className="block text-xs font-black text-slate-800 dark:text-slate-100 mt-0.5">
                {remainingDays} من {daysInMonth} يوم
              </span>
            </div>
            <CalendarClock size={16} className="text-slate-400 shrink-0" />
          </div>
        </div>

        {!hasMonthlyBudget && (
          <Link
            to="/budget"
            className="text-[11px] font-extrabold text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 self-start"
          >
            <span>ضبط ميزانية شهرية لحساب حد يومي أدق</span>
            <ChevronLeft size={13} />
          </Link>
        )}
      </div>
    </motion.section>
  );
};
