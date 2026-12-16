import React, { useEffect, useMemo, useState } from 'react';
import {
  SlidersHorizontal,
  RotateCcw,
  Sparkles,
  ArrowLeft,
  Check,
  Loader2,
  Plus,
} from 'lucide-react';
import { cn, formatCurrency, hapticFeedback } from '../../utils';
import {
  CoreScoreSnapshot,
  evaluateCoreHealthScore,
  getGradeMeta,
  SmartHealthReport,
} from '../../utils/smartFinancialHealth';
import { DynamicIcon } from '../DynamicIcon';

interface SmartSavingsSimulatorProps {
  report: SmartHealthReport;
  currency: string;
  onApplySimulatedCaps: (caps: Record<string, number>, totalSaved: number) => Promise<void>;
  onOpenAddExpense: () => void;
}

export const SmartSavingsSimulator: React.FC<SmartSavingsSimulatorProps> = ({
  report,
  currency,
  onApplySimulatedCaps,
  onOpenAddExpense,
}) => {
  const targetSignature = useMemo(
    () => `${report.monthKey}::${report.simulatorTargets.map((t) => t.categoryId).join(',')}`,
    [report.monthKey, report.simulatorTargets]
  );

  const [cuts, setCuts] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const t of report.simulatorTargets) {
      init[t.categoryId] = t.recommendedCutPercent;
    }
    return init;
  });
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    const next: Record<string, number> = {};
    for (const t of report.simulatorTargets) {
      next[t.categoryId] = t.recommendedCutPercent;
    }
    setCuts(next);
  }, [targetSignature]);

  const simulation = useMemo(() => {
    let totalSaved = 0;
    let savedNeeds = 0;
    let savedWants = 0;
    let clearedExceeded = 0;
    const newCaps: Record<string, number> = {};

    const rows = report.simulatorTargets.map((t) => {
      const pct = cuts[t.categoryId] ?? 0;
      const saved = Math.round(((t.currentSpend * pct) / 100) * 1000) / 1000;
      const newCap = Math.max(0, Math.round((t.currentSpend - saved) * 1000) / 1000);
      totalSaved += saved;
      if (t.type === 'want') savedWants += saved;
      else if (t.type === 'need') savedNeeds += saved;
      if (t.currentBudgetCap > 0 && t.currentSpend > t.currentBudgetCap && newCap <= t.currentBudgetCap) {
        clearedExceeded++;
      }
      if (pct > 0) {
        newCaps[t.categoryId] = newCap;
      }
      return { ...t, cutPct: pct, saved, newCap };
    });

    totalSaved = Math.round(totalSaved * 1000) / 1000;
    const annualSaved = Math.round(totalSaved * 12 * 1000) / 1000;

    const nextSnap: CoreScoreSnapshot = {
      ...report._coreSnapshot,
      consumption: Math.max(0, report._coreSnapshot.consumption - totalSaved),
      needsAmount: Math.max(0, report._coreSnapshot.needsAmount - savedNeeds),
      wantsAmount: Math.max(0, report._coreSnapshot.wantsAmount - savedWants),
      exceededBudgetsCount: Math.max(0, report._coreSnapshot.exceededBudgetsCount - clearedExceeded),
    };

    const nextEval = evaluateCoreHealthScore(nextSnap);
    const projectedScore = nextEval.score;
    const scoreGain = projectedScore - report.score;
    const projectedGrade = getGradeMeta(projectedScore);

    const projectedNet = report.metrics.netSavings + totalSaved;
    const projectedSavingsRate =
      report.metrics.totalIncome > 0
        ? Math.round((projectedNet / report.metrics.totalIncome) * 1000) / 10
        : null;

    return {
      rows,
      totalSaved,
      annualSaved,
      newCaps,
      projectedScore,
      scoreGain,
      projectedGrade,
      projectedSavingsRate,
    };
  }, [report, cuts]);

  const handleSlider = (categoryId: string, value: number) => {
    hapticFeedback('light');
    setCuts((prev) => ({ ...prev, [categoryId]: value }));
  };

  const handleReset = () => {
    hapticFeedback('light');
    const zeros: Record<string, number> = {};
    for (const t of report.simulatorTargets) zeros[t.categoryId] = 0;
    setCuts(zeros);
  };

  const handleApplyRecommended = () => {
    hapticFeedback('light');
    const rec: Record<string, number> = {};
    for (const t of report.simulatorTargets) rec[t.categoryId] = t.recommendedCutPercent;
    setCuts(rec);
  };

  const handleCommitCaps = async () => {
    if (applying || simulation.totalSaved <= 0) return;
    hapticFeedback('medium');
    setApplying(true);
    try {
      await onApplySimulatedCaps(simulation.newCaps, simulation.totalSaved);
    } finally {
      setApplying(false);
    }
  };

  return (
    <section
      id="health-simulator"
      className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 p-5 md:p-6 shadow-xs space-y-5 scroll-mt-20"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-right space-y-0.5">
          <h3 className="text-base md:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
            <SlidersHorizontal size={18} className="text-emerald-600 dark:text-emerald-400" />
            <span>محاكي التوفير الذكي</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            حرّك المؤشرات على أعلى فئات إنفاقك الفعلية لمعاينة أثر الترشيد الفوري على درجتك المالية
          </p>
        </div>

        {report.simulatorTargets.length > 0 && (
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <button
              type="button"
              onClick={handleApplyRecommended}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100/80 transition-colors cursor-pointer"
            >
              <Sparkles size={13} />
              <span>المقترح</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer"
            >
              <RotateCcw size={13} />
              <span>تصفير</span>
            </button>
          </div>
        )}
      </div>

      {report.simulatorTargets.length === 0 ? (
        <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center space-y-3">
          <p className="text-xs md:text-sm font-bold text-slate-600 dark:text-slate-300">
            يظهر المحاكي تلقائياً أعلى 4 فئات صرف مسجلة في هذه الدورة.
          </p>
          <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
            أضف أول عملية مصروف لتتمكن من تجربة سيناريوهات التوفير وتثبيت السقوف مباشرة.
          </p>
          <button
            type="button"
            onClick={onOpenAddExpense}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition-colors cursor-pointer"
          >
            <Plus size={14} />
            <span>إضافة أول مصروف</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Sliders Column */}
          <div className="lg:col-span-7 space-y-3.5">
            {simulation.rows.map((row) => (
              <div
                key={row.categoryId}
                className="rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/60 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${row.color}1f`, color: row.color }}
                    >
                      <DynamicIcon name={row.icon} size={17} animate={false} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs md:text-sm font-black text-slate-900 dark:text-white truncate">
                          {row.name}
                        </span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 shrink-0">
                          {row.type === 'want' ? 'كماليات' : 'ضروريات'}
                        </span>
                      </div>
                      <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                        الحالي:{' '}
                        <span className="font-mono font-bold text-slate-700 dark:text-slate-200" dir="ltr">
                          {formatCurrency(row.currentSpend, currency)}
                        </span>{' '}
                        ({row.sharePercent}%)
                      </span>
                    </div>
                  </div>

                  <div className="text-left shrink-0">
                    <span
                      className={cn(
                        'inline-block text-xs font-black font-mono px-2.5 py-1 rounded-lg',
                        row.cutPct > 0
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                          : 'bg-slate-200/70 dark:bg-slate-700 text-slate-500 dark:text-slate-300'
                      )}
                      dir="ltr"
                    >
                      -{row.cutPct}%
                    </span>
                  </div>
                </div>

                <input
                  type="range"
                  min={0}
                  max={50}
                  step={5}
                  value={row.cutPct}
                  aria-label={`نسبة تقليص ${row.name}`}
                  onChange={(e) => handleSlider(row.categoryId, Number(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer h-2 bg-slate-200 dark:bg-slate-700 rounded-lg"
                />

                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  <span>
                    السقف الجديد:{' '}
                    <span className="font-mono text-slate-800 dark:text-slate-100" dir="ltr">
                      {formatCurrency(row.newCap, currency)}
                    </span>
                  </span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-mono" dir="ltr">
                    {row.saved > 0 ? `+${formatCurrency(row.saved, currency)} وفر` : 'بدون تغيير'}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Live Impact Card */}
          <div className="lg:col-span-5 rounded-3xl bg-slate-900 dark:bg-slate-950 text-white p-5 space-y-5 border border-slate-800">
            <div className="space-y-2 text-center">
              <span className="text-[11px] font-bold text-slate-400">
                أثر السيناريو على مؤشر الصحة
              </span>
              <div className="flex items-center justify-center gap-3" dir="ltr">
                <div className="flex flex-col items-center">
                  <span className="text-2xl font-black font-mono text-slate-400">
                    {report.score}
                  </span>
                  <span className="text-[10px] font-bold text-slate-500">الحالي</span>
                </div>
                <ArrowLeft size={20} className="text-emerald-400 rotate-180" />
                <div className="flex flex-col items-center">
                  <span className="text-4xl font-black font-mono text-emerald-400">
                    {simulation.projectedScore}
                  </span>
                  <span className="text-[10px] font-bold text-emerald-300">
                    {simulation.projectedGrade.grade}
                  </span>
                </div>
              </div>
              {simulation.scoreGain > 0 && (
                <span
                  className="inline-block text-xs font-black font-mono px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                  dir="ltr"
                >
                  +{simulation.scoreGain} نقطة تحسّن
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-white/5 border border-white/10 p-3 text-right">
                <span className="block text-[10px] font-bold text-slate-400">وفر شهري إضافي</span>
                <span className="block text-sm font-black font-mono text-emerald-400 mt-1 truncate" dir="ltr">
                  {formatCurrency(simulation.totalSaved, currency)}
                </span>
              </div>
              <div className="rounded-2xl bg-white/5 border border-white/10 p-3 text-right">
                <span className="block text-[10px] font-bold text-slate-400">وفر سنوي متوقع</span>
                <span className="block text-sm font-black font-mono text-white mt-1 truncate" dir="ltr">
                  {formatCurrency(simulation.annualSaved, currency)}
                </span>
              </div>
            </div>

            {simulation.projectedSavingsRate !== null && (
              <div className="rounded-2xl bg-white/5 border border-white/10 px-3.5 py-2.5 flex items-center justify-between text-xs font-bold">
                <span className="text-slate-300">معدل الادخار الجديد</span>
                <span className="font-mono text-emerald-300" dir="ltr">
                  {simulation.projectedSavingsRate}%
                </span>
              </div>
            )}

            <button
              type="button"
              disabled={applying || simulation.totalSaved <= 0}
              onClick={handleCommitCaps}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 text-xs md:text-sm font-black flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-45 shadow-lg shadow-emerald-500/20"
            >
              {applying ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>جاري حفظ السقوف...</span>
                </>
              ) : (
                <>
                  <Check size={16} strokeWidth={3} />
                  <span>تطبيق كسقوف ميزانية لهذا الشهر</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </section>
  );
};

export default SmartSavingsSimulator;
