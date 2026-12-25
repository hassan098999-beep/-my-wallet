import React, { useState, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PiggyBank, Target, Calculator, TrendingUp, SlidersHorizontal, ArrowLeft, Coins } from 'lucide-react';
import { subMonths } from 'date-fns';

import { useAppContext } from '../store/AppContext';
import { formatCurrency, hapticFeedback, getBudgetRange, getBudgetMonth, safeParseISO, cn } from '../utils';
import { Goal } from '../types';

import PageHeader from '../components/ui/PageHeader';
import SavingsHeader from '../components/savings/SavingsHeader';
import GoalsGridView from '../components/savings/GoalsGridView';
import MonthlySavingsDashboard from '../components/savings/MonthlySavingsDashboard';
import CashPiggySection from '../components/savings/CashPiggySection';
import SmartSavingsCalculator from '../components/savings/SmartSavingsCalculator';
import RoundUpManager from './settings/RoundUpManager';
import AddGoalModal from '../components/savings/AddGoalModal';
import QuickAllocateModal from '../components/savings/QuickAllocateModal';
import EmergencyFundCard from '../components/savings/EmergencyFundCard';
import toast from 'react-hot-toast';

type SavingsTab = 'dashboard' | 'goals' | 'piggy' | 'calculator';
const VALID_SAVINGS_TABS: SavingsTab[] = ['dashboard', 'goals', 'piggy', 'calculator'];

export const SavingsPage = () => {
  const { 
    income, 
    expenses, 
    goals, 
    updateGoal, 
    deleteGoal,
    addExpense,
    categories, 
    currency, 
    firstDayOfMonth, 
    accounts,
    budgets = []
  } = useAppContext();

  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab: SavingsTab =
    rawTab && VALID_SAVINGS_TABS.includes(rawTab as SavingsTab)
      ? (rawTab as SavingsTab)
      : 'dashboard';

  const setActiveTab = (tab: SavingsTab) => {
    setSearchParams({ tab }, { replace: true });
  };

  // Sub-switch inside piggy tab: cash piggy vs round-up settings/sweep
  const [piggySubTab, setPiggySubTab] = useState<'cash' | 'roundup'>('cash');

  // Modals state
  const [isAddGoalOpen, setIsAddGoalOpen] = useState(false);
  const [isQuickAllocateOpen, setIsQuickAllocateOpen] = useState(false);
  const [goalToEdit, setGoalToEdit] = useState<Goal | null>(null);

  // Month date range based on app settings
  const currentMonth = useMemo(() => getBudgetMonth(new Date(), firstDayOfMonth), [firstDayOfMonth]);
  const { start: monthStart, end: monthEnd } = useMemo(() => getBudgetRange(currentMonth, firstDayOfMonth), [currentMonth, firstDayOfMonth]);

  // Goals separation
  const standardGoals = useMemo(() => (goals || []).filter(g => !g.isPhysicalPiggyBank), [goals]);
  const physicalGoal = useMemo(() => (goals || []).find(g => g.isPhysicalPiggyBank), [goals]);

  // Monthly totals
  const monthlyTotals = useMemo(() => {
    const totalExpense = expenses
      .filter(e => !e.isTransfer && safeParseISO(e.date) >= monthStart && safeParseISO(e.date) <= monthEnd)
      .reduce((sum, e) => sum + e.amount, 0);

    const totalIncome = income
      .filter(i => !i.isTransfer && safeParseISO(i.date) >= monthStart && safeParseISO(i.date) <= monthEnd)
      .reduce((sum, i) => sum + i.amount, 0);

    return { totalExpense, totalIncome };
  }, [expenses, income, monthStart, monthEnd]);

  // 3-month average monthly savings surplus (used for goal arrival forecasts when no custom target is set)
  const estimatedMonthlySavingsRate = useMemo(() => {
    const surpluses: number[] = [];
    const now = new Date();
    for (let i = 0; i < 3; i++) {
      const mKey = getBudgetMonth(subMonths(now, i), firstDayOfMonth || 1);
      const { start, end } = getBudgetRange(mKey, firstDayOfMonth || 1);
      const inc = income
        .filter(item => !item.isTransfer && safeParseISO(item.date) >= start && safeParseISO(item.date) <= end)
        .reduce((sum, item) => sum + item.amount, 0);
      if (inc <= 0) continue;
      const exp = expenses
        .filter(item => !item.isTransfer && safeParseISO(item.date) >= start && safeParseISO(item.date) <= end)
        .reduce((sum, item) => sum + item.amount, 0);
      surpluses.push(Math.max(0, inc - exp));
    }
    if (surpluses.length === 0) return 0;
    return surpluses.reduce((sum, val) => sum + val, 0) / surpluses.length;
  }, [income, expenses, firstDayOfMonth]);

  // Key metrics
  const totalSaved = useMemo(() => {
    return (goals || []).reduce((sum, g) => sum + (g.currentAmount || 0), 0);
  }, [goals]);

  const monthlySurplus = Math.max(0, monthlyTotals.totalIncome - monthlyTotals.totalExpense);
  const savingRate = monthlyTotals.totalIncome > 0 
    ? (monthlySurplus / monthlyTotals.totalIncome) * 100 
    : 0;

  const completedGoalsCount = useMemo(() => {
    return standardGoals.filter(g => (g.currentAmount || 0) >= (g.targetAmount || 1)).length;
  }, [standardGoals]);

  // Handle fast contribution to a goal
  const handleContribute = async (goalId: string, amount: number) => {
    const targetGoal = goals.find(g => g.id === goalId);
    if (!targetGoal) return;

    try {
      // Record as saving expense and update goal
      await addExpense({
        amount,
        categoryId: categories.find(c => c.type === 'saving')?.id || categories[0]?.id || 'saving',
        accountId: accounts[0]?.id || 'cash',
        goalId: goalId,
        date: new Date().toISOString().split('T')[0],
        note: `مساهمة ادخارية في هدف: ${targetGoal.name} 🎯`,
        paymentMethod: 'cash'
      });

      await updateGoal(goalId, {
        currentAmount: (targetGoal.currentAmount || 0) + amount
      });

      toast.success(
        <div className="flex flex-col gap-0.5 text-right" dir="rtl">
          <span className="font-bold">تم إيداع {formatCurrency(amount, currency)} بنجاح! 🎯</span>
          <span className="text-[11px] opacity-90">أنت الآن أقرب لتحقيق هدفك: {targetGoal.name}</span>
        </div>
      );
    } catch {
      toast.error('حدث خطأ أثناء الإيداع');
    }
  };

  const handleEditGoal = (goal: Goal) => {
    setGoalToEdit(goal);
    setIsAddGoalOpen(true);
  };

  const handleDeleteGoal = async (goalId: string) => {
    try {
      await deleteGoal(goalId);
      toast.success('تم حذف الهدف بنجاح');
    } catch {
      toast.error('فشل حذف الهدف');
    }
  };

  return (
    <div 
      className="space-y-6 w-full pb-24 relative font-tajawal"
      dir="rtl"
    >
      {/* Page Header */}
      <PageHeader
        title="منصة الادخار والأهداف المالية"
        subtitle="خطط لأهدافك المستقبلية، وزع الفائض الشهري، وتابع حصالتك النقدية بسهولة"
      />

      {/* Top Executive Master KPI Header */}
      <SavingsHeader
        totalSaved={totalSaved}
        monthlySurplus={monthlySurplus}
        savingRate={savingRate}
        totalGoalsCount={standardGoals.length + (physicalGoal ? 1 : 0)}
        completedGoalsCount={completedGoalsCount}
        currency={currency}
        onOpenAddGoal={() => {
          setGoalToEdit(null);
          setIsAddGoalOpen(true);
        }}
        onOpenQuickAllocate={() => setIsQuickAllocateOpen(true)}
      />

      {/* Clean 4-Tab Navigation Switcher (fits neatly on mobile without horizontal scroll) */}
      <div className="grid grid-cols-4 bg-slate-200/70 dark:bg-slate-800/70 p-1 rounded-2xl max-w-2xl mx-auto gap-1">
        <button
          type="button"
          onClick={() => {
            hapticFeedback('light');
            setActiveTab('dashboard');
          }}
          className={cn(
            'py-2 px-1.5 sm:px-3 rounded-xl font-black text-[11px] sm:text-xs transition-all flex flex-col sm:flex-row items-center justify-center gap-1 cursor-pointer whitespace-nowrap',
            activeTab === 'dashboard'
              ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          )}
        >
          <TrendingUp size={15} />
          <span>نظرة عامة</span>
        </button>

        <button
          type="button"
          onClick={() => {
            hapticFeedback('light');
            setActiveTab('goals');
          }}
          className={cn(
            'py-2 px-1.5 sm:px-3 rounded-xl font-black text-[11px] sm:text-xs transition-all flex flex-col sm:flex-row items-center justify-center gap-1 cursor-pointer whitespace-nowrap',
            activeTab === 'goals'
              ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          )}
        >
          <Target size={15} />
          <span>الأهداف ({standardGoals.length})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            hapticFeedback('light');
            setActiveTab('piggy');
          }}
          className={cn(
            'py-2 px-1.5 sm:px-3 rounded-xl font-black text-[11px] sm:text-xs transition-all flex flex-col sm:flex-row items-center justify-center gap-1 cursor-pointer whitespace-nowrap',
            activeTab === 'piggy'
              ? 'bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-400 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          )}
        >
          <PiggyBank size={15} />
          <span>الحصالة</span>
        </button>

        <button
          type="button"
          onClick={() => {
            hapticFeedback('light');
            setActiveTab('calculator');
          }}
          className={cn(
            'py-2 px-1.5 sm:px-3 rounded-xl font-black text-[11px] sm:text-xs transition-all flex flex-col sm:flex-row items-center justify-center gap-1 cursor-pointer whitespace-nowrap',
            activeTab === 'calculator'
              ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          )}
        >
          <Calculator size={15} />
          <span>الحاسبة</span>
        </button>
      </div>

      {/* Tab Content */}
      <div key={activeTab} className="animate-page-enter">
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <EmergencyFundCard />
            <MonthlySavingsDashboard
              goals={standardGoals}
              allGoals={goals}
              categories={categories}
              expenses={expenses}
              income={income}
              budgets={budgets}
              firstDayOfMonth={firstDayOfMonth}
              currency={currency}
              onOpenAddGoal={() => {
                setGoalToEdit(null);
                setIsAddGoalOpen(true);
              }}
              onEditGoal={handleEditGoal}
              onContribute={handleContribute}
            />
          </div>
        )}

        {activeTab === 'goals' && (
          <div className="space-y-6">
            <EmergencyFundCard />
            <GoalsGridView
              goals={standardGoals}
              categories={categories}
              currency={currency}
              estimatedMonthlySavingsRate={estimatedMonthlySavingsRate}
              onEditGoal={handleEditGoal}
              onDeleteGoal={handleDeleteGoal}
              onContribute={handleContribute}
              onOpenAddGoal={() => {
                setGoalToEdit(null);
                setIsAddGoalOpen(true);
              }}
            />
          </div>
        )}

        {activeTab === 'piggy' && (
          <div className="space-y-4">
            <div className="flex items-center justify-center">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70">
                <button
                  type="button"
                  onClick={() => {
                    hapticFeedback('light');
                    setPiggySubTab('cash');
                  }}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-black transition-all cursor-pointer',
                    piggySubTab === 'cash'
                      ? 'bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-400 shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  )}
                >
                  <PiggyBank size={14} />
                  <span>الحصالة والإيداع</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    hapticFeedback('light');
                    setPiggySubTab('roundup');
                  }}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-black transition-all cursor-pointer',
                    piggySubTab === 'roundup'
                      ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  )}
                >
                  <Coins size={14} />
                  <span>تفريغ الفكة والإعدادات</span>
                </button>
              </div>
            </div>

            {piggySubTab === 'cash' ? (
              <CashPiggySection />
            ) : (
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 md:p-6 border border-slate-200/70 dark:border-slate-800 shadow-xs">
                <RoundUpManager />
              </div>
            )}
          </div>
        )}

        {activeTab === 'calculator' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/70 dark:border-emerald-800/50">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <SlidersHorizontal size={16} />
                </div>
                <div>
                  <p className="text-xs font-black text-slate-900 dark:text-white">
                    تريد محاكاة خفض مصاريفك حسب الفئات الفعلية؟
                  </p>
                  <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    جرّب محاكي ترشيد المصاريف المتقدم المبني على إنفاقك الحقيقي داخل صفحة الصحة المالية.
                  </p>
                </div>
              </div>
              <Link
                to="/financial-health?section=simulator"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black whitespace-nowrap transition-colors shrink-0"
              >
                <span>محاكي ترشيد المصاريف المتقدم</span>
                <ArrowLeft size={14} />
              </Link>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 md:p-6 border border-slate-200/70 dark:border-slate-800 shadow-xs">
              <SmartSavingsCalculator />
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Goal Modal */}
      <AddGoalModal
        isOpen={isAddGoalOpen}
        onClose={() => {
          setIsAddGoalOpen(false);
          setGoalToEdit(null);
        }}
        goalToEdit={goalToEdit}
      />

      {/* Quick Allocate Surplus Modal */}
      <QuickAllocateModal
        isOpen={isQuickAllocateOpen}
        onClose={() => setIsQuickAllocateOpen(false)}
        monthlySurplus={monthlySurplus}
      />

    </div>
  );
};

export default SavingsPage;
