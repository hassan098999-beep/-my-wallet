import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Zap,
  Check,
  CheckCircle2,
  ArrowLeft,
  Sparkles,
  Loader2,
  RefreshCw,
  AlertCircle,
  Wallet,
  PlusCircle,
  ChartPie,
  Coins,
  Repeat,
  Calendar,
  SlidersHorizontal,
  ShieldPlus,
  HandCoins,
  Lightbulb,
  Settings,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { cn, formatCurrency, hapticFeedback, safeStorage } from '../../utils';
import {
  InstantSavingsTip,
  SmartHealthReport,
  TipAction,
  TipDifficulty,
} from '../../utils/smartFinancialHealth';
import { DynamicIcon } from '../DynamicIcon';
import {
  generateSmartHealthAIReview,
  getApiKey,
  SmartHealthAIReview,
} from '../../services/geminiService';

const APPLIED_TIPS_STORAGE_KEY = 'masarifi_health_applied_tips_v1';

const FALLBACK_TIP_ICONS: Record<string, React.ComponentType<{ size?: number; style?: React.CSSProperties }>> = {
  Wallet,
  PlusCircle,
  ChartPie,
  Coins,
  Repeat,
  Calendar,
  SlidersHorizontal,
  ShieldPlus,
  HandCoins,
  Lightbulb,
};

const DIFFICULTY_STYLES: Record<TipDifficulty, string> = {
  فوري: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
  سهل: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25',
  متوسط: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25',
};

type TipFilter = 'all' | 'instant' | 'easy' | 'high';

interface InstantSavingsTipsProps {
  report: SmartHealthReport;
  currency: string;
  onExecuteAction: (action: TipAction) => Promise<void>;
}

function loadAppliedMap(): Record<string, string[]> {
  try {
    const raw = safeStorage.getItem(APPLIED_TIPS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export const InstantSavingsTips: React.FC<InstantSavingsTipsProps> = ({
  report,
  currency,
  onExecuteAction,
}) => {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<TipFilter>('all');
  const [appliedIds, setAppliedIds] = useState<string[]>(() => loadAppliedMap()[report.monthKey] || []);
  const [busyTipId, setBusyTipId] = useState<string | null>(null);

  // Real optional Gemini AI executive review (no mock fallback)
  const [aiReview, setAiReview] = useState<SmartHealthAIReview | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const hasApiKey = useMemo(() => Boolean(getApiKey()), []);

  useEffect(() => {
    setAppliedIds(loadAppliedMap()[report.monthKey] || []);
    setAiReview(null);
    setAiError(null);
  }, [report.monthKey]);

  const toggleApplied = (tipId: string) => {
    hapticFeedback('light');
    setAppliedIds((prev) => {
      const next = prev.includes(tipId) ? prev.filter((id) => id !== tipId) : [...prev, tipId];
      const all = loadAppliedMap();
      all[report.monthKey] = next;
      safeStorage.setItem(APPLIED_TIPS_STORAGE_KEY, JSON.stringify(all));
      return next;
    });
  };

  const handleActionClick = async (tip: InstantSavingsTip) => {
    if (busyTipId) return;
    hapticFeedback('medium');
    setBusyTipId(tip.id);
    try {
      await onExecuteAction(tip.action);
      if (
        (tip.action.type === 'apply_budget_cap' || tip.action.type === 'create_emergency_goal') &&
        !appliedIds.includes(tip.id)
      ) {
        toggleApplied(tip.id);
      }
    } finally {
      setBusyTipId(null);
    }
  };

  const filteredTips = useMemo(() => {
    switch (filter) {
      case 'instant':
        return report.instantTips.filter((t) => t.difficulty === 'فوري');
      case 'easy':
        return report.instantTips.filter((t) => t.difficulty === 'سهل');
      case 'high':
        return report.instantTips.filter((t) => t.priority === 'high' || t.estimatedMonthlySaving > 0);
      case 'all':
      default:
        return report.instantTips;
    }
  }, [report.instantTips, filter]);

  const appliedStats = useMemo(() => {
    const appliedSet = new Set(appliedIds);
    const matched = report.instantTips.filter((t) => appliedSet.has(t.id));
    const savedMonthly = matched.reduce((s, t) => s + t.estimatedMonthlySaving, 0);
    return { count: matched.length, savedMonthly };
  }, [report.instantTips, appliedIds]);

  const handleRunAIReview = async () => {
    if (aiLoading) return;
    hapticFeedback('medium');
    setAiLoading(true);
    setAiError(null);
    try {
      const review = await generateSmartHealthAIReview({
        monthLabel: report.monthLabel,
        score: report.score,
        grade: report.grade,
        currency,
        totalIncome: report.metrics.totalIncome,
        totalConsumption: report.metrics.totalConsumption,
        netSavings: report.metrics.netSavings,
        savingsRate: report.metrics.savingsRate,
        emergencyMonths: report.metrics.emergencyMonths,
        liquidReserve: report.metrics.liquidReserve,
        totalDebtOwed: report.metrics.totalDebtOwed,
        dimensions: report.dimensions.map((d) => ({
          title: d.title,
          score: d.score,
          maxScore: d.maxScore,
          currentValue: d.currentValue,
        })),
        topCategories: report.simulatorTargets.map((t) => ({
          name: t.name,
          currentSpend: t.currentSpend,
          sharePercent: t.sharePercent,
        })),
      });
      setAiReview(review);
      toast.success('تم إعداد القراءة العميقة بالذكاء الاصطناعي');
    } catch (err: any) {
      const code = String(err?.message || '');
      if (code === 'API_KEY_MISSING') {
        setAiError('مفتاح Gemini API غير مضبوط. أضفه من صفحة الإعدادات ← المساعد الذكي لتفعيل التحليل العميق.');
      } else if (code === 'QUOTA_EXCEEDED') {
        setAiError('تم تجاوز حصة طلبات Gemini API مؤقتاً. حاول مجدداً بعد قليل.');
      } else {
        setAiError('تعذر الاتصال بخدمة الذكاء الاصطناعي حالياً. النصائح الفورية أعلاه تبقى محدّثة بالكامل من أرقامك.');
      }
    } finally {
      setAiLoading(false);
    }
  };

  const filterTabs: { id: TipFilter; label: string; count: number }[] = [
    { id: 'all', label: 'الكل', count: report.instantTips.length },
    {
      id: 'instant',
      label: 'فوري',
      count: report.instantTips.filter((t) => t.difficulty === 'فوري').length,
    },
    {
      id: 'easy',
      label: 'سهل',
      count: report.instantTips.filter((t) => t.difficulty === 'سهل').length,
    },
    {
      id: 'high',
      label: 'أثر عالٍ',
      count: report.instantTips.filter((t) => t.priority === 'high' || t.estimatedMonthlySaving > 0).length,
    },
  ];

  const renderTipIcon = (tip: InstantSavingsTip) => {
    const color = tip.categoryColor || '#10b981';
    if (tip.categoryId && tip.categoryIcon) {
      return (
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
          style={{
            backgroundColor: `${color}18`,
            borderColor: `${color}35`,
            color,
          }}
        >
          <DynamicIcon name={tip.categoryIcon} size={19} animate={false} />
        </div>
      );
    }
    const IconComp = (tip.categoryIcon && FALLBACK_TIP_ICONS[tip.categoryIcon]) || Lightbulb;
    return (
      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
        style={{
          backgroundColor: `${color}18`,
          borderColor: `${color}35`,
        }}
      >
        <IconComp size={19} style={{ color }} />
      </div>
    );
  };

  return (
    <section id="health-tips" className="space-y-4 scroll-mt-20">
      {/* Header + Potential Savings Banner */}
      <div className="rounded-3xl bg-gradient-to-l from-emerald-600 to-teal-700 text-white p-5 md:p-6 shadow-md shadow-emerald-600/15 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 text-right">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/15 text-[11px] font-bold">
            <Zap size={13} />
            <span>تحليل فوري مبني على أرقامك الفعلية</span>
          </div>
          <h3 className="text-lg md:text-xl font-black leading-snug">
            {report.totalPotentialMonthlySaving > 0
              ? 'نصائح ادخار فورية مخصصة لحسابك'
              : 'خطوات فورية لتحسين صحتك المالية'}
          </h3>
          <p className="text-xs text-emerald-50/90 font-medium leading-relaxed max-w-xl">
            {report.totalPotentialMonthlySaving > 0
              ? 'توصيات عملية مستخرجة مباشرة من فئات إنفاقك، تجاوزات الميزانية، وعادات الصرف المتكررة خلال هذه الدورة.'
              : 'نفّذ الخطوات التالية لتفعيل كامل مؤشرات الادخار واكتشاف فرص توفير رقمية دقيقة.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {report.totalPotentialMonthlySaving > 0 && (
            <div className="rounded-2xl bg-white/15 backdrop-blur-xs border border-white/20 px-4 py-3 text-right min-w-[165px]">
              <span className="block text-[10px] font-bold text-emerald-100">
                فرصة توفير تقديرية
              </span>
              <span className="block text-xl font-black font-mono tabular-nums mt-0.5" dir="ltr">
                {formatCurrency(report.totalPotentialMonthlySaving, currency)}
              </span>
              <span className="block text-[10px] font-semibold text-emerald-100/90" dir="ltr">
                ≈ {formatCurrency(report.totalPotentialAnnualSaving, currency)} / سنة
              </span>
            </div>
          )}

          <div className="rounded-2xl bg-slate-950/20 border border-white/15 px-4 py-3 text-right min-w-[130px]">
            <span className="block text-[10px] font-bold text-emerald-100">تم التطبيق</span>
            <span className="block text-xl font-black font-mono tabular-nums mt-0.5" dir="ltr">
              {appliedStats.count} / {report.instantTips.length}
            </span>
            <span className="block text-[10px] font-semibold text-emerald-100/90 truncate">
              {appliedStats.savedMonthly > 0
                ? `وفر ${formatCurrency(appliedStats.savedMonthly, currency)}`
                : 'علّم ما تطبّقه'}
            </span>
          </div>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {filterTabs.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                hapticFeedback('light');
                setFilter(tab.id);
              }}
              className={cn(
                'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border whitespace-nowrap transition-all cursor-pointer',
                active
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white shadow-xs'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  'text-[10px] font-mono px-1.5 py-0.2 rounded-md',
                  active
                    ? 'bg-white/20 text-white dark:bg-slate-900/15 dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                )}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tips Grid */}
      {filteredTips.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredTips.map((tip) => {
            const isApplied = appliedIds.includes(tip.id);
            const isBusy = busyTipId === tip.id;

            return (
              <motion.article
                key={tip.id}
                layout
                className={cn(
                  'rounded-2xl bg-white dark:bg-slate-900 border p-5 shadow-xs flex flex-col justify-between gap-4 transition-all text-right',
                  isApplied
                    ? 'border-emerald-300 dark:border-emerald-800/80 bg-emerald-50/30 dark:bg-emerald-950/15'
                    : 'border-slate-200/80 dark:border-slate-800/80 hover:border-emerald-400/50'
                )}
              >
                <div className="space-y-3">
                  {/* Top Row */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      {renderTipIcon(tip)}
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {tip.tag}
                          </span>
                          <span
                            className={cn(
                              'text-[10px] font-bold px-2 py-0.5 rounded-md border',
                              DIFFICULTY_STYLES[tip.difficulty]
                            )}
                          >
                            {tip.difficulty}
                          </span>
                          {tip.scoreBoostEstimate > 0 && (
                            <span
                              className="text-[10px] font-black font-mono px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/50"
                              dir="ltr"
                            >
                              +{tip.scoreBoostEstimate} نقطة
                            </span>
                          )}
                        </div>
                        <h4
                          className={cn(
                            'text-sm md:text-base font-black text-slate-900 dark:text-white leading-snug',
                            isApplied && 'line-through decoration-emerald-500/60 text-slate-500 dark:text-slate-400'
                          )}
                        >
                          {tip.title}
                        </h4>
                      </div>
                    </div>

                    {isApplied && (
                      <CheckCircle2 size={20} className="text-emerald-500 shrink-0 mt-0.5" />
                    )}
                  </div>

                  {/* Savings highlight strip */}
                  {tip.estimatedMonthlySaving > 0 && (
                    <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-950/35 border border-emerald-200/60 dark:border-emerald-800/50 px-3 py-2 flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-200">
                        الوفر المتوقع
                      </span>
                      <div className="flex items-center gap-2 font-mono tabular-nums" dir="ltr">
                        <span className="text-xs font-black text-emerald-700 dark:text-emerald-300">
                          {formatCurrency(tip.estimatedMonthlySaving, currency)} / شهر
                        </span>
                        <span className="text-[10px] font-bold text-emerald-600/80 dark:text-emerald-400/80">
                          ({formatCurrency(tip.estimatedAnnualSaving, currency)} / سنة)
                        </span>
                      </div>
                    </div>
                  )}

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
                    {tip.description}
                  </p>

                  {/* Actionable steps */}
                  <ul className="space-y-1.5 pt-1">
                    {tip.steps.map((step, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 leading-relaxed"
                      >
                        <span className="w-4 h-4 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-mono font-black flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Action Bar */}
                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex-wrap">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleActionClick(tip)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-xs font-black transition-all cursor-pointer disabled:opacity-60 shadow-xs"
                  >
                    {isBusy ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <>
                        <span>{tip.action.label}</span>
                        <ArrowLeft size={13} />
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleApplied(tip.id)}
                    className={cn(
                      'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer',
                      isApplied
                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                    )}
                  >
                    <Check size={14} />
                    <span>{isApplied ? 'تم التطبيق' : 'تحديد كمطبّق'}</span>
                  </button>
                </div>
              </motion.article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 text-center text-xs font-bold text-slate-500 dark:text-slate-400">
          لا توجد نصائح مطابقة لهذا التصنيف حالياً. اختر «الكل» لاستعراض جميع التوصيات.
        </div>
      )}

      {/* Optional Real Gemini Deep Review Panel */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-indigo-200/70 dark:border-indigo-900/60 p-5 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 text-right">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Sparkles size={19} />
            </div>
            <div>
              <h4 className="text-sm md:text-base font-black text-slate-900 dark:text-white">
                قراءة تنفيذية عميقة بالذكاء الاصطناعي (اختياري)
              </h4>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                {hasApiKey
                  ? 'اطلب تشخيصاً مكتوباً يرتّب أهم 3 أولويات بناءً على أرقامك الحالية.'
                  : 'النصائح أعلاه تُحسب محلياً من أرقامك بدون إنترنت. لتفعيل القراءة الذكية العميقة، أضف مفتاح Gemini API من الإعدادات.'}
              </p>
            </div>
          </div>

          <div className="shrink-0 self-end sm:self-center">
            {hasApiKey ? (
              <button
                type="button"
                disabled={aiLoading || !report.hasActivity}
                onClick={handleRunAIReview}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black transition-all cursor-pointer disabled:opacity-50 shadow-xs"
              >
                {aiLoading ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>جاري التحليل...</span>
                  </>
                ) : aiReview ? (
                  <>
                    <RefreshCw size={14} />
                    <span>تحديث التحليل</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={14} />
                    <span>توليد قراءة ذكية</span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/settings')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
              >
                <Settings size={14} />
                <span>إعداد مفتاح الذكاء الاصطناعي</span>
              </button>
            )}
          </div>
        </div>

        {aiError && (
          <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 px-4 py-3 flex items-center gap-2 text-xs font-bold text-rose-700 dark:text-rose-300">
            <AlertCircle size={16} className="shrink-0" />
            <span>{aiError}</span>
          </div>
        )}

        {aiReview && (
          <div className="rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/60 dark:border-indigo-800/50 p-4 space-y-3 text-right">
            <div>
              <h5 className="text-sm font-black text-indigo-950 dark:text-indigo-200">
                {aiReview.headline}
              </h5>
              <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed font-medium mt-1">
                {aiReview.diagnosis}
              </p>
            </div>
            {aiReview.topPriorities.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {aiReview.topPriorities.map((p, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-white dark:bg-slate-900 border border-indigo-100 dark:border-indigo-900/50 p-3 space-y-1"
                  >
                    <span className="text-[10px] font-black text-indigo-600 dark:text-indigo-400">
                      أولوية {idx + 1}
                    </span>
                    <p className="text-xs font-black text-slate-900 dark:text-white">{p.title}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium leading-relaxed">
                      {p.reason}
                    </p>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-bold pt-1 border-t border-slate-100 dark:border-slate-800">
                      الخطوة: {p.quickStep}
                    </p>
                  </div>
                ))}
              </div>
            )}
            {aiReview.encouragement && (
              <p className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                {aiReview.encouragement}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

export default InstantSavingsTips;
