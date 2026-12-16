import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  TrendingUp,
  TrendingDown,
  Minus,
  CheckCircle2,
  CirclePlus,
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  ShieldCheck,
  Calculator,
  Info,
  X,
  Plus,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn, formatCurrency, hapticFeedback } from '../../utils';
import {
  SmartHealthReport,
  simulateQuickHealth,
} from '../../utils/smartFinancialHealth';

interface HealthScoreHeroProps {
  report: SmartHealthReport;
  currency: string;
  onOpenAddExpense: () => void;
}

const ScoreArcGauge: React.FC<{
  score: number;
  strokeStart: string;
  strokeEnd: string;
  grade: string;
  badgeClass: string;
  isPreliminary: boolean;
}> = ({ score, strokeStart, strokeEnd, grade, badgeClass, isPreliminary }) => {
  // 240-degree semicircular-style arc
  const size = 220;
  const strokeWidth = 16;
  const radius = (size - strokeWidth) / 2 - 6;
  const circumference = 2 * Math.PI * radius;
  const arcFraction = 240 / 360;
  const arcLength = circumference * arcFraction;
  const clamped = Math.min(100, Math.max(0, score));
  const progressOffset = arcLength * (1 - clamped / 100);
  const gradientId = 'smartHealthScoreGrad';

  return (
    <div className="relative flex flex-col items-center justify-center w-[220px] h-[196px] mx-auto select-none">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="overflow-visible"
        aria-label={`مؤشر الصحة المالية ${clamped} من 100`}
        role="img"
      >
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={strokeStart} />
            <stop offset="100%" stopColor={strokeEnd} />
          </linearGradient>
        </defs>

        {/* Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeDasharray={`${arcLength} ${circumference}`}
          strokeLinecap="round"
          transform={`rotate(150 ${size / 2} ${size / 2})`}
          className="text-slate-100 dark:text-slate-800/90"
        />

        {/* Animated Value Arc */}
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={strokeWidth}
          strokeDasharray={`${arcLength} ${circumference}`}
          strokeLinecap="round"
          transform={`rotate(150 ${size / 2} ${size / 2})`}
          initial={{ strokeDashoffset: arcLength }}
          animate={{ strokeDashoffset: progressOffset }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        />

        {/* Subtle tick markers at 0, 50, 100 */}
        {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => {
          const angleDeg = 150 + t * 240;
          const angleRad = (angleDeg * Math.PI) / 180;
          const innerR = radius - strokeWidth / 2 - 6;
          const outerR = radius - strokeWidth / 2 - 2;
          return (
            <line
              key={idx}
              x1={size / 2 + innerR * Math.cos(angleRad)}
              y1={size / 2 + innerR * Math.sin(angleRad)}
              x2={size / 2 + outerR * Math.cos(angleRad)}
              y2={size / 2 + outerR * Math.sin(angleRad)}
              stroke="currentColor"
              strokeWidth={idx === 0 || idx === 2 || idx === 4 ? 2 : 1.2}
              strokeLinecap="round"
              className="text-slate-300 dark:text-slate-700"
            />
          );
        })}
      </svg>

      {/* Center Readout */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pt-3">
        <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500">
          {isPreliminary ? 'درجة أولية' : 'الدرجة الإجمالية'}
        </span>
        <div className="flex items-baseline gap-1 mt-0.5" dir="ltr">
          <motion.span
            key={clamped}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="text-5xl font-black font-mono tabular-nums text-slate-900 dark:text-white leading-none"
          >
            {clamped}
          </motion.span>
          <span className="text-sm font-bold text-slate-400 font-mono">/100</span>
        </div>
        <span
          className={cn(
            'mt-2.5 px-3 py-1 rounded-full text-xs font-black border',
            badgeClass
          )}
        >
          {grade}
        </span>
      </div>

      {/* Bottom Scale Labels */}
      <div
        className="absolute bottom-2 inset-x-7 flex items-center justify-between text-[10px] font-bold font-mono text-slate-400"
        dir="ltr"
      >
        <span>0</span>
        <span>50</span>
        <span>100</span>
      </div>
    </div>
  );
};

export const HealthScoreHero: React.FC<HealthScoreHeroProps> = ({
  report,
  currency,
  onOpenAddExpense,
}) => {
  const navigate = useNavigate();
  const [showEstimator, setShowEstimator] = useState(false);
  const [estIncome, setEstIncome] = useState('1800');
  const [estExpense, setEstExpense] = useState('1350');
  const [estLiquid, setEstLiquid] = useState(() =>
    String(Math.round(report.metrics.liquidReserve || 1500))
  );
  const [estDebt, setEstDebt] = useState(() =>
    String(Math.round(report.metrics.totalDebtOwed || 0))
  );

  const quickResult = useMemo(() => {
    if (!showEstimator) return null;
    const inc = parseFloat(estIncome) || 0;
    const exp = parseFloat(estExpense) || 0;
    if (inc <= 0 && exp <= 0) return null;
    return simulateQuickHealth(
      {
        monthlyIncome: inc,
        monthlyExpense: exp,
        liquidSavings: parseFloat(estLiquid) || 0,
        totalDebt: parseFloat(estDebt) || 0,
      },
      currency
    );
  }, [showEstimator, estIncome, estExpense, estLiquid, estDebt, currency]);

  const { gradeMeta, metrics, dataCompleteness } = report;

  const kpis = [
    {
      label: 'إجمالي الدخل',
      value: formatCurrency(metrics.totalIncome, currency),
      sub: metrics.totalIncome > 0 ? 'مسجل في الدورة' : 'غير مسجل بعد',
      icon: ArrowDownLeft,
      colorClass: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50',
      valClass: 'text-slate-900 dark:text-white',
    },
    {
      label: 'مصاريف الاستهلاك',
      value: formatCurrency(metrics.totalConsumption, currency),
      sub:
        metrics.expenseCount > 0
          ? `${metrics.expenseCount} عملية مسجلة`
          : 'لا توجد مصاريف',
      icon: ArrowUpRight,
      colorClass: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50',
      valClass: 'text-slate-900 dark:text-white',
    },
    {
      label: 'الصافي والادخار',
      value: formatCurrency(metrics.netSavings, currency),
      sub:
        metrics.savingsRate !== null
          ? `معدل الادخار ${metrics.savingsRate}%`
          : 'يُحسب بعد تسجيل الدخل',
      icon: Wallet,
      colorClass:
        metrics.netSavings >= 0
          ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50'
          : 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50',
      valClass:
        metrics.netSavings >= 0
          ? 'text-emerald-700 dark:text-emerald-400'
          : 'text-rose-600 dark:text-rose-400',
    },
    {
      label: 'السيولة والاحتياطي',
      value: formatCurrency(metrics.liquidReserve, currency),
      sub: `تغطي ${metrics.emergencyMonths} شهر`,
      icon: ShieldCheck,
      colorClass: 'text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50',
      valClass: 'text-slate-900 dark:text-white',
    },
  ];

  return (
    <div className="space-y-4">
      <section className="relative overflow-hidden rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 shadow-sm p-5 md:p-7">
        {/* Subtle ambient accent glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full opacity-[0.09] blur-3xl"
          style={{ backgroundColor: gradeMeta.accentHex }}
        />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Score Gauge Column */}
          <div className="lg:col-span-4 flex flex-col items-center justify-center lg:border-l lg:border-slate-100 lg:dark:border-slate-800/80 lg:pl-6">
            <ScoreArcGauge
              score={report.score}
              strokeStart={gradeMeta.strokeStart}
              strokeEnd={gradeMeta.strokeEnd}
              grade={gradeMeta.grade}
              badgeClass={gradeMeta.badgeClass}
              isPreliminary={report.isPreliminary}
            />

            {/* Delta vs previous month */}
            <div className="mt-1 flex items-center justify-center gap-2 flex-wrap">
              {report.scoreDelta !== null ? (
                <span
                  className={cn(
                    'inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-black border',
                    report.scoreDelta > 0
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/60'
                      : report.scoreDelta < 0
                      ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200/80 dark:border-rose-800/60'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  )}
                >
                  {report.scoreDelta > 0 ? (
                    <TrendingUp size={13} />
                  ) : report.scoreDelta < 0 ? (
                    <TrendingDown size={13} />
                  ) : (
                    <Minus size={13} />
                  )}
                  <span dir="ltr" className="font-mono">
                    {report.scoreDelta > 0 ? `+${report.scoreDelta}` : report.scoreDelta}
                  </span>
                  <span>عن الشهر السابق</span>
                </span>
              ) : (
                <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                  {report.monthLabel} • {report.rangeLabel}
                </span>
              )}
            </div>
          </div>

          {/* Summary & KPIs Column */}
          <div className="lg:col-span-8 space-y-5 text-right">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={cn(
                      'text-[11px] font-black px-2.5 py-1 rounded-lg border',
                      gradeMeta.badgeClass
                    )}
                  >
                    {gradeMeta.label}
                  </span>
                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {report.isPreliminary
                      ? `تقييم أولي • اكتمال البيانات ${dataCompleteness.percent}%`
                      : `دقة التقييم ${dataCompleteness.percent}%`}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    hapticFeedback('light');
                    setShowEstimator((v) => !v);
                  }}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer',
                    showEstimator
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white'
                      : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  )}
                >
                  <Calculator size={14} />
                  <span>{showEstimator ? 'إخفاء الحاسبة' : 'حاسبة تقديرية سريعة'}</span>
                </button>
              </div>

              <h2 className="text-lg md:text-2xl font-black text-slate-900 dark:text-white leading-snug">
                {gradeMeta.headline}
              </h2>
              <p className="text-xs md:text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
                {report.summary}
              </p>
            </div>

            {/* 4 KPI Tiles */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {kpis.map((kpi) => {
                const Icon = kpi.icon;
                return (
                  <div
                    key={kpi.label}
                    className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate">
                        {kpi.label}
                      </span>
                      <span
                        className={cn(
                          'w-6 h-6 rounded-lg flex items-center justify-center shrink-0',
                          kpi.colorClass
                        )}
                      >
                        <Icon size={13} />
                      </span>
                    </div>
                    <p
                      className={cn(
                        'text-sm md:text-base font-black font-mono tabular-nums truncate',
                        kpi.valClass
                      )}
                      dir="ltr"
                    >
                      {kpi.value}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 truncate">
                      {kpi.sub}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Data Completeness Interactive Strip */}
            {dataCompleteness.completedCount < dataCompleteness.totalCount && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 ml-1">
                  أكمل لرفع الدقة:
                </span>
                {dataCompleteness.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={item.done}
                    onClick={() => {
                      hapticFeedback('light');
                      if (item.actionType === 'open_add_expense') {
                        onOpenAddExpense();
                      } else if (item.route) {
                        navigate(item.route);
                      }
                    }}
                    className={cn(
                      'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all',
                      item.done
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/50 cursor-default'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-dashed border-slate-300 dark:border-slate-600 hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer'
                    )}
                  >
                    {item.done ? (
                      <CheckCircle2 size={12} className="text-emerald-500 shrink-0" />
                    ) : (
                      <CirclePlus size={12} className="text-slate-400 shrink-0" />
                    )}
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Non-blocking friendly banner when income or activity is missing */}
        {report.isPreliminary && (
          <div className="mt-5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-right">
              <Info size={16} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <p className="text-xs font-semibold text-amber-900 dark:text-amber-200 leading-relaxed">
                {!report.hasActivity
                  ? 'لم تُسجّل عمليات دخل أو مصاريف في هذه الدورة بعد. سجّل بياناتك لتفعيل التقييم الكامل أو جرّب الحاسبة التقديرية السريعة.'
                  : metrics.totalIncome === 0
                  ? 'أضف مصدر دخلك لهذه الدورة لحساب معدل الادخار وتوازن 50/30/20 بدقة كاملة.'
                  : 'سجّل مصاريفك اليومية لتفعيل تحليل التوازن ونصائح التوفير حسب الفئات.'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              {metrics.totalIncome === 0 && (
                <button
                  type="button"
                  onClick={() => navigate('/income')}
                  className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black transition-colors cursor-pointer"
                >
                  تسجيل الدخل
                </button>
              )}
              {metrics.totalConsumption === 0 && (
                <button
                  type="button"
                  onClick={onOpenAddExpense}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 text-slate-800 dark:text-white border border-amber-300 dark:border-amber-700 text-xs font-black hover:bg-amber-100/60 transition-colors cursor-pointer"
                >
                  <Plus size={13} />
                  <span>إضافة مصروف</span>
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Expandable Quick Estimate Calculator (never mutates real records) */}
      <AnimatePresence>
        {showEstimator && (
          <motion.section
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-800/60 shadow-sm p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm md:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <Calculator size={17} className="text-emerald-600 dark:text-emerald-400" />
                    <span>معاينة تقديرية سريعة لمؤشر صحتك المالية</span>
                  </h3>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                    أرقام تجريبية للمعاينة فقط — لا تعدّل سجلاتك أو حساباتك الفعلية
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="إغلاق الحاسبة التقديرية"
                  onClick={() => setShowEstimator(false)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    الدخل الشهري ({currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={estIncome}
                    onChange={(e) => setEstIncome(e.target.value)}
                    className="input-field font-mono text-sm"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    المصاريف الشهرية ({currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={estExpense}
                    onChange={(e) => setEstExpense(e.target.value)}
                    className="input-field font-mono text-sm"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    السيولة والمدخرات ({currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={estLiquid}
                    onChange={(e) => setEstLiquid(e.target.value)}
                    className="input-field font-mono text-sm"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    إجمالي الديون ({currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={estDebt}
                    onChange={(e) => setEstDebt(e.target.value)}
                    className="input-field font-mono text-sm"
                    dir="ltr"
                  />
                </div>
              </div>

              {quickResult && (
                <div
                  className={cn(
                    'rounded-2xl border p-4 flex flex-col md:flex-row md:items-center justify-between gap-4',
                    quickResult.gradeMeta.softBgClass
                  )}
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-16 h-16 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 flex flex-col items-center justify-center shrink-0">
                      <span
                        className={cn(
                          'text-2xl font-black font-mono leading-none',
                          quickResult.gradeMeta.textClass
                        )}
                      >
                        {quickResult.score}
                      </span>
                      <span className="text-[9px] font-bold text-slate-400 font-mono mt-0.5">
                        /100
                      </span>
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-black text-slate-900 dark:text-white">
                          النتيجة التقديرية: {quickResult.grade}
                        </span>
                        <span className="text-[11px] font-bold font-mono text-slate-600 dark:text-slate-300">
                          ادخار {quickResult.savingsRate}% • طوارئ {quickResult.emergencyMonths} شهر
                        </span>
                      </div>
                      <ul className="space-y-0.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        {quickResult.notes.map((n, i) => (
                          <li key={i}>• {n}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="text-right md:text-left shrink-0">
                    <span className="block text-[10px] font-bold text-slate-500">الفائض الشهري التقديري</span>
                    <span
                      className={cn(
                        'text-base font-black font-mono',
                        quickResult.netSavings >= 0
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-rose-600 dark:text-rose-400'
                      )}
                      dir="ltr"
                    >
                      {formatCurrency(quickResult.netSavings, currency)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
};

export default HealthScoreHero;
