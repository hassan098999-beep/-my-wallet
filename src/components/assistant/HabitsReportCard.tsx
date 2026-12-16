import React from 'react';
import {
  TrendingDown,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  ArrowLeft,
  Flame,
  PiggyBank,
} from 'lucide-react';
import { AISpendingHabitsReport } from '../../types';
import { cn, formatCurrency } from '../../utils';

interface HabitsReportCardProps {
  report: AISpendingHabitsReport;
  currency: string;
  onOpenFullReport: () => void;
  onApplyBudgetCap?: (categoryId: string, categoryName: string, cap: number) => void;
}

export const HabitsReportCard: React.FC<HabitsReportCardProps> = ({
  report,
  currency,
  onOpenFullReport,
  onApplyBudgetCap,
}) => {
  return (
    <div className="mt-4 p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-md space-y-4 text-right">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Sparkles size={18} />
          </div>
          <div>
            <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
              {report.spendingPersonality.title}
            </h4>
            <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
              {report.periodLabel} • {report.spendingPersonality.subtitle}
            </p>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full text-xs font-black bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 font-sans">
          {report.spendingPersonality.score}/100
        </span>
      </div>

      {/* Savings Highlight */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/50">
          <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
            <TrendingDown size={12} />
            وفر شهري متوقع
          </span>
          <span className="text-sm font-black text-emerald-700 dark:text-emerald-400 font-sans block mt-0.5">
            {formatCurrency(report.totalMonthlySavingsPotential, currency)}
          </span>
        </div>
        <div className="p-3 rounded-xl bg-violet-50 dark:bg-violet-950/30 border border-violet-200/60 dark:border-violet-800/50">
          <span className="text-[10px] font-bold text-violet-700 dark:text-violet-300 flex items-center gap-1">
            <PiggyBank size={12} />
            الأثر خلال سنة
          </span>
          <span className="text-sm font-black text-violet-700 dark:text-violet-400 font-sans block mt-0.5">
            {formatCurrency(report.totalAnnualSavingsPotential, currency)}
          </span>
        </div>
      </div>

      {/* Key Habits */}
      {report.habits.length > 0 && (
        <div className="space-y-1.5">
          <span className="text-[10px] font-black text-slate-500 dark:text-slate-400 block">
            أبرز عادات الإنفاق المرصودة:
          </span>
          {report.habits.slice(0, 3).map((habit, idx) => (
            <div
              key={idx}
              className={cn(
                'p-2.5 rounded-xl border flex items-start gap-2 text-xs',
                habit.severity === 'high'
                  ? 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-200/60 dark:border-rose-900/40'
                  : habit.severity === 'positive'
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200/60 dark:border-emerald-900/40'
                  : 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-200/60 dark:border-amber-900/40'
              )}
            >
              {habit.severity === 'positive' ? (
                <CheckCircle2 size={14} className="text-emerald-500 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle
                  size={14}
                  className={cn(
                    'shrink-0 mt-0.5',
                    habit.severity === 'high' ? 'text-rose-500' : 'text-amber-500'
                  )}
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="font-black text-slate-800 dark:text-slate-100">{habit.title}</p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium leading-snug mt-0.5">
                  {habit.observation}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Top Category Tips */}
      {report.categoryTips.length > 0 && (
        <div className="space-y-2">
          <span className="text-[10px] font-black text-slate-500 dark:text-slate-400 block">
            نصائح التوفير للفئات الأعلى استهلاكاً:
          </span>
          {report.categoryTips.slice(0, 3).map((tip, idx) => (
            <div
              key={idx}
              className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/60 dark:border-slate-700/60 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5 truncate">
                  <Flame size={13} className="text-amber-500 shrink-0" />
                  <span className="truncate">{tip.categoryName}</span>
                </span>
                <span className="text-[11px] font-black text-emerald-600 dark:text-emerald-400 font-sans shrink-0">
                  -{tip.suggestedCutPercent}% ({formatCurrency(tip.monthlyPotentialSavings, currency)})
                </span>
              </div>
              <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200">{tip.headline}</p>
              {tip.actionSteps[0] && (
                <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                  • {tip.actionSteps[0]}
                </p>
              )}
              {onApplyBudgetCap && tip.categoryId && tip.suggestedBudgetCap > 0 && (
                <button
                  type="button"
                  onClick={() => onApplyBudgetCap(tip.categoryId!, tip.categoryName, tip.suggestedBudgetCap)}
                  className="mt-1 text-[10px] font-black text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  تطبيق السقف المقترح ({formatCurrency(tip.suggestedBudgetCap, currency)}) على الميزانية
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Open Full Interactive View */}
      <button
        type="button"
        onClick={onOpenFullReport}
        className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
      >
        <span>عرض التقرير الكامل والرسوم البيانية</span>
        <ArrowLeft size={14} />
      </button>
    </div>
  );
};

export default HabitsReportCard;
