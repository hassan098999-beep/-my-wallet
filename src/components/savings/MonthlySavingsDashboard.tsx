import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import { 
  Target, 
  TrendingUp, 
  CheckCircle2, 
  Calendar, 
  Plus, 
  Sparkles, 
  ShieldCheck, 
  Coins, 
  ArrowUpRight,
  Filter
} from 'lucide-react';
import { Goal, Category, Expense, Income, Budget } from '../../types';
import { formatCurrency, hapticFeedback, cn, getBudgetMonth } from '../../utils';
import { SavingsTrendChart } from '../analytics/SavingsTrendChart';

interface MonthlySavingsDashboardProps {
  goals: Goal[];
  allGoals?: Goal[];
  categories: Category[];
  expenses?: Expense[];
  income?: Income[];
  budgets?: Budget[];
  firstDayOfMonth?: number;
  currency: string;
  onOpenAddGoal: () => void;
  onEditGoal: (goal: Goal) => void;
  onContribute: (goalId: string, amount: number) => void;
}

export const MonthlySavingsDashboard: React.FC<MonthlySavingsDashboardProps> = ({
  goals,
  allGoals,
  categories,
  expenses = [],
  income = [],
  budgets = [],
  firstDayOfMonth = 1,
  currency,
  onOpenAddGoal,
  onEditGoal,
  onContribute
}) => {
  const [filterType, setFilterType] = useState<'all' | 'essential' | 'family' | 'completed'>('all');
  const anchorMonth = useMemo(() => getBudgetMonth(new Date(), firstDayOfMonth), [firstDayOfMonth]);

  // Filter goals
  const filteredGoals = useMemo(() => {
    return (goals || []).filter(g => {
      if (g.isPhysicalPiggyBank) return false; // exclude physical piggy bank if desired, or keep
      const target = g.targetAmount || 1;
      const current = g.currentAmount || 0;
      const isCompleted = current >= target;

      if (filterType === 'completed') return isCompleted;
      if (filterType === 'essential') return g.isEmergencyFund || g.goalPriority === 'essential';
      if (filterType === 'family') return g.goalPriority === 'family';
      return true;
    });
  }, [goals, filterType]);

  // Overall metrics
  const standardGoals = useMemo(() => (goals || []).filter(g => !g.isPhysicalPiggyBank), [goals]);
  
  const totalTarget = useMemo(() => standardGoals.reduce((sum, g) => sum + (g.targetAmount || 0), 0), [standardGoals]);
  const totalSaved = useMemo(() => standardGoals.reduce((sum, g) => sum + (g.currentAmount || 0), 0), [standardGoals]);
  const overallPercentage = totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0;

  const completedCount = standardGoals.filter(g => (g.currentAmount || 0) >= (g.targetAmount || 1)).length;
  const totalMonthlyQuota = standardGoals.reduce((sum, g) => sum + (g.monthlySavingsTarget || 0), 0);

  return (
    <div className="space-y-6 text-right font-tajawal" dir="rtl">
      {/* 1. Executive Analytics Summary Card */}
      <div className="bg-gradient-to-br from-indigo-950 via-indigo-900 to-slate-900 text-white p-6 md:p-8 rounded-3xl shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-white/10 rounded-xl text-emerald-400">
                <Target size={22} />
              </div>
              <h3 className="text-lg md:text-xl font-black">لوحة تتبع أهداف الادخار الشهرية المتقدمة</h3>
            </div>
            <p className="text-xs md:text-sm text-slate-300 font-medium max-w-xl leading-relaxed">
              مراقبة دقيقة لنسب إنجاز الأهداف، الأقساط الشهرية المقترحة، والوصول المنظم للمستهدفات المالية لعائلتك.
            </p>
          </div>

          <button
            onClick={() => {
              hapticFeedback('light');
              onOpenAddGoal();
            }}
            className="px-5 py-3 bg-emerald-500 hover:bg-emerald-600 text-white font-black text-xs md:text-sm rounded-2xl shadow-lg shadow-emerald-500/20 transition-all flex items-center gap-2 cursor-pointer shrink-0"
          >
            <Plus size={18} />
            <span>إضافة هدف ادخاري جديد 🎯</span>
          </button>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-8 pt-6 border-t border-white/10">
          <div className="bg-white/5 border border-white/10 p-4 rounded-2xl">
            <span className="text-[10px] text-slate-400 font-bold block">إجمالي المستهدف</span>
            <span className="text-base sm:text-lg font-black font-mono text-white mt-1 block">
              {formatCurrency(totalTarget, currency)}
            </span>
          </div>

          <div className="bg-white/5 border border-white/10 p-4 rounded-2xl">
            <span className="text-[10px] text-slate-400 font-bold block">المبلغ المدخر فعلياً</span>
            <span className="text-base sm:text-lg font-black font-mono text-emerald-400 mt-1 block">
              {formatCurrency(totalSaved, currency)}
            </span>
          </div>

          <div className="bg-white/5 border border-white/10 p-4 rounded-2xl">
            <span className="text-[10px] text-slate-400 font-bold block">الأقساط الشهرية المجدولة</span>
            <span className="text-base sm:text-lg font-black font-mono text-indigo-300 mt-1 block">
              {formatCurrency(totalMonthlyQuota, currency)}/ش
            </span>
          </div>

          <div className="bg-white/5 border border-white/10 p-4 rounded-2xl">
            <span className="text-[10px] text-slate-400 font-bold block">نسبة الإنجاز الكلية</span>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-base sm:text-lg font-black font-mono text-white">{overallPercentage}%</span>
              <span className="text-[10px] text-emerald-300 font-bold">({completedCount}/{standardGoals.length} مُكتمل)</span>
            </div>
          </div>
        </div>

        {/* Overall Progress Meter Bar */}
        <div className="mt-6 space-y-1.5">
          <div className="flex justify-between text-xs font-bold text-slate-300">
            <span>مؤشر التقدم العام</span>
            <span className="font-mono">{overallPercentage}%</span>
          </div>
          <div className="h-2.5 w-full bg-white/10 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${overallPercentage}%` }}
              transition={{ duration: 1 }}
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full"
            />
          </div>
        </div>
      </div>

      {/* 1.5 Interactive Recharts Savings & Goals Analytics */}
      <SavingsTrendChart
        expenses={expenses}
        income={income}
        categories={categories}
        budgets={budgets}
        goals={allGoals && allGoals.length > 0 ? allGoals : goals}
        currency={currency}
        anchorMonth={anchorMonth}
        firstDayOfMonth={firstDayOfMonth}
        initialWindow="6m"
        initialMode="cumulative"
        showGoals
        onAddGoal={onOpenAddGoal}
        title="رسوم بيانية تفاعلية للمدخرات والأهداف"
        subtitle="تتبّع نمو مدخراتك الشهري، معدل الادخار، ومقارنة الدخل والمصاريف وتقدم كل هدف"
      />

      {/* 2. Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-2 px-2">
          <Filter size={16} className="text-indigo-500" />
          <span className="text-xs font-black text-slate-800 dark:text-slate-200">تصفية الأهداف:</span>
        </div>

        <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl gap-1 overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: `الكل (${standardGoals.length})` },
            { id: 'essential', label: 'الأساسية والطارئة 🚨' },
            { id: 'family', label: 'العائلية 👨‍👩‍👧' },
            { id: 'completed', label: `المكتملة (${completedCount}) ✅` }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => {
                hapticFeedback('light');
                setFilterType(tab.id as any);
              }}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0",
                filterType === tab.id
                  ? "bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-xs font-black"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3. Detailed Goals List with Precision Percentage Meters */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredGoals.map((goal) => {
          const target = goal.targetAmount || 1;
          const current = goal.currentAmount || 0;
          const pct = Math.min(100, Math.round((current / target) * 100));
          const isCompleted = current >= target;
          const remaining = Math.max(0, target - current);

          return (
            <div
              key={goal.id}
              className={cn(
                "bg-white dark:bg-slate-900 p-5 rounded-3xl border shadow-xs flex flex-col justify-between space-y-4 transition-all",
                isCompleted 
                  ? "border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/5" 
                  : "border-slate-200/80 dark:border-slate-800 hover:border-indigo-500/50"
              )}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm",
                      isCompleted ? "bg-emerald-500" :
                      goal.isEmergencyFund ? "bg-rose-500" : "bg-indigo-600"
                    )}>
                      {isCompleted ? <CheckCircle2 size={22} /> : <Target size={22} />}
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-slate-900 dark:text-white">{goal.name}</h4>
                      <span className="text-[11px] font-bold text-slate-400">
                        {goal.goalPriority === 'essential' ? 'أولوية قصوى / طوارئ' : goal.goalPriority === 'family' ? 'هدف عائلي' : 'هدف شخصي'}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      hapticFeedback('light');
                      onEditGoal(goal);
                    }}
                    className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold transition-all cursor-pointer"
                  >
                    تعديل
                  </button>
                </div>

                {/* Progress bar and exact metrics */}
                <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-700/50 space-y-3">
                  <div className="flex justify-between items-baseline">
                    <span className="text-xs font-black text-slate-900 dark:text-white font-mono">
                      {formatCurrency(current, currency)} <strong className="text-slate-400 font-normal">/ {formatCurrency(target, currency)}</strong>
                    </span>
                    <span className={cn("text-xs font-black font-mono px-2 py-0.5 rounded-lg", isCompleted ? "bg-emerald-100 text-emerald-700" : "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300")}>
                      {pct}%
                    </span>
                  </div>

                  <div className="h-2.5 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.8 }}
                      className={cn(
                        "h-full rounded-full",
                        isCompleted ? "bg-emerald-500" : "bg-indigo-600"
                      )}
                    />
                  </div>

                  <div className="flex justify-between items-center text-[11px] font-bold text-slate-500">
                    <span>المتبقي للإنجاز: <strong className="text-slate-800 dark:text-slate-200 font-mono">{formatCurrency(remaining, currency)}</strong></span>
                    {goal.monthlySavingsTarget && goal.monthlySavingsTarget > 0 && (
                      <span className="text-indigo-600 dark:text-indigo-400 font-mono">
                        القسط المقترح: {formatCurrency(goal.monthlySavingsTarget, currency)}/ش
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Footer deposit quick actions */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                <button
                  onClick={() => {
                    hapticFeedback('success');
                    onContribute(goal.id, goal.monthlySavingsTarget || 50);
                  }}
                  className="flex-1 py-2.5 px-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all shadow-sm cursor-pointer"
                >
                  <Coins size={14} />
                  <span>إيداع القسط الشهري (+{formatCurrency(goal.monthlySavingsTarget || 50, currency)})</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {filteredGoals.length === 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center">
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-500 flex items-center justify-center mx-auto mb-2.5">
            <Target size={20} />
          </div>
          <p className="text-sm font-black text-slate-800 dark:text-slate-100">
            {standardGoals.length === 0 ? 'لا توجد أهداف ادخارية بعد' : 'لا توجد أهداف ضمن هذا التصنيف'}
          </p>
          <p className="text-xs text-slate-400 font-medium mt-1">
            {standardGoals.length === 0
              ? 'ابدأ بإضافة هدفك الأول لمتابعة نسبة إنجازه وتطور مدخراتك شهرياً.'
              : 'جرّب اختيار تصفية أخرى لعرض بقية أهدافك.'}
          </p>
        </div>
      )}
    </div>
  );
};

export default MonthlySavingsDashboard;
