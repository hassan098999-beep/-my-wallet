import React from 'react';
import { Link } from 'react-router-dom';
import {
  PieChart,
  Target,
  Activity,
  ChevronLeft,
  Plus,
  TrendingUp,
  BarChart3,
  Download,
  PiggyBank,
  AlertTriangle,
} from 'lucide-react';
import { BudgetPeriod, Goal } from '../../types';
import { SmartHealthReport } from '../../utils/smartFinancialHealth';
import { cn, formatCurrency } from '../../utils';

interface DashboardIndicatorsStripProps {
  globalBudgetNum: number;
  overallPeriod: BudgetPeriod;
  totalSpent: number;
  remainingBudget: number;
  overallPercentage: number;
  activeBudgetAlertsCount: number;
  exceededBudgetAlertsCount: number;
  healthReport: SmartHealthReport;
  goals: Goal[];
  totalGoals: number;
  physicalGoal?: Goal;
  currency: string;
  hideBalances: boolean;
  onAddExpense: () => void;
  onOpenVaults: () => void;
  onOpenExport: () => void;
}

const MASK = '••••';

export const DashboardIndicatorsStrip: React.FC<DashboardIndicatorsStripProps> = ({
  globalBudgetNum,
  overallPeriod,
  totalSpent,
  remainingBudget,
  overallPercentage,
  activeBudgetAlertsCount,
  exceededBudgetAlertsCount,
  healthReport,
  goals,
  totalGoals,
  physicalGoal,
  currency,
  hideBalances,
  onAddExpense,
  onOpenVaults,
  onOpenExport,
}) => {
  const fmt = (value: number) => (hideBalances ? MASK : formatCurrency(value, currency));

  // Monthly / weekly budget metrics
  const budgetPctClamped = Math.min(100, Math.max(0, Math.round(overallPercentage)));
  const budgetPctRounded = Math.round(overallPercentage);
  const budgetOverrun = Math.max(0, totalSpent - globalBudgetNum);
  const isBudgetOver = globalBudgetNum > 0 && totalSpent > globalBudgetNum;
  const isBudgetWarn = globalBudgetNum > 0 && !isBudgetOver && overallPercentage >= 80;
  const budgetTitle = overallPeriod === 'weekly' ? 'الميزانية الأسبوعية' : 'الميزانية الشهرية';

  // Smart Financial Health mini ring geometry
  const ringSize = 54;
  const strokeWidth = 5;
  const radius = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (Math.min(100, Math.max(0, healthReport.score)) / 100) * circumference;
  const topTip = healthReport.instantTips[0];

  // Goals summary
  const validGoals = goals.filter((g) => (Number(g.targetAmount) || 0) > 0);
  const totalGoalTarget = validGoals.reduce((sum, g) => sum + (Number(g.targetAmount) || 0), 0);
  const goalsPct =
    totalGoalTarget > 0 ? Math.min(100, Math.round((totalGoals / totalGoalTarget) * 100)) : 0;
  const primaryGoal =
    validGoals.find((g) => !g.isPhysicalPiggyBank && (g.currentAmount || 0) < g.targetAmount) ||
    validGoals[0] ||
    physicalGoal;

  return (
    <section aria-label="المؤشرات الأساسية والاختصارات" className="space-y-4 font-tajawal" dir="rtl">
      {/* 3 Essential Indicator Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-5">
        {/* Card 1: Monthly Budget */}
        <Link
          to="/budget"
          className="group card-interactive rounded-3xl flex flex-col justify-between gap-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span
                className={cn(
                  'w-9 h-9 rounded-2xl flex items-center justify-center shrink-0',
                  isBudgetOver
                    ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                    : isBudgetWarn
                    ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                    : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                )}
              >
                <PieChart size={18} />
              </span>
              <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                {budgetTitle}
              </span>
            </div>

            {globalBudgetNum > 0 ? (
              <span
                className={cn(
                  'text-xs font-black font-mono tabular-nums px-2 py-0.5 rounded-lg',
                  isBudgetOver
                    ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                    : isBudgetWarn
                    ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                )}
                dir="ltr"
              >
                {budgetPctRounded}%
              </span>
            ) : (
              <ChevronLeft size={16} className="text-slate-400 group-hover:text-emerald-600 transition-colors" />
            )}
          </div>

          {globalBudgetNum > 0 ? (
            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <span className="block text-[10px] font-bold text-slate-400 dark:text-slate-500">
                    {isBudgetOver ? 'تجاوز بمقدار' : 'المتبقي'}
                  </span>
                  <span
                    className={cn(
                      'block text-lg font-black font-mono tabular-nums',
                      isBudgetOver
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-900 dark:text-white'
                    )}
                    dir="ltr"
                  >
                    {fmt(isBudgetOver ? budgetOverrun : remainingBudget)}
                  </span>
                </div>
                <div className="text-left">
                  <span className="block text-[10px] font-bold text-slate-400 dark:text-slate-500">
                    من أصل
                  </span>
                  <span
                    className="block text-xs font-extrabold font-mono tabular-nums text-slate-600 dark:text-slate-300"
                    dir="ltr"
                  >
                    {fmt(globalBudgetNum)}
                  </span>
                </div>
              </div>

              <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className={cn(
                    'h-full rounded-full transition-all duration-500',
                    isBudgetOver
                      ? 'bg-rose-500'
                      : isBudgetWarn
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  )}
                  style={{ width: `${budgetPctClamped}%` }}
                />
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                <span>
                  المصروف:{' '}
                  <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300" dir="ltr">
                    {fmt(totalSpent)}
                  </span>
                </span>
                {activeBudgetAlertsCount > 0 && (
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 font-extrabold',
                      exceededBudgetAlertsCount > 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-amber-600 dark:text-amber-400'
                    )}
                  >
                    <AlertTriangle size={12} />
                    <span>{activeBudgetAlertsCount} تنبيه</span>
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
                لم تُضبط ميزانية الشهر بعد
              </p>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-relaxed">
                حدّد سقفاً شهرياً لتفعيل متابعة الصرف والتنبيهات التلقائية عند 80%.
              </p>
              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-600 dark:text-emerald-400 pt-0.5">
                <span>ضبط الميزانية الآن</span>
                <ChevronLeft size={14} />
              </span>
            </div>
          )}
        </Link>

        {/* Card 2: Smart Financial Health Index */}
        <Link
          to="/financial-health"
          className="group card-interactive rounded-3xl flex flex-col justify-between gap-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-2xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                <Activity size={18} />
              </span>
              <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                الصحة المالية الذكية
              </span>
            </div>
            <ChevronLeft size={16} className="text-slate-400 group-hover:text-emerald-600 transition-colors" />
          </div>

          <div className="flex items-center gap-3.5">
            <div className="relative shrink-0" style={{ width: ringSize, height: ringSize }}>
              <svg width={ringSize} height={ringSize} className="-rotate-90">
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={strokeWidth}
                  className="text-slate-100 dark:text-slate-800"
                />
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={radius}
                  fill="none"
                  stroke={healthReport.gradeMeta.accentHex}
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-700"
                />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-sm font-black font-mono tabular-nums text-slate-900 dark:text-white">
                {healthReport.score}
              </span>
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  className={cn(
                    'inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-extrabold border',
                    healthReport.gradeMeta.badgeClass
                  )}
                >
                  {healthReport.gradeMeta.grade}
                </span>
                {healthReport.isPreliminary && (
                  <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500">
                    تقييم أولي
                  </span>
                )}
              </div>
              <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                {topTip ? topTip.title : healthReport.gradeMeta.headline}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-500 dark:text-slate-400 pt-0.5">
            <span className="text-emerald-600 dark:text-emerald-400 font-extrabold inline-flex items-center gap-1">
              <span>عرض التقرير والنصائح</span>
              <ChevronLeft size={13} />
            </span>
            {topTip && topTip.estimatedMonthlySaving > 0 && (
              <span
                className="font-mono tabular-nums text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-md font-extrabold"
                dir="ltr"
              >
                +{fmt(topTip.estimatedMonthlySaving)}
              </span>
            )}
          </div>
        </Link>

        {/* Card 3: Savings Goals & Piggy Bank */}
        <div className="card rounded-3xl flex flex-col justify-between gap-3.5 hover:border-emerald-400/50 dark:hover:border-emerald-500/40 transition-colors">
          <div className="flex items-center justify-between gap-2">
            <Link to="/savings" className="flex items-center gap-2.5 group min-w-0">
              <span className="w-9 h-9 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Target size={18} />
              </span>
              <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors truncate">
                الأهداف والحصالة
              </span>
            </Link>

            {validGoals.length > 0 && (
              <span
                className="text-xs font-black font-mono tabular-nums px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                dir="ltr"
              >
                {goalsPct}%
              </span>
            )}
          </div>

          {validGoals.length > 0 || physicalGoal ? (
            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <span className="block text-[10px] font-bold text-slate-400 dark:text-slate-500">
                    إجمالي المدخر
                  </span>
                  <span
                    className="block text-lg font-black font-mono tabular-nums text-slate-900 dark:text-white"
                    dir="ltr"
                  >
                    {fmt(totalGoals)}
                  </span>
                </div>
                {totalGoalTarget > 0 && (
                  <div className="text-left">
                    <span className="block text-[10px] font-bold text-slate-400 dark:text-slate-500">
                      الهدف الكلي
                    </span>
                    <span
                      className="block text-xs font-extrabold font-mono tabular-nums text-slate-600 dark:text-slate-300"
                      dir="ltr"
                    >
                      {fmt(totalGoalTarget)}
                    </span>
                  </div>
                )}
              </div>

              <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-amber-500 transition-all duration-500"
                  style={{ width: `${goalsPct}%` }}
                />
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                <span className="text-slate-500 dark:text-slate-400 truncate">
                  {primaryGoal ? primaryGoal.name : `${validGoals.length} أهداف نشطة`}
                </span>
                <button
                  type="button"
                  onClick={onOpenVaults}
                  className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 hover:underline font-extrabold shrink-0 cursor-pointer"
                >
                  <PiggyBank size={13} />
                  <span>فتح الحصالة</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
                لا توجد أهداف ادخار بعد
              </p>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-relaxed">
                أنشئ هدفاً مثل صندوق طوارئ أو فعّل الحصالة لتجميع الفكة بسهولة.
              </p>
              <div className="flex items-center gap-3 pt-0.5">
                <Link
                  to="/savings"
                  className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-600 dark:text-emerald-400 hover:underline"
                >
                  <span>إنشاء هدف</span>
                  <ChevronLeft size={13} />
                </Link>
                <button
                  type="button"
                  onClick={onOpenVaults}
                  className="inline-flex items-center gap-1 text-xs font-extrabold text-slate-600 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-400 cursor-pointer"
                >
                  <PiggyBank size={13} />
                  <span>الحصالة</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Slim Quick Actions Dock */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
        <button
          type="button"
          onClick={onAddExpense}
          className="flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs shadow-emerald-600/20 transition-all active:scale-[0.98] cursor-pointer"
        >
          <Plus size={15} strokeWidth={2.5} />
          <span>مصروف</span>
        </button>

        <Link
          to="/income"
          className="flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-400/60 text-slate-700 dark:text-slate-200 text-xs font-extrabold transition-colors"
        >
          <TrendingUp size={15} className="text-emerald-600 dark:text-emerald-400" />
          <span>دخل</span>
        </Link>

        <Link
          to="/budget"
          className="flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-400/60 text-slate-700 dark:text-slate-200 text-xs font-extrabold transition-colors"
        >
          <PieChart size={15} className="text-sky-600 dark:text-sky-400" />
          <span>الميزانية</span>
        </Link>

        <Link
          to="/savings"
          className="flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-400/60 text-slate-700 dark:text-slate-200 text-xs font-extrabold transition-colors"
        >
          <Target size={15} className="text-amber-600 dark:text-amber-400" />
          <span>الأهداف</span>
        </Link>

        <Link
          to="/analytics"
          className="flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-400/60 text-slate-700 dark:text-slate-200 text-xs font-extrabold transition-colors"
        >
          <BarChart3 size={15} className="text-indigo-600 dark:text-indigo-400" />
          <span>التحليلات</span>
        </Link>

        <button
          type="button"
          onClick={onOpenExport}
          className="flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-400/60 text-slate-700 dark:text-slate-200 text-xs font-extrabold transition-colors cursor-pointer"
        >
          <Download size={15} className="text-slate-600 dark:text-slate-300" />
          <span>تصدير تقرير</span>
        </button>
      </div>
    </section>
  );
};
