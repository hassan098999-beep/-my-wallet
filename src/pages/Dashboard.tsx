import React, { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { format, differenceInDays } from 'date-fns';
import { ar } from 'date-fns/locale';
import { Eye, EyeOff, Plus, TrendingUp } from 'lucide-react';

import { useAppContext, QuickModalTemplate } from '../store/AppContext';
import { Expense } from '../types';
import {
  hapticFeedback,
  getBudgetRange,
  getBudgetMonth,
  safeStorage,
} from '../utils';
import {
  buildCategoryBreakdown,
  getExpenseDate,
  getIncomeDate,
  parseMonthKey,
} from '../utils/monthlyAnalytics';
import { calculateSmartFinancialHealth } from '../utils/smartFinancialHealth';
import { evaluateCategoryBudgetAlerts } from '../utils/budgetAlerts';
import { useBehavioralEngine } from '../hooks/useBehavioralEngine';
import { useBudgetStatus } from '../hooks/useBudgetStatus';

import PageHeader from '../components/ui/PageHeader';
import { BudgetAlerts } from '../components/BudgetAlerts';
import { SeptemberToAugustBanner } from '../components/SeptemberToAugustBanner';
import ExportReportModal from '../components/ExportReportModal';
import { UpcomingCommitmentsBanner } from '../components/dashboard/UpcomingCommitmentsBanner';
import {
  DashboardOverviewHero,
  DailySpendStatus,
} from '../components/dashboard/DashboardOverviewHero';
import { DashboardIndicatorsStrip } from '../components/dashboard/DashboardIndicatorsStrip';
import { RemainingAfterCommitmentsCard } from '../components/dashboard/RemainingAfterCommitmentsCard';
import { TodaySafeSpendStrip } from '../components/dashboard/TodaySafeSpendStrip';
import { DashboardQuickActions } from '../components/dashboard/DashboardQuickActions';
import { OneTapExpensePanel } from '../components/dashboard/OneTapExpensePanel';
import { DashboardCategoryChart } from '../components/dashboard/DashboardCategoryChart';
import {
  DashboardActivityGrid,
  MarketBasketSnapshot,
} from '../components/dashboard/DashboardActivityGrid';
import EmergencyFundCard from '../components/savings/EmergencyFundCard';
import { WidgetErrorBoundary } from '../components/ErrorBoundary';

const HIDE_BALANCES_KEY = 'masarifi_hide_balances';

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const {
    expenses,
    categories,
    accounts,
    goals,
    debts = [],
    gamaeyaList = [],
    currency,
    setIsAddModalOpen,
    budgets,
    income = [],
    recurringExpenses = [],
    userName,
    firstDayOfMonth,
    dailyBudget,
    rollingBudgetEnabled,
    setEditingExpense,
    setInitialGoalId,
    setInitialModalType,
    setInitialModalTemplate,
    hideBalances,
    toggleHideBalances: contextToggleHideBalances,
  } = useAppContext();

  const [isExportOpen, setIsExportOpen] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);

  const toggleHideBalances = () => {
    hapticFeedback('light');
    contextToggleHideBalances();
  };

  const handleOpenAccounts = () => {
    hapticFeedback('light');
    navigate('/settings?tab=accounts');
  };

  const handleOpenPiggyBank = () => {
    hapticFeedback('light');
    navigate('/savings?tab=piggy');
  };

  const handleOpenAddExpense = () => {
    hapticFeedback('light');
    setEditingExpense(null);
    setInitialGoalId(null);
    setInitialModalTemplate(null);
    setInitialModalType('expense');
    setIsAddModalOpen(true);
  };

  const handleOpenAddIncome = () => {
    hapticFeedback('light');
    setEditingExpense(null);
    setInitialGoalId(null);
    setInitialModalTemplate(null);
    setInitialModalType('income');
    setIsAddModalOpen(true);
  };

  const handleOpenTransfer = () => {
    hapticFeedback('light');
    setEditingExpense(null);
    setInitialGoalId(null);
    setInitialModalTemplate(null);
    setInitialModalType('transfer');
    setIsAddModalOpen(true);
  };

  const handleApplyQuickTemplate = (tpl: QuickModalTemplate) => {
    hapticFeedback('light');
    setEditingExpense(null);
    setInitialGoalId(null);
    setInitialModalType('expense');
    setInitialModalTemplate(tpl);
    setIsAddModalOpen(true);
  };

  const handleEditExpense = (expense: Expense) => {
    hapticFeedback('light');
    setInitialModalTemplate(null);
    setInitialModalType(null);
    setEditingExpense(expense);
    setIsAddModalOpen(true);
  };

  // Cycle range & active budget
  const effectiveFirstDay = firstDayOfMonth || 1;
  const currentMonth = useMemo(
    () => getBudgetMonth(new Date(), effectiveFirstDay),
    [effectiveFirstDay]
  );
  const { start: rangeStart, end: rangeEnd } = useMemo(
    () => getBudgetRange(currentMonth, effectiveFirstDay),
    [currentMonth, effectiveFirstDay]
  );
  const currentBudget = useMemo(
    () => budgets.find((b) => b.month === currentMonth),
    [budgets, currentMonth]
  );

  const { rollingBudget } = useBehavioralEngine();
  const {
    todaySpent,
    globalBudgetNum,
    overallPeriod,
    totalSpent,
    overallPercentage,
    daysInMonth: budgetDaysInMonth,
    remainingDays,
    remainingDaysInWeek,
    remainingBudget,
    dailyLimit,
  } = useBudgetStatus();

  // Monthly expenses & breakdown (consistent with Analytics & Smart Financial Health)
  const monthlyExpenses = useMemo(
    () =>
      expenses.filter((e) => {
        const d = getExpenseDate(e);
        return d >= rangeStart && d <= rangeEnd;
      }),
    [expenses, rangeStart, rangeEnd]
  );

  const categoryBreakdown = useMemo(() => {
    try {
      return buildCategoryBreakdown(monthlyExpenses, categories, currentBudget);
    } catch {
      return {
        items: [],
        totalConsumption: 0,
        byType: { need: 0, want: 0, saving: 0 },
      };
    }
  }, [monthlyExpenses, categories, currentBudget]);

  const totalMonthlyExpense = categoryBreakdown.totalConsumption;

  const totalMonthlyIncome = useMemo(
    () =>
      income
        .filter((i) => {
          if (i.isTransfer) return false;
          const d = getIncomeDate(i);
          return d >= rangeStart && d <= rangeEnd;
        })
        .reduce((sum, i) => sum + (Number(i.amount) || 0), 0),
    [income, rangeStart, rangeEnd]
  );

  const totalNetWorth = useMemo(
    () => accounts.reduce((sum, acc) => sum + (Number(acc.balance) || 0), 0),
    [accounts]
  );

  const totalGoals = useMemo(
    () => (goals || []).reduce((sum, g) => sum + (Number(g.currentAmount) || 0), 0),
    [goals]
  );

  const daysInMonth = useMemo(
    () => Math.max(1, budgetDaysInMonth || differenceInDays(rangeEnd, rangeStart) + 1),
    [budgetDaysInMonth, rangeStart, rangeEnd]
  );

  const currentDayInCycle = useMemo(() => {
    const todayDate = new Date();
    if (todayDate < rangeStart) return 1;
    if (todayDate > rangeEnd) return daysInMonth;
    return Math.max(1, differenceInDays(todayDate, rangeStart) + 1);
  }, [rangeStart, rangeEnd, daysInMonth]);

  const dailyAverage = useMemo(
    () => totalMonthlyExpense / currentDayInCycle,
    [totalMonthlyExpense, currentDayInCycle]
  );

  // Accurate daily safe-to-spend allowance (avoids false red when no monthly budget is set)
  const {
    effectiveDailyLimit,
    effectiveRemainingToday,
    effectiveOverToday,
    dailySpendStatus,
    dailyLimitSourceLabel,
  } = useMemo(() => {
    let limit = 0;
    let sourceLabel = '';

    if (globalBudgetNum > 0) {
      const periodRemainingDays =
        overallPeriod === 'weekly' ? remainingDaysInWeek : remainingDays;
      if (rollingBudgetEnabled && periodRemainingDays > 0) {
        const spentBeforeToday = Math.max(0, totalSpent - todaySpent);
        const remainingAtStartOfToday = Math.max(0, globalBudgetNum - spentBeforeToday);
        limit = remainingAtStartOfToday / periodRemainingDays;
        sourceLabel =
          overallPeriod === 'weekly'
            ? 'من الميزانية الأسبوعية (متكيف)'
            : 'من الميزانية الشهرية (متكيف)';
      } else {
        limit = Math.max(0, dailyLimit);
        sourceLabel =
          overallPeriod === 'weekly'
            ? 'من الميزانية الأسبوعية'
            : 'من الميزانية الشهرية';
      }
    } else if (rollingBudgetEnabled && rollingBudget > 0) {
      limit = rollingBudget;
      sourceLabel = 'وفق الحد اليومي المرحّل';
    } else {
      limit = dailyBudget > 0 ? dailyBudget : 35;
      sourceLabel = 'وفق الحد اليومي الافتراضي';
    }

    const remaining = Math.max(0, limit - todaySpent);
    const over = Math.max(0, todaySpent - limit);
    let status: DailySpendStatus = 'safe';
    if (limit <= 0) {
      status = todaySpent > 0 ? 'over' : 'safe';
    } else if (todaySpent > limit) {
      status = 'over';
    } else if (todaySpent >= limit * 0.8) {
      status = 'warning';
    }

    return {
      effectiveDailyLimit: limit,
      effectiveRemainingToday: remaining,
      effectiveOverToday: over,
      dailySpendStatus: status,
      dailyLimitSourceLabel: sourceLabel,
    };
  }, [
    globalBudgetNum,
    overallPeriod,
    remainingDaysInWeek,
    remainingDays,
    rollingBudgetEnabled,
    totalSpent,
    todaySpent,
    dailyLimit,
    rollingBudget,
    dailyBudget,
  ]);

  // Smart Financial Health snapshot
  const healthReport = useMemo(() => {
    try {
      return calculateSmartFinancialHealth({
        expenses,
        income,
        categories,
        accounts,
        budgets,
        goals,
        debts,
        gamaeyaList,
        recurringExpenses,
        selectedMonth: currentMonth,
        firstDayOfMonth: effectiveFirstDay,
        dailyBudget: dailyBudget || 35,
        currency,
      });
    } catch {
      return {
        score: 0,
        status: 'good',
        metrics: { totalDebtOwed: 0, monthlyCommitments: 0 },
        instantTips: [],
      } as any;
    }
  }, [
    expenses,
    income,
    categories,
    accounts,
    budgets,
    goals,
    debts,
    gamaeyaList,
    recurringExpenses,
    currentMonth,
    effectiveFirstDay,
    dailyBudget,
    currency,
  ]);

  // Active category budget alerts count for the budget indicator card
  const categoryAlerts = useMemo(() => {
    try {
      return evaluateCategoryBudgetAlerts({
        expenses,
        budgets,
        categories,
        firstDayOfMonth: effectiveFirstDay,
        currency,
        rollingBudgetEnabled,
      });
    } catch {
      return [];
    }
  }, [expenses, budgets, categories, effectiveFirstDay, currency, rollingBudgetEnabled]);

  const exceededBudgetAlertsCount = useMemo(
    () => categoryAlerts.filter((a) => a.severity === 'exceeded').length,
    [categoryAlerts]
  );

  // Compact market basket snapshot (only shown when explicit basket category has spend or cap)
  const marketBasket = useMemo<MarketBasketSnapshot | null>(() => {
    const basketCat = categories.find((c) => {
      const n = typeof c?.name === 'string' ? c.name : '';
      return (
        n.includes('القفة') ||
        n.includes('السوق') ||
        n.includes('خضار') ||
        n.includes('بقالة') ||
        n.includes('غذاء')
      );
    });
    if (!basketCat) return null;
    const limit = Number(currentBudget?.categoryBudgets?.[basketCat.id]) || 0;
    const spent =
      categoryBreakdown.items.find((item) => item.id === basketCat.id)?.value || 0;
    if (limit <= 0 && spent <= 0) return null;
    return { categoryName: basketCat.name, spent, limit };
  }, [categories, currentBudget, categoryBreakdown.items]);

  // Physical piggy bank goal reference for the indicator card
  const physicalGoal = useMemo(
    () =>
      (goals || []).find((g) => {
        const n = typeof g?.name === 'string' ? g.name : '';
        return (
          g?.isPhysicalPiggyBank === true ||
          n.includes('حصالة الواقع') ||
          n.includes('الحصالة الفعلية')
        );
      }),
    [goals]
  );

  const todayFormatted = useMemo(
    () => format(new Date(), 'EEEE، d MMMM', { locale: ar }),
    []
  );

  const cycleLabel = useMemo(
    () => format(parseMonthKey(currentMonth), 'MMMM yyyy', { locale: ar }),
    [currentMonth]
  );

  return (
    <div className="space-y-5 pb-20 relative font-tajawal w-full max-w-7xl mx-auto" dir="rtl">
      {/* Conditional Date Correction Banner */}
      <WidgetErrorBoundary label="تصحيح التواريخ">
        <SeptemberToAugustBanner />
      </WidgetErrorBoundary>

      {/* Clean Header */}
      <PageHeader
        title={`مرحباً، ${userName || 'صديقي'}`}
        subtitle={`${todayFormatted} • متبقي ${remainingDays} يوم في دورة ${currentMonth}`}
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleHideBalances}
              aria-label={hideBalances ? 'إظهار الأرصدة' : 'إخفاء الأرصدة'}
              title={hideBalances ? 'إظهار الأرصدة' : 'إخفاء الأرصدة'}
              className="w-10 h-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
            >
              {hideBalances ? <Eye size={17} /> : <EyeOff size={17} />}
            </button>

            <Link
              to="/transactions?tab=income"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 h-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-400/60 text-slate-700 dark:text-slate-200 text-xs font-extrabold transition-colors"
            >
              <TrendingUp size={15} className="text-emerald-600 dark:text-emerald-400" />
              <span>تسجيل دخل</span>
            </Link>

            <button
              type="button"
              onClick={handleOpenAddExpense}
              className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-xs font-extrabold shadow-xs shadow-emerald-600/20 transition-all cursor-pointer"
            >
              <Plus size={16} strokeWidth={2.5} />
              <span>إضافة مصروف</span>
            </button>
          </div>
        }
      />

      {/* Contextual Alerts (render nothing when inactive) */}
      <WidgetErrorBoundary label="التنبيهات">
        <BudgetAlerts />
      </WidgetErrorBoundary>
      <WidgetErrorBoundary label="الالتزامات القادمة">
        <UpcomingCommitmentsBanner />
      </WidgetErrorBoundary>

      {/* Main Daily Overview */}
      <div className="space-y-4 sm:space-y-5">
        <WidgetErrorBoundary label="الإنفاق الآمن اليوم">
          <TodaySafeSpendStrip
            todaySpent={todaySpent}
            effectiveDailyLimit={effectiveDailyLimit}
            effectiveRemainingToday={effectiveRemainingToday}
            effectiveOverToday={effectiveOverToday}
            dailySpendStatus={dailySpendStatus}
            currency={currency}
            hideBalances={hideBalances}
            onQuickAddExpense={handleOpenAddExpense}
          />
        </WidgetErrorBoundary>

        <WidgetErrorBoundary label="الإجراءات السريعة">
          <DashboardQuickActions
            categories={categories}
            currency={currency}
            hideBalances={hideBalances}
            hideTemplatesRow
            onAddExpense={handleOpenAddExpense}
            onAddIncome={handleOpenAddIncome}
            onTransfer={handleOpenTransfer}
            onApplyTemplate={handleApplyQuickTemplate}
          />
        </WidgetErrorBoundary>

        <WidgetErrorBoundary label="اللوحة المصغرة">
          <OneTapExpensePanel hideBalances={hideBalances} />
        </WidgetErrorBoundary>

        <WidgetErrorBoundary label="ملخص الرصيد">
          <DashboardOverviewHero
            totalNetWorth={totalNetWorth}
            totalGoals={totalGoals}
            totalMonthlyIncome={totalMonthlyIncome}
            totalMonthlyExpense={totalMonthlyExpense}
            accounts={accounts}
            currency={currency}
            hideBalances={hideBalances}
            effectiveDailyLimit={effectiveDailyLimit}
            todaySpent={todaySpent}
            effectiveRemainingToday={effectiveRemainingToday}
            effectiveOverToday={effectiveOverToday}
            dailySpendStatus={dailySpendStatus}
            dailyLimitSourceLabel={dailyLimitSourceLabel}
            dailyAverage={dailyAverage}
            remainingDays={remainingDays}
            daysInMonth={daysInMonth}
            hasMonthlyBudget={globalBudgetNum > 0}
            onOpenVaults={handleOpenAccounts}
          />
        </WidgetErrorBoundary>

        <WidgetErrorBoundary label="المتبقي بعد الالتزامات">
          <RemainingAfterCommitmentsCard
            liquidBalance={totalNetWorth}
            recurringExpenses={recurringExpenses}
            debts={debts}
            gamaeyaList={gamaeyaList}
            cycleEnd={rangeEnd}
            currency={currency}
            hideBalances={hideBalances}
          />
        </WidgetErrorBoundary>

        <WidgetErrorBoundary label="المؤشرات">
          <DashboardIndicatorsStrip
            globalBudgetNum={globalBudgetNum}
            overallPeriod={overallPeriod}
            totalSpent={totalSpent}
            remainingBudget={remainingBudget}
            overallPercentage={overallPercentage}
            activeBudgetAlertsCount={categoryAlerts.length}
            exceededBudgetAlertsCount={exceededBudgetAlertsCount}
            healthReport={healthReport}
            goals={goals}
            totalGoals={totalGoals}
            physicalGoal={physicalGoal}
            currency={currency}
            hideBalances={hideBalances}
            onOpenVaults={handleOpenPiggyBank}
            onOpenExport={() => {
              hapticFeedback('light');
              setIsExportOpen(true);
            }}
          />
        </WidgetErrorBoundary>

        <WidgetErrorBoundary label="صندوق الطوارئ">
          <EmergencyFundCard compact hideBalances={hideBalances} />
        </WidgetErrorBoundary>

        <WidgetErrorBoundary label="توزيع المصاريف حسب الفئات">
          <DashboardCategoryChart
            items={categoryBreakdown.items}
            totalConsumption={totalMonthlyExpense}
            cycleLabel={cycleLabel}
            currency={currency}
            hideBalances={hideBalances}
            selectedCategoryId={selectedCategoryId}
            onSelectCategory={setSelectedCategoryId}
            onAddExpense={handleOpenAddExpense}
          />
        </WidgetErrorBoundary>

        <WidgetErrorBoundary label="آخر العمليات وتوازن الإنفاق">
          <DashboardActivityGrid
            expenses={expenses}
            income={income}
            categories={categories}
            typeSpent={categoryBreakdown.byType}
            totalMonthlyConsumption={totalMonthlyExpense}
            totalDebtOwed={healthReport.metrics.totalDebtOwed}
            monthlyCommitments={healthReport.metrics.monthlyCommitments}
            marketBasket={marketBasket}
            topTip={healthReport.instantTips[0]}
            currency={currency}
            hideBalances={hideBalances}
            selectedCategoryId={selectedCategoryId}
            onClearCategoryFilter={() => setSelectedCategoryId(null)}
            onEditExpense={handleEditExpense}
            onAddExpense={handleOpenAddExpense}
          />
        </WidgetErrorBoundary>
      </div>

      {/* Export Report Modal */}
      <ExportReportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        initialMonth={currentMonth}
      />
    </div>
  );
};

export default Dashboard;
