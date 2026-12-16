import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  PiggyBank,
  ChartPie,
  ShieldCheck,
  Scale,
  HandCoins,
  Target,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  Activity,
  Radar as RadarIcon,
} from 'lucide-react';
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Tooltip,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import { cn, formatCurrency } from '../../utils';
import {
  DimensionStatus,
  SmartHealthDimension,
  SmartHealthReport,
} from '../../utils/smartFinancialHealth';

interface HealthDimensionsGridProps {
  report: SmartHealthReport;
  currency: string;
}

const DIMENSION_ICONS: Record<SmartHealthDimension['id'], React.ComponentType<{ size?: number }>> = {
  savings_rate: PiggyBank,
  budget_discipline: ChartPie,
  emergency_fund: ShieldCheck,
  needs_wants: Scale,
  debt_burden: HandCoins,
  goals_progress: Target,
};

const STATUS_STYLES: Record<
  DimensionStatus,
  { badge: string; bar: string; iconBg: string }
> = {
  excellent: {
    badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
    bar: 'bg-emerald-500',
    iconBg: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400',
  },
  good: {
    badge: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25',
    bar: 'bg-sky-500',
    iconBg: 'bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400',
  },
  fair: {
    badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25',
    bar: 'bg-amber-500',
    iconBg: 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400',
  },
  warning: {
    badge: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/25',
    bar: 'bg-orange-500',
    iconBg: 'bg-orange-50 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400',
  },
  critical: {
    badge: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/25',
    bar: 'bg-rose-500',
    iconBg: 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400',
  },
  no_data: {
    badge: 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700',
    bar: 'bg-slate-300 dark:bg-slate-700',
    iconBg: 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400',
  },
};

export const HealthDimensionsGrid: React.FC<HealthDimensionsGridProps> = ({
  report,
  currency,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const hasAnyTrendActivity = report.historicalTrend.some((p) => p.hasActivity);

  return (
    <div className="space-y-6">
      {/* 1. Six Weighted Dimensions */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h3 className="text-base md:text-lg font-black text-slate-900 dark:text-white">
              تفاصيل التقييم الشامل (6 محاور • 100 نقطة)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              اضغط على أي محور لعرض التشخيص التفصيلي وكيفية احتساب النقاط
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {report.dimensions.map((dim) => {
            const Icon = DIMENSION_ICONS[dim.id];
            const style = STATUS_STYLES[dim.status];
            const isExpanded = expandedId === dim.id;

            return (
              <button
                key={dim.id}
                type="button"
                onClick={() => setExpandedId(isExpanded ? null : dim.id)}
                className={cn(
                  'w-full text-right rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 p-4 md:p-5 transition-all cursor-pointer hover:border-emerald-400/60 dark:hover:border-emerald-500/40 hover:shadow-md shadow-xs space-y-3',
                  isExpanded && 'ring-2 ring-emerald-500/20 border-emerald-400/70'
                )}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={cn(
                        'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
                        style.iconBg
                      )}
                    >
                      <Icon size={19} />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs md:text-sm font-black text-slate-900 dark:text-white truncate">
                        {dim.title}
                      </h4>
                      <span
                        className={cn(
                          'inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-md border',
                          style.badge
                        )}
                      >
                        {dim.statusLabel}
                      </span>
                    </div>
                  </div>

                  <div className="text-left shrink-0" dir="ltr">
                    <span className="text-base font-black font-mono text-slate-900 dark:text-white">
                      {dim.hasData ? dim.score : '—'}
                    </span>
                    <span className="text-xs font-bold font-mono text-slate-400">
                      /{dim.maxScore}
                    </span>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${dim.hasData ? dim.percent : 0}%` }}
                      transition={{ duration: 0.65, ease: 'easeOut' }}
                      className={cn('h-full rounded-full', style.bar)}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="text-slate-700 dark:text-slate-200 truncate">
                      الحالي: <span className="font-mono" dir="ltr">{dim.currentValue}</span>
                    </span>
                    <span className="text-slate-400 dark:text-slate-500 shrink-0 mr-2">
                      المعيار: {dim.targetValue}
                    </span>
                  </div>
                </div>

                <div className="flex items-start justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/70">
                  <p className="text-xs text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
                    {dim.summary}
                  </p>
                  <ChevronDown
                    size={15}
                    className={cn(
                      'text-slate-400 shrink-0 mt-0.5 transition-transform duration-200',
                      isExpanded && 'rotate-180 text-emerald-500'
                    )}
                  />
                </div>

                {isExpanded && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 rounded-xl p-2.5 leading-relaxed font-medium">
                    {dim.detail}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Radar + 6-Month Historical Trend Charts */}
      <section id="health-charts" className="grid grid-cols-1 lg:grid-cols-12 gap-4 scroll-mt-20">
        {/* 6-Axis Radar */}
        <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div>
              <h3 className="text-sm md:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <RadarIcon size={17} className="text-emerald-600 dark:text-emerald-400" />
                <span>خريطة التوازن المالي</span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                أداء كل محور كنسبة مئوية من 100%
              </p>
            </div>
          </div>

          <div className="w-full h-[260px]" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="70%" data={report.radarData}>
                <PolarGrid stroke="#cbd5e1" strokeOpacity={0.45} />
                <PolarAngleAxis
                  dataKey="subject"
                  tick={{ fill: '#64748b', fontSize: 12, fontWeight: 700, fontFamily: 'Tajawal, sans-serif' }}
                />
                <PolarRadiusAxis
                  angle={30}
                  domain={[0, 100]}
                  tick={false}
                  axisLine={false}
                />
                <Radar
                  name="الأداء"
                  dataKey="score"
                  stroke={report.gradeMeta.accentHex}
                  strokeWidth={2.5}
                  fill={report.gradeMeta.accentHex}
                  fillOpacity={0.22}
                />
                <Tooltip
                  formatter={(value: any) => [`${value}%`, 'النسبة المحققة']}
                  contentStyle={{
                    borderRadius: '14px',
                    border: '1px solid #e2e8f0',
                    fontFamily: 'Tajawal, sans-serif',
                    fontSize: '12px',
                    fontWeight: 700,
                    direction: 'rtl',
                    textAlign: 'right',
                  }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 6-Month Score Trend */}
        <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-xs flex flex-col relative">
          <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
            <div>
              <h3 className="text-sm md:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Activity size={17} className="text-indigo-600 dark:text-indigo-400" />
                <span>تطور مؤشر الصحة (آخر 6 أشهر)</span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                مقارنة أدائك الشهري مقابل مستوى الأمان الموصى به (70 نقطة)
              </p>
            </div>
            <span className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/50">
              الهدف: 70+ نقطة
            </span>
          </div>

          <div className="w-full h-[260px] relative" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={report.historicalTrend}
                margin={{ top: 12, right: 12, left: -18, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="healthTrendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" strokeOpacity={0.35} vertical={false} />
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fill: '#64748b', fontSize: 11, fontWeight: 700, fontFamily: 'Tajawal, sans-serif' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 70, 100]}
                  tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'monospace' }}
                  axisLine={false}
                  tickLine={false}
                />
                <ReferenceLine
                  y={70}
                  stroke="#10b981"
                  strokeDasharray="4 4"
                  strokeOpacity={0.7}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const pt = payload[0].payload;
                    return (
                      <div
                        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg p-3 text-right font-tajawal space-y-1"
                        dir="rtl"
                      >
                        <p className="text-xs font-black text-slate-900 dark:text-white">
                          {pt.fullLabel}
                        </p>
                        {pt.hasActivity ? (
                          <>
                            <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                              الدرجة: <span className="font-mono">{pt.score}/100</span>
                            </p>
                            <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              الدخل: <span className="font-mono" dir="ltr">{formatCurrency(pt.income, currency)}</span>
                            </p>
                            <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              المصاريف: <span className="font-mono" dir="ltr">{formatCurrency(pt.expense, currency)}</span>
                            </p>
                          </>
                        ) : (
                          <p className="text-[11px] font-semibold text-slate-400">
                            لا توجد عمليات مسجلة في هذا الشهر
                          </p>
                        )}
                      </div>
                    );
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="score"
                  stroke="#059669"
                  strokeWidth={2.8}
                  fill="url(#healthTrendFill)"
                  activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff', fill: '#059669' }}
                />
              </AreaChart>
            </ResponsiveContainer>

            {!hasAnyTrendActivity && (
              <div
                className="absolute inset-0 flex items-center justify-center bg-white/75 dark:bg-slate-900/75 backdrop-blur-[1px] rounded-2xl p-4"
                dir="rtl"
              >
                <p className="text-xs font-bold text-slate-500 dark:text-slate-400 text-center max-w-xs leading-relaxed">
                  سيبدأ منحنى التطور التاريخي بالرسم تلقائياً فور تسجيل عمليات الدخل أو المصاريف لهذا الشهر والأشهر القادمة.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 3. Strengths & Vulnerabilities Dual Panel */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-3xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-800/50 p-5 space-y-3">
          <h3 className="text-sm md:text-base font-black text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
            <CheckCircle2 size={18} className="text-emerald-600 dark:text-emerald-400" />
            <span>نقاط القوة المالية</span>
          </h3>
          {report.strengths.length > 0 ? (
            <ul className="space-y-2.5">
              {report.strengths.map((s) => (
                <li
                  key={s.id}
                  className="rounded-2xl bg-white/90 dark:bg-slate-900/80 border border-emerald-100 dark:border-emerald-900/50 p-3 flex items-start justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <p className="text-xs font-black text-slate-900 dark:text-white">{s.title}</p>
                    <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 leading-relaxed">
                      {s.detail}
                    </p>
                  </div>
                  {s.metric && (
                    <span
                      className="text-[11px] font-black font-mono px-2 py-0.5 rounded-lg bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 shrink-0"
                      dir="ltr"
                    >
                      {s.metric}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs font-semibold text-emerald-800/70 dark:text-emerald-300/70">
              سجّل مزيداً من بياناتك لإبراز أقوى نقاط أدائك المالي.
            </p>
          )}
        </div>

        <div className="rounded-3xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-800/50 p-5 space-y-3">
          <h3 className="text-sm md:text-base font-black text-amber-900 dark:text-amber-200 flex items-center gap-2">
            <AlertTriangle size={18} className="text-amber-600 dark:text-amber-400" />
            <span>نقاط تحتاج إلى تحسين</span>
          </h3>
          {report.vulnerabilities.length > 0 ? (
            <ul className="space-y-2.5">
              {report.vulnerabilities.map((v) => (
                <li
                  key={v.id}
                  className="rounded-2xl bg-white/90 dark:bg-slate-900/80 border border-amber-100 dark:border-amber-900/50 p-3 flex items-start justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <p className="text-xs font-black text-slate-900 dark:text-white">{v.title}</p>
                    <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 leading-relaxed">
                      {v.detail}
                    </p>
                  </div>
                  {v.metric && (
                    <span
                      className="text-[11px] font-black font-mono px-2 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 shrink-0"
                      dir="ltr"
                    >
                      {v.metric}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs font-semibold text-amber-800/70 dark:text-amber-300/70">
              {report.hasActivity
                ? 'ممتاز! لا توجد نقاط ضعف حرجة حالياً — واصل متابعة ميزانيتك بانتظام.'
                : 'ستظهر هنا أي فئات أو التزامات تستدعي انتباهك فور تسجيل نشاطك الشهري.'}
            </p>
          )}
        </div>
      </section>
    </div>
  );
};

export default HealthDimensionsGrid;
