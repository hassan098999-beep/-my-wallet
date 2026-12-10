import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import { 
  Calculator, 
  Target, 
  Calendar, 
  Sparkles, 
  CheckCircle2, 
  ArrowRight, 
  TrendingUp, 
  AlertCircle 
} from 'lucide-react';
import { useAppContext } from '../../store/AppContext';
import { formatCurrency, hapticFeedback, cn } from '../../utils';
import { differenceInMonths, differenceInDays, parseISO, format, addMonths } from 'date-fns';
import { ar } from 'date-fns/locale';
import toast from 'react-hot-toast';

interface SmartSavingsCalculatorProps {
  onGoalUpdated?: () => void;
}

export const SmartSavingsCalculator: React.FC<SmartSavingsCalculatorProps> = ({ onGoalUpdated }) => {
  const { goals, updateGoal, currency, income, expenses, firstDayOfMonth } = useAppContext();

  // Selected goal ID or 'custom'
  const [selectedGoalId, setSelectedGoalId] = useState<string>(goals[0]?.id || 'custom');

  // Custom state if custom goal or editing
  const [customName, setCustomName] = useState('شراء سيارة عائلية');
  const [customTarget, setCustomTarget] = useState(5000);
  const [customCurrent, setCustomCurrent] = useState(500);
  const [customDeadline, setCustomDeadline] = useState(format(addMonths(new Date(), 12), 'yyyy-MM-dd'));

  // If a goal is selected, use its details, otherwise use custom
  const currentGoal = useMemo(() => {
    if (selectedGoalId === 'custom') return null;
    return goals.find(g => g.id === selectedGoalId) || null;
  }, [selectedGoalId, goals]);

  const targetAmount = currentGoal ? currentGoal.targetAmount : customTarget;
  const currentAmount = currentGoal ? currentGoal.currentAmount : customCurrent;
  const deadlineStr = currentGoal ? currentGoal.deadline : customDeadline;
  const goalName = currentGoal ? currentGoal.name : customName;

  // Calculate months & days remaining
  const remainingAmount = Math.max(0, targetAmount - currentAmount);
  
  const calculation = useMemo(() => {
    try {
      const targetDate = parseISO(deadlineStr);
      const now = new Date();
      
      const months = Math.max(1, differenceInMonths(targetDate, now));
      const days = Math.max(1, differenceInDays(targetDate, now));
      
      const monthlyNeeded = Number((remainingAmount / months).toFixed(3));
      const dailyNeeded = Number((remainingAmount / days).toFixed(3));
      
      return {
        months,
        days,
        monthlyNeeded,
        dailyNeeded,
        isPast: targetDate < now
      };
    } catch {
      return {
        months: 12,
        days: 365,
        monthlyNeeded: remainingAmount / 12,
        dailyNeeded: remainingAmount / 365,
        isPast: false
      };
    }
  }, [deadlineStr, remainingAmount]);

  // Calculate monthly surplus for feasibility check
  const monthlySurplus = useMemo(() => {
    const totalExp = expenses.filter(e => !e.isTransfer).reduce((s, e) => s + e.amount, 0);
    const totalInc = income.filter(i => !i.isTransfer).reduce((s, i) => s + i.amount, 0);
    return Math.max(0, totalInc - totalExp);
  }, [expenses, income]);

  const isFeasible = monthlySurplus === 0 || calculation.monthlyNeeded <= monthlySurplus;

  const handleApplyToGoal = async () => {
    if (!currentGoal) {
      toast.error('الرجاء اختيار هدف مالي موجود لتطبيق الخطة عليه');
      return;
    }

    try {
      await updateGoal(currentGoal.id, {
        monthlySavingsTarget: calculation.monthlyNeeded
      });
      toast.success(`✨ تم تحديث السقف الشهري المقترح للهدف (${goalName}) إلى ${formatCurrency(calculation.monthlyNeeded, currency)} شهرياً`);
      if (onGoalUpdated) onGoalUpdated();
    } catch {
      toast.error('حدث خطأ أثناء حفظ الخطة');
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 md:p-6 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-6 font-tajawal" dir="rtl">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 shadow-inner">
            <Calculator size={24} />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
              حاسبة الادخار الذكية بالأهداف 🎯
            </h3>
            <p className="text-xs text-slate-400 font-semibold mt-0.5">
              احسب المبلغ الشهري الدقيق المطلوب لاجتياز هدفك المالي في موعده المحدد
            </p>
          </div>
        </div>
      </div>

      {/* Goal Selector or Custom Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
            اختر الهدف المالي أو خصص هدفاً جديداً
          </label>
          <select
            value={selectedGoalId}
            onChange={(e) => {
              hapticFeedback('light');
              setSelectedGoalId(e.target.value);
            }}
            className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-black text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
          >
            <option value="custom">✨ هدف مالي مخصص (تحديد يدوي)</option>
            {goals.map(g => (
              <option key={g.id} value={g.id}>
                {g.name} ({formatCurrency(g.targetAmount, currency)})
              </option>
            ))}
          </select>
        </div>

        {selectedGoalId === 'custom' && (
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              اسم الهدف المخصص
            </label>
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="مثال: عمرة عائلية، سيارة، طوارئ..."
              className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        )}
      </div>

      {/* If Custom, show Target, Current, and Deadline Inputs */}
      {selectedGoalId === 'custom' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200/60 dark:border-slate-700/60">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">المبلغ المستهدف ({currency})</label>
            <input
              type="number"
              step="any"
              value={customTarget}
              onChange={(e) => setCustomTarget(Number(e.target.value))}
              className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-black text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">المبلغ المدخر حالياً ({currency})</label>
            <input
              type="number"
              step="any"
              value={customCurrent}
              onChange={(e) => setCustomCurrent(Number(e.target.value))}
              className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-black text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">تاريخ الموعد النهائي</label>
            <input
              type="date"
              value={customDeadline}
              onChange={(e) => setCustomDeadline(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-black text-slate-900 dark:text-white"
            />
          </div>
        </div>
      )}

      {/* Calculation Results Card */}
      <div className="p-6 bg-gradient-to-br from-indigo-950 via-indigo-900 to-slate-900 text-white rounded-3xl shadow-xl relative overflow-hidden space-y-6">
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-white/10 pb-4">
          <div>
            <span className="text-xs text-indigo-300 font-bold block">تحليل الهدف: <strong className="text-white font-black">{goalName}</strong></span>
            <span className="text-[11px] text-slate-300">
              المتبقي: <strong className="text-emerald-400 font-mono">{formatCurrency(remainingAmount, currency)}</strong> من إجمالي {formatCurrency(targetAmount, currency)}
            </span>
          </div>

          <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-xl border border-white/15">
            <Calendar size={14} className="text-indigo-300" />
            <span className="text-xs font-black font-mono">
              المدة المتبقية: {calculation.months} شهر ({calculation.days} يوم)
            </span>
          </div>
        </div>

        <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-5">
          {/* Monthly Required */}
          <div className="p-4 bg-white/5 border border-white/10 rounded-2xl flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
              <TrendingUp size={22} />
            </div>
            <div>
              <span className="text-[10px] text-slate-400 font-bold block">المبلغ الشهري اللازم اقتطاعه</span>
              <span className="text-xl sm:text-2xl font-black font-mono text-emerald-400">
                {formatCurrency(calculation.monthlyNeeded, currency)}
              </span>
            </div>
          </div>

          {/* Daily Required */}
          <div className="p-4 bg-white/5 border border-white/10 rounded-2xl flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center shrink-0">
              <Sparkles size={22} />
            </div>
            <div>
              <span className="text-[10px] text-slate-400 font-bold block">ما يعادل يومياً تقريباً</span>
              <span className="text-xl sm:text-2xl font-black font-mono text-indigo-200">
                {formatCurrency(calculation.dailyNeeded, currency)}
              </span>
            </div>
          </div>
        </div>

        {/* Feasibility Alert */}
        <div className="relative z-10 pt-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-xs">
            {calculation.isPast ? (
              <span className="flex items-center gap-1.5 text-rose-400 font-bold">
                <AlertCircle size={16} /> تاريخ الموعد المستهدف قد مضى، يرجى تحديث تاريخ الهدف.
              </span>
            ) : isFeasible ? (
              <span className="flex items-center gap-1.5 text-emerald-400 font-bold">
                <CheckCircle2 size={16} /> هذه الخطة متوافقة تماماً مع فائضك الشهري المتاح. ممتاز!
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-amber-300 font-bold">
                <AlertCircle size={16} /> المبلغ الشهري أعلى من فائضك الحالي، ننصح بتمديد الموعد أو استخدام محاكي الترشيد.
              </span>
            )}
          </div>

          {currentGoal && (
            <button
              onClick={handleApplyToGoal}
              className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white font-black text-xs rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer shrink-0"
            >
              <span>اعتماد الخطة للهدف</span>
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default SmartSavingsCalculator;
