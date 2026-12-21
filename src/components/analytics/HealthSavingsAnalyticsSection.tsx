import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  HeartPulse,
  PiggyBank,
  ShieldCheck,
  TrendingUp,
  TrendingDown,
  Target,
  ArrowLeft,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import {
  Account,
  Budget,
  Category,
  Debt,
  Expense,
  Gamaeya,
  Goal,
  Income,
  RecurringExpense,
} from '../../types';
import { cn, formatCurrency } from '../../utils';
import { calculateSmartFinancialHealth } from '../../utils/smartFinancialHealth';

interface HealthSavingsAnalyticsSectionProps {
  expenses: Expense[];
  income: Income[];
  categories: Category[];
  accounts: Account[];
  budgets: Budget[];
  goals: Goal[];
  debts: Debt[];
  gamaeyaList: Gamaeya[];
  recurringExpenses: RecurringExpense[];
  selectedMonth: string;
  firstDayOfMonth: number;
  dailyBudget: number;
  currency: string;
}

const statusBarClass: Record<string, string> = {
  excellent: 'bg-emerald-500',
  good: 'bg-teal-500',
  fair: 'bg-amber-500',
  warning: 'bg-orange-500',
  critical: 'bg-rose-500',
  no_data: 'bg-slate-300 dark:bg-slate-600',
};

const statusTextClass: Record<string, string> = {
  excellent: 'text-emerald-600 dark:text-emerald-400',
  good: 'text-teal-600 dark:text-teal-400',
  fair: 'text-amber-600 dark:text-amber-400',
  warning: 'text-orange-600 dark:text-orange-400',
  critical: 'text-rose-600 dark:text-rose-400',
  no_data: 'text-slate-400',
};

export const HealthSavingsAnalyticsSection: React.FC<HealthSavingsAnalyticsSectionProps> = ({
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
  firstDayOfMonth,
  dailyBudget,
  currency,
}) => {
  const report = useMemo(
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
        firstDayOfMonth: firstDayOfMonth || 1,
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
      firstDayOfMonth,
      dailyBudget,
      currency,
    ]
  );

  const goalsSummary = useMemo(() => {
    const totalCurrent = goals.reduce((s, g) => s + Number(g.currentAmount || 0), 0);
    const totalTarget = goals.reduce((s, g) => s + Number(g.targetAmount || 0), 0);
    const progressPct = totalTarget > 0 ? Math.min(100, Math.round((totalCurrent / totalTarget) * 100)) : 0;
    return { totalCurrent, totalTarget, progressPct, count: goals.length };
  }, [goals]);

  const circumference = 2 * Math.PI * 38;
  const strokeDashoffset = circumference - (Math.max(0, Math.min(100, report.score)) / 100) * circumference;

  return (
    <div className="space-y-4 sm:space-y-5 font-tajawal" dir="rtl">
      {/* Compact Score Hero */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-xs"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative w-24 h-24 shrink-0">
              <svg viewBox="0 0 96 96" className="w-full h-full -rotate-90">
                <circle
                  cx="48"
                  cy="48"
                  r="38"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="8"
                  className="text-slate-100 dark:text-slate-800"
                />
                <motion.circle
                  cx="48"
                  cy="48"
                  r="38"
                  fill="none"
                  stroke={report.gradeMeta.accentHex}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  initial={{ strokeDashoffset: circumference }}
                  animate={{ strokeDashoffset }}
                  transition={{ duration: 0.7, ease: 'easeOut' }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white leading-none">
                  {Math.round(report.score)}
                </span>
                <span className="text-[10px] font-bold text-slate-400 mt-0.5">من 100</span>
              </div>
            </div>

            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black',
                    report.gradeMeta.badgeClass
                  )}
                >
                  <HeartPulse size={12} />
                  <span>{report.grade}</span>
                </span>
                {report.scoreDelta !== null && report.scoreDelta !== 0 && (
                  <span
                    className={cn(
                      'inline-flex items-center gap-0.5 text-[11px] font-black font-mono tabular-nums',
                      report.scoreDelta > 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    )}
                    dir="ltr"
                  >
                    {report.scoreDelta > 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                    {report.scoreDelta > 0 ? `+${report.scoreDelta}` : report.scoreDelta}
                  </span>
                )}
              </div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                {report.gradeMeta.headline}
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {report.summary}
              </p>
            </div>
          </div>

          <div className="flex sm:flex-col gap-2 shrink-0">
            <Link
              to="/financial-health"
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black transition-colors whitespace-nowrap"
            >
              <Sparkles size={13} />
              <span>محاكي التوفير</span>
              <ArrowLeft size={13} />
            </Link>
            <Link
              to="/savings"
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60 text-xs font-black transition-colors whitespace-nowrap"
            >
              <PiggyBank size={13} />
              <span>الأهداف والحصالة</span>
            </Link>
          </div>
        </div>
      </motion.div>

      {/* Savings Indicators Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-1">
          <span className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
            <PiggyBank size={13} className="text-emerald-500" />
            <span>معدل الادخار</span>
          </span>
          <p className="text-lg sm:text-xl font-black font-mono tabular-nums text-emerald-600 dark:text-emerald-400" dir="ltr">
            {report.metrics.savingsRate !== null ? `${Math.round(report.metrics.savingsRate)}%` : '—'}
          </p>
          <span className="text-[10px] font-semibold text-slate-400 block">الهدف المثالي: 20%+</span>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-1">
          <span className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
            <ShieldCheck size={13} className="text-sky-500" />
            <span>احتياطي الطوارئ</span>
          </span>
          <p className="text-lg sm:text-xl font-black font-mono tabular-nums text-sky-600 dark:text-sky-400" dir="ltr">
            {report.metrics.emergencyMonths.toFixed(1)} شهر
          </p>
          <span className="text-[10px] font-semibold text-slate-400 block">
            سيولة: {formatCurrency(report.metrics.liquidReserve, currency)}
          </span>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-1">
          <span className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
            <TrendingUp size={13} className="text-indigo-500" />
            <span>صافي المدخرات</span>
          </span>
          <p
            className={cn(
              'text-lg sm:text-xl font-black font-mono tabular-nums',
              report.metrics.netSavings >= 0
                ? 'text-slate-900 dark:text-white'
                : 'text-rose-600 dark:text-rose-400'
            )}
            dir="ltr"
          >
            {formatCurrency(report.metrics.netSavings, currency)}
          </p>
          <span className="text-[10px] font-semibold text-slate-400 block">
            مخصص للأهداف: {formatCurrency(report.metrics.dedicatedSavings, currency)}
          </span>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-1">
          <span className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
            <Target size={13} className="text-amber-500" />
            <span>تقدم الأهداف</span>
          </span>
          <p className="text-lg sm:text-xl font-black font-mono tabular-nums text-amber-600 dark:text-amber-400" dir="ltr">
            {goalsSummary.progressPct}%
          </p>
          <span className="text-[10px] font-semibold text-slate-400 block">
            {goalsSummary.count} هدف • {formatCurrency(goalsSummary.totalCurrent, currency)}
          </span>
        </div>
      </div>

      {/* 6 Health Dimensions */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-sm font-black text-slate-900 dark:text-white">
            أبعاد الصحة المالية الستة
          </h4>
          <span className="text-[11px] font-bold text-slate-400">{report.monthLabel}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {report.dimensions.map((dim) => (
            <div
              key={dim.id}
              className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-slate-800 dark:text-slate-200 truncate">
                  {dim.title}
                </span>
                <span className={cn('text-[11px] font-black shrink-0', statusTextClass[dim.status] || 'text-slate-500')}>
                  {dim.statusLabel}
                </span>
              </div>

              <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div
                  className={cn('h-full rounded-full transition-all duration-500', statusBarClass[dim.status] || 'bg-slate-400')}
                  style={{ width: `${Math.max(0, Math.min(100, dim.percent))}%` }}
                />
              </div>

              <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                <span className="font-mono tabular-nums" dir="ltr">{dim.currentValue}</span>
                <span>الهدف: {dim.targetValue}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Strengths & Vulnerabilities Quick List */}
      {(report.strengths.length > 0 || report.vulnerabilities.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {report.strengths.length > 0 && (
            <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900/50 p-4 space-y-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-black text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 size={14} />
                <span>نقاط القوة</span>
              </span>
              <ul className="space-y-1.5">
                {report.strengths.slice(0, 3).map((item) => (
                  <li key={item.id} className="text-[11px] font-bold text-slate-700 dark:text-slate-200 leading-relaxed">
                    • {item.title}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {report.vulnerabilities.length > 0 && (
            <div className="rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/50 p-4 space-y-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-black text-amber-700 dark:text-amber-300">
                <AlertTriangle size={14} />
                <span>فرص التحسين السريعة</span>
              </span>
              <ul className="space-y-1.5">
                {report.vulnerabilities.slice(0, 3).map((item) => (
                  <li key={item.id} className="text-[11px] font-bold text-slate-700 dark:text-slate-200 leading-relaxed">
                    • {item.title}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default HealthSavingsAnalyticsSection;
