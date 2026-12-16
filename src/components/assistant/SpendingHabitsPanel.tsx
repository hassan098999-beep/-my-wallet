import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Sparkles,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Flame,
  CalendarDays,
  Coins,
  Repeat,
  AlertTriangle,
  CheckCircle2,
  Circle,
  MessageSquare,
  Target,
  SlidersHorizontal,
  PlusCircle,
  Key,
  Zap,
  PiggyBank,
  Award,
  BarChart3,
  CreditCard,
  Smile,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import {
  AISpendingHabitsReport,
  HabitsTimeframe,
  SpendingHabitsMetrics,
} from '../../types';
import { cn, formatCurrency, hapticFeedback } from '../../utils';
import { DynamicIcon } from '../DynamicIcon';

interface SpendingHabitsPanelProps {
  metrics: SpendingHabitsMetrics;
  timeframe: HabitsTimeframe;
  onTimeframeChange: (tf: HabitsTimeframe) => void;
  report: AISpendingHabitsReport | null;
  isAnalyzing: boolean;
  analysisError: { code: 'API_KEY_MISSING' | 'QUOTA_EXCEEDED' | 'GENERIC'; message: string } | null;
  currency: string;
  onRunAnalysis: () => void;
  onOpenSettings: () => void;
  onAskAboutCategory: (categoryName: string, spent: number, share: number) => void;
  onAskAboutTip: (categoryName: string, headline: string, cutPercent: number) => void;
  onApplyBudgetCap: (categoryId: string, categoryName: string, cap: number) => void;
  onSaveChallengeAsGoal: (title: string, targetAmount: number) => void;
  onAddFirstExpense: () => void;
}

const TIMEFRAMES: { id: HabitsTimeframe; label: string }[] = [
  { id: 'month', label: 'هذا الشهر' },
  { id: '30d', label: 'آخر 30 يوماً' },
  { id: '90d', label: 'آخر 90 يوماً' },
  { id: 'all', label: 'الكل' },
];

export const SpendingHabitsPanel: React.FC<SpendingHabitsPanelProps> = ({
  metrics,
  timeframe,
  onTimeframeChange,
  report,
  isAnalyzing,
  analysisError,
  currency,
  onRunAnalysis,
  onOpenSettings,
  onAskAboutCategory,
  onAskAboutTip,
  onApplyBudgetCap,
  onSaveChallengeAsGoal,
  onAddFirstExpense,
}) => {
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [appliedCaps, setAppliedCaps] = useState<Record<string, boolean>>({});

  const toggleStep = (key: string) => {
    hapticFeedback('light');
    setCheckedSteps((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleApplyCap = (categoryId: string, categoryName: string, cap: number) => {
    onApplyBudgetCap(categoryId, categoryName, cap);
    setAppliedCaps((prev) => ({ ...prev, [categoryId]: true }));
  };

  const topCategory = metrics.topCategories[0];
  const hasData = metrics.transactionCount > 0;
  const activeReport = report && report.timeframe === timeframe ? report : null;

  return (
    <div className="space-y-5 font-tajawal text-right" dir="rtl">
      {/* Control Bar: Timeframe + Analyze Button */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-2xl overflow-x-auto scrollbar-hide">
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf.id}
              type="button"
              onClick={() => {
                hapticFeedback('light');
                onTimeframeChange(tf.id);
              }}
              className={cn(
                'px-3.5 py-2 rounded-xl text-xs font-black whitespace-nowrap transition-all cursor-pointer',
                timeframe === tf.id
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              )}
            >
              {tf.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            hapticFeedback('medium');
            onRunAnalysis();
          }}
          disabled={!hasData || isAnalyzing}
          className="px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs sm:text-sm font-black flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 transition-all cursor-pointer active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
        >
          {isAnalyzing ? (
            <>
              <RefreshCw size={16} className="animate-spin" />
              <span>جاري تحليل عاداتك...</span>
            </>
          ) : (
            <>
              <Sparkles size={16} />
              <span>{activeReport ? 'تحديث التحليل الذكي' : 'تحليل العادات واقتراح التوفير'}</span>
            </>
          )}
        </button>
      </div>

      {/* Empty State */}
      {!hasData ? (
        <div className="p-10 sm:p-14 rounded-3xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <BarChart3 size={30} />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
              لا توجد مصاريف مسجلة في «{metrics.periodLabel}»
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium leading-relaxed">
              سجّل بضع عمليات صرف أو اختر فترة زمنية أوسع ليقوم المساعد بتحليل عادات إنفاقك الحقيقية وتحديد الفئات الأكثر استهلاكاً مع نصائح توفير مخصصة لك.
            </p>
          </div>
          <button
            type="button"
            onClick={onAddFirstExpense}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-black shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
          >
            <PlusCircle size={18} />
            <span>إضافة مصروف الآن</span>
          </button>
        </div>
      ) : (
        <>
          {/* 4 Live KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
              <span className="text-[10px] font-bold text-slate-400 block">إجمالي الإنفاق ({metrics.periodLabel})</span>
              <span className="text-base sm:text-lg font-black text-slate-900 dark:text-white font-sans block">
                {formatCurrency(metrics.totalSpent, currency)}
              </span>
              <div className="flex items-center gap-1.5 text-[10px] font-bold">
                <span className="text-slate-400">{metrics.transactionCount} عملية</span>
                {metrics.overallChangePercent !== null && (
                  <span
                    className={cn(
                      'inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md font-sans',
                      metrics.overallChangePercent > 0
                        ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400'
                        : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400'
                    )}
                  >
                    {metrics.overallChangePercent > 0 ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
                    {Math.abs(metrics.overallChangePercent)}%
                  </span>
                )}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
              <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                <Flame size={11} className="text-rose-500" />
                أعلى فئة استهلاكاً
              </span>
              <span className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate block">
                {topCategory?.categoryName || '—'}
              </span>
              {topCategory && (
                <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 font-sans block">
                  {formatCurrency(topCategory.totalSpent, currency)} ({topCategory.sharePercent}%)
                </span>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
              <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                <CalendarDays size={11} className="text-indigo-500" />
                أكثر يوم إنفاقاً
              </span>
              <span className="text-sm sm:text-base font-black text-slate-900 dark:text-white block">
                {metrics.peakDay?.dayName || '—'}
              </span>
              {metrics.peakDay && (
                <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 font-sans block">
                  {formatCurrency(metrics.peakDay.totalSpent, currency)} • {metrics.peakDay.transactionCount} عملية
                </span>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
              <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                <Coins size={11} className="text-amber-500" />
                مصاريف صغيرة (≤ {formatCurrency(metrics.microSpending.threshold, currency, 0)})
              </span>
              <span className="text-base sm:text-lg font-black text-amber-600 dark:text-amber-400 font-sans block">
                {formatCurrency(metrics.microSpending.total, currency)}
              </span>
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block">
                {metrics.microSpending.count} عملية ({metrics.microSpending.sharePercent}% من الإجمالي)
              </span>
            </div>
          </div>

          {/* AI Analysis Section: CTA / Loading / Error / Report */}
          {isAnalyzing ? (
            <div className="p-10 rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-emerald-950 text-white text-center space-y-3 shadow-lg">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center animate-pulse">
                <Sparkles size={28} className="text-emerald-300" />
              </div>
              <h3 className="text-sm sm:text-base font-black">
                جاري فحص {metrics.transactionCount} عملية واكتشاف فرص التوفير في أعلى الفئات...
              </h3>
              <p className="text-xs text-slate-300 font-medium">
                نقوم بمراجعة تكرار المشتريات، أيام الذروة، وتوزيع الميزانية لبناء نصائح مخصصة لبياناتك.
              </p>
            </div>
          ) : analysisError ? (
            <div className="p-6 rounded-3xl bg-amber-50 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertTriangle size={22} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h4 className="text-xs sm:text-sm font-black text-amber-900 dark:text-amber-200">
                    تعذر توليد التوصيات الذكية حالياً
                  </h4>
                  <p className="text-xs text-amber-800/90 dark:text-amber-300/90 font-medium leading-relaxed">
                    {analysisError.message}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {(analysisError.code === 'API_KEY_MISSING' || analysisError.code === 'QUOTA_EXCEEDED') && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                  >
                    <Key size={14} />
                    <span>إعداد المفتاح</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onRunAnalysis}
                  className="px-4 py-2 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw size={14} />
                  <span>إعادة المحاولة</span>
                </button>
              </div>
            </div>
          ) : activeReport ? (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-5"
            >
              {/* Personality & Savings Hero */}
              <div className="p-6 sm:p-7 rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-emerald-950 text-white shadow-xl relative overflow-hidden">
                <div className="absolute -top-10 -left-10 w-56 h-56 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none" />
                <div className="relative z-10 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[10px] font-black">
                        <Award size={12} />
                        نمط إنفاقك الشخصي • {activeReport.periodLabel}
                      </span>
                      <h3 className="text-xl sm:text-2xl font-black">
                        {activeReport.spendingPersonality.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-300 font-medium">
                        {activeReport.spendingPersonality.subtitle}
                      </p>
                    </div>
                    <div className="self-start sm:self-center w-20 h-20 rounded-2xl bg-white/10 border border-white/20 flex flex-col items-center justify-center shrink-0">
                      <span className="text-2xl font-black text-emerald-300 font-sans">
                        {activeReport.spendingPersonality.score}
                      </span>
                      <span className="text-[10px] font-bold text-slate-300">من 100</span>
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed font-medium bg-white/5 border border-white/10 rounded-2xl p-4">
                    {activeReport.executiveSummary}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-400/25 flex items-center justify-between">
                      <div>
                        <span className="text-[11px] font-bold text-emerald-200 block">
                          إجمالي الوفر الشهري المقترح
                        </span>
                        <span className="text-xl font-black text-emerald-300 font-sans">
                          {formatCurrency(activeReport.totalMonthlySavingsPotential, currency)}
                        </span>
                      </div>
                      <div className="w-11 h-11 rounded-xl bg-emerald-400/20 text-emerald-300 flex items-center justify-center">
                        <TrendingDown size={22} />
                      </div>
                    </div>
                    <div className="p-4 rounded-2xl bg-violet-500/15 border border-violet-400/25 flex items-center justify-between">
                      <div>
                        <span className="text-[11px] font-bold text-violet-200 block">
                          التوفير التراكمي خلال سنة
                        </span>
                        <span className="text-xl font-black text-violet-200 font-sans">
                          {formatCurrency(activeReport.totalAnnualSavingsPotential, currency)}
                        </span>
                      </div>
                      <div className="w-11 h-11 rounded-xl bg-violet-400/20 text-violet-200 flex items-center justify-center">
                        <PiggyBank size={22} />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Detected Habits */}
              {activeReport.habits.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2 px-1">
                    <Zap size={16} className="text-amber-500" />
                    عادات الإنفاق المكتشفة في سجلك
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {activeReport.habits.map((habit, idx) => (
                      <div
                        key={idx}
                        className={cn(
                          'p-4 rounded-2xl border space-y-2',
                          habit.severity === 'high'
                            ? 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-200/80 dark:border-rose-900/50'
                            : habit.severity === 'positive'
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-900/50'
                            : 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-200/80 dark:border-amber-900/50'
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                            {habit.title}
                          </h4>
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded-full text-[10px] font-black shrink-0',
                              habit.severity === 'high'
                                ? 'bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300'
                                : habit.severity === 'positive'
                                ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300'
                                : 'bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300'
                            )}
                          >
                            {habit.severity === 'high'
                              ? 'تأثير مرتفع'
                              : habit.severity === 'positive'
                              ? 'عادة إيجابية'
                              : 'قابل للتحسين'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 dark:text-slate-300 font-medium leading-relaxed">
                          {habit.observation}
                        </p>
                        <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          الأثر: {habit.impact}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Personalized Tips for Highest-Consuming Categories */}
              {activeReport.categoryTips.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2 px-1">
                    <Flame size={16} className="text-rose-500" />
                    نصائح توفير مخصصة للفئات الأكثر استهلاكاً
                  </h3>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {activeReport.categoryTips.map((tip, idx) => {
                      const matchedCat = metrics.topCategories.find(
                        (c) => c.categoryId === tip.categoryId || c.categoryName === tip.categoryName
                      );
                      const isCapApplied = tip.categoryId ? appliedCaps[tip.categoryId] : false;

                      return (
                        <div
                          key={idx}
                          className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col justify-between gap-4"
                        >
                          <div className="space-y-3">
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div
                                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                                  style={{
                                    backgroundColor: `${matchedCat?.categoryColor || '#10b981'}1f`,
                                    color: matchedCat?.categoryColor || '#10b981',
                                  }}
                                >
                                  <DynamicIcon name={matchedCat?.categoryIcon || 'Tag'} size={19} animate={false} />
                                </div>
                                <div className="min-w-0">
                                  <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
                                    {tip.categoryName}
                                  </h4>
                                  <span className="text-[10px] font-bold text-slate-400 block">
                                    {tip.sharePercent}% من مصاريفك • {tip.difficulty}
                                  </span>
                                </div>
                              </div>
                              <div className="text-left shrink-0">
                                <span className="px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/50 text-emerald-700 dark:text-emerald-300 text-xs font-black font-sans block">
                                  وفر {formatCurrency(tip.monthlyPotentialSavings, currency)}/شهر
                                </span>
                                <span className="text-[10px] font-bold text-slate-400 font-sans block mt-0.5">
                                  تقليص {tip.suggestedCutPercent}%
                                </span>
                              </div>
                            </div>

                            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 space-y-1">
                              <p className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                                {tip.headline}
                              </p>
                              <p className="text-xs text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
                                {tip.rationale}
                              </p>
                            </div>

                            {/* Current vs Suggested Cap */}
                            <div className="grid grid-cols-2 gap-2 text-xs">
                              <div className="p-2.5 rounded-xl border border-slate-200/70 dark:border-slate-700/70">
                                <span className="text-[10px] font-bold text-slate-400 block">
                                  {timeframe === '90d' || timeframe === 'all' ? 'المتوسط الشهري' : 'الصرف الحالي'}
                                </span>
                                <span className="font-black text-rose-600 dark:text-rose-400 font-sans">
                                  {formatCurrency(tip.currentSpend, currency)}
                                </span>
                              </div>
                              <div className="p-2.5 rounded-xl border border-emerald-200/70 dark:border-emerald-800/50 bg-emerald-50/40 dark:bg-emerald-950/20">
                                <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 block">
                                  السقف المقترح
                                </span>
                                <span className="font-black text-emerald-700 dark:text-emerald-400 font-sans">
                                  {formatCurrency(tip.suggestedBudgetCap, currency)}
                                </span>
                              </div>
                            </div>

                            {/* Interactive Action Steps */}
                            <div className="space-y-1.5">
                              <span className="text-[11px] font-black text-slate-700 dark:text-slate-200 block">
                                خطوات عملية (اضغط لتحديد ما ستطبقه):
                              </span>
                              {tip.actionSteps.map((step, sIdx) => {
                                const stepKey = `${idx}-${sIdx}`;
                                const done = !!checkedSteps[stepKey];
                                return (
                                  <button
                                    key={stepKey}
                                    type="button"
                                    onClick={() => toggleStep(stepKey)}
                                    className="w-full flex items-start gap-2 text-right p-1.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                                  >
                                    {done ? (
                                      <CheckCircle2 size={15} className="text-emerald-500 shrink-0 mt-0.5" />
                                    ) : (
                                      <Circle size={15} className="text-slate-300 dark:text-slate-600 shrink-0 mt-0.5" />
                                    )}
                                    <span
                                      className={cn(
                                        'text-xs font-medium leading-snug',
                                        done
                                          ? 'line-through text-slate-400'
                                          : 'text-slate-700 dark:text-slate-300'
                                      )}
                                    >
                                      {step}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Card Actions */}
                          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
                            {tip.categoryId && tip.suggestedBudgetCap > 0 && (
                              <button
                                type="button"
                                onClick={() => handleApplyCap(tip.categoryId!, tip.categoryName, tip.suggestedBudgetCap)}
                                className={cn(
                                  'flex-1 py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer',
                                  isCapApplied
                                    ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                                )}
                              >
                                {isCapApplied ? <CheckCircle2 size={14} /> : <SlidersHorizontal size={14} />}
                                <span>{isCapApplied ? 'تم تطبيق السقف' : 'تطبيق السقف على الميزانية'}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onAskAboutTip(tip.categoryName, tip.headline, tip.suggestedCutPercent)}
                              className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <MessageSquare size={14} />
                              <span>ناقشها</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Quick Wins & Weekly Challenge */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {activeReport.quickWins.length > 0 && (
                  <div className="lg:col-span-7 p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
                    <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <Zap size={16} className="text-emerald-500" />
                      مكاسب سريعة هذا الأسبوع
                    </h4>
                    <div className="space-y-2">
                      {activeReport.quickWins.map((win, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-black text-slate-800 dark:text-slate-100">{win.title}</p>
                            <span className="text-[10px] font-bold text-slate-400">{win.timeframe}</span>
                          </div>
                          <span className="px-2.5 py-1 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-black font-sans shrink-0">
                            +{formatCurrency(win.estimatedSaving, currency)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeReport.weeklyChallenge && (
                  <div className="lg:col-span-5 p-5 rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-700 text-white shadow-md flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 text-[10px] font-black">
                        <Target size={11} />
                        تحدي الأسبوع المخصص
                      </span>
                      <h4 className="text-base font-black">{activeReport.weeklyChallenge.title}</h4>
                      <p className="text-xs text-indigo-100 leading-relaxed font-medium">
                        {activeReport.weeklyChallenge.rule}
                      </p>
                      <div className="pt-1 flex items-center gap-3 text-xs font-black">
                        <span>الفئة: {activeReport.weeklyChallenge.targetCategory}</span>
                        <span>•</span>
                        <span className="font-sans">
                          الهدف: {formatCurrency(activeReport.weeklyChallenge.targetSaving, currency)}
                        </span>
                      </div>
                    </div>
                    {activeReport.weeklyChallenge.targetSaving > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          onSaveChallengeAsGoal(
                            activeReport.weeklyChallenge.title,
                            activeReport.weeklyChallenge.targetSaving
                          )
                        }
                        className="w-full py-2.5 px-4 rounded-xl bg-white text-indigo-700 hover:bg-indigo-50 text-xs font-black transition-colors cursor-pointer"
                      >
                        حفظ التحدي كهدف ادخار
                      </button>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          ) : (
            <div className="p-6 rounded-3xl bg-gradient-to-l from-indigo-50 via-white to-emerald-50 dark:from-indigo-950/30 dark:via-slate-900 dark:to-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-600/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Sparkles size={22} />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    احصل على تقرير ذكي مخصص لعادات إنفاقك
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
                    اضغط على زر «تحليل العادات واقتراح التوفير» لاستخراج أنماط صرفك، نصائح عملية لأعلى فئاتك استهلاكاً، وسقوف ميزانية مقترحة يمكنك تطبيقها بنقرة واحدة.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onRunAnalysis}
                className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-black hover:opacity-90 transition-opacity cursor-pointer shrink-0"
              >
                ابدأ التحليل الآن
              </button>
            </div>
          )}

          {/* Top Consuming Categories + Weekday Rhythm */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Ranked Top Categories */}
            <div className="lg:col-span-7 p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <BarChart3 size={16} className="text-emerald-500" />
                  الفئات الأكثر استهلاكاً
                </h3>
                <span className="text-[10px] font-bold text-slate-400">
                  متوسط يومي: {formatCurrency(metrics.dailyAverage, currency)}
                </span>
              </div>

              <div className="space-y-3">
                {metrics.topCategories.slice(0, 6).map((cat) => (
                  <div key={cat.categoryId} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                          style={{ backgroundColor: `${cat.categoryColor}20`, color: cat.categoryColor }}
                        >
                          <DynamicIcon name={cat.categoryIcon} size={14} animate={false} />
                        </div>
                        <span className="text-xs font-black text-slate-800 dark:text-slate-100 truncate">
                          {cat.categoryName}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400 shrink-0">
                          ({cat.transactionCount})
                        </span>
                        {cat.changePercent !== null && (
                          <span
                            className={cn(
                              'text-[9px] font-black px-1.5 py-0.5 rounded-md font-sans shrink-0',
                              cat.changePercent > 0
                                ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400'
                                : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400'
                            )}
                          >
                            {cat.changePercent > 0 ? '+' : ''}
                            {cat.changePercent}%
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-black text-slate-900 dark:text-white font-sans">
                          {formatCurrency(cat.totalSpent, currency)}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400 font-sans w-10 text-left">
                          {cat.sharePercent}%
                        </span>
                        <button
                          type="button"
                          onClick={() => onAskAboutCategory(cat.categoryName, cat.totalSpent, cat.sharePercent)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-950/40 transition-colors cursor-pointer"
                          title={`اسأل المساعد عن ${cat.categoryName}`}
                          aria-label={`اسأل المساعد عن ${cat.categoryName}`}
                        >
                          <MessageSquare size={13} />
                        </button>
                      </div>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.min(100, Math.max(2, cat.sharePercent))}%`,
                          backgroundColor: cat.categoryColor,
                        }}
                      />
                    </div>
                    {cat.budgetLimit !== undefined && (
                      <div className="flex items-center justify-between text-[10px] font-bold">
                        <span className="text-slate-400">
                          السقف المحدد: {formatCurrency(cat.budgetLimit, currency)}
                        </span>
                        <span
                          className={cn(
                            'font-sans',
                            (cat.budgetUsagePercent || 0) > 100
                              ? 'text-rose-600 dark:text-rose-400'
                              : (cat.budgetUsagePercent || 0) >= 80
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          )}
                        >
                          {cat.budgetUsagePercent}% مستخدم
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Weekday Rhythm + Needs vs Wants */}
            <div className="lg:col-span-5 space-y-5">
              <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <CalendarDays size={16} className="text-indigo-500" />
                    إيقاع الإنفاق حسب أيام الأسبوع
                  </h3>
                  <span className="text-[10px] font-bold text-slate-400">
                    نهاية الأسبوع: {metrics.weekendSharePercent}%
                  </span>
                </div>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={metrics.weekdayBreakdown} margin={{ top: 6, right: 0, left: -24, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b8" opacity={0.18} />
                      <XAxis dataKey="shortName" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 700 }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '14px',
                          background: '#0f172a',
                          border: 'none',
                          color: '#fff',
                          fontSize: '11px',
                          fontWeight: 700,
                        }}
                        labelFormatter={(_, payload) => payload?.[0]?.payload?.dayName || ''}
                        formatter={(val: any) => [formatCurrency(Number(val), currency), 'الإجمالي']}
                      />
                      <Bar dataKey="totalSpent" radius={[6, 6, 0, 0]} maxBarSize={26}>
                        {metrics.weekdayBreakdown.map((entry) => (
                          <Cell
                            key={entry.dayIndex}
                            fill={
                              metrics.peakDay?.dayIndex === entry.dayIndex
                                ? '#f43f5e'
                                : entry.isWeekend
                                ? '#f59e0b'
                                : '#6366f1'
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Needs vs Wants + Payment / Mood */}
              <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
                <div className="space-y-2">
                  <h4 className="text-xs font-black text-slate-800 dark:text-slate-100">توزيع الضروريات والكماليات</h4>
                  <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                    <div
                      className="h-full bg-indigo-500"
                      style={{ width: `${metrics.needsVsWants.needPercent}%` }}
                      title={`ضروريات: ${metrics.needsVsWants.needPercent}%`}
                    />
                    <div
                      className="h-full bg-amber-500"
                      style={{ width: `${metrics.needsVsWants.wantPercent}%` }}
                      title={`كماليات: ${metrics.needsVsWants.wantPercent}%`}
                    />
                    <div
                      className="h-full bg-emerald-500"
                      style={{ width: `${metrics.needsVsWants.savingPercent}%` }}
                      title={`ادخار: ${metrics.needsVsWants.savingPercent}%`}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold">
                    <span className="flex items-center gap-1 text-indigo-600 dark:text-indigo-400">
                      <span className="w-2 h-2 rounded-full bg-indigo-500" />
                      ضروريات {metrics.needsVsWants.needPercent}%
                    </span>
                    <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400">
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                      كماليات {metrics.needsVsWants.wantPercent}%
                    </span>
                    <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      ادخار {metrics.needsVsWants.savingPercent}%
                    </span>
                  </div>
                </div>

                {metrics.paymentMethods.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    <span className="text-[11px] font-black text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                      <CreditCard size={13} className="text-slate-400" />
                      وسائل الدفع
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {metrics.paymentMethods.map((pm) => (
                        <span
                          key={pm.method}
                          className="px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-700 dark:text-slate-300"
                        >
                          {pm.label}: <span className="font-sans">{pm.sharePercent}%</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {metrics.moodPatterns.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    <span className="text-[11px] font-black text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                      <Smile size={13} className="text-slate-400" />
                      الإنفاق حسب الحالة المزاجية
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {metrics.moodPatterns.slice(0, 4).map((m) => (
                        <span
                          key={m.mood}
                          className="px-2.5 py-1 rounded-xl bg-violet-50 dark:bg-violet-950/30 text-[10px] font-bold text-violet-700 dark:text-violet-300"
                        >
                          {m.label}: <span className="font-sans">{formatCurrency(m.total, currency)}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Repeated Spending Items */}
          {metrics.repeatedItems.length > 0 && (
            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Repeat size={16} className="text-amber-500" />
                مصاريف متكررة لافتة
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {metrics.repeatedItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/50 dark:border-slate-700/50 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-black text-slate-800 dark:text-slate-100 truncate">
                        {item.note}
                      </p>
                      <span className="text-[10px] font-bold text-slate-400">
                        {item.categoryName} • تكررت {item.count} مرات
                      </span>
                    </div>
                    <span className="text-xs font-black text-rose-600 dark:text-rose-400 font-sans shrink-0">
                      {formatCurrency(item.total, currency)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default SpendingHabitsPanel;
