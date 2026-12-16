import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { format, differenceInDays } from 'date-fns';
import { ar } from 'date-fns/locale';
import { Variants } from 'motion/react';
import { Eye, EyeOff, Plus, TrendingUp } from 'lucide-react';

import { useAppContext } from '../store/AppContext';
import { Expense } from '../types';
import {
  formatCurrency,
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
import { DashboardTabSwitcher, DashboardTab } from '../components/dashboard/DashboardTabSwitcher';
import {
  DashboardOverviewHero,
  DailySpendStatus,
} from '../components/dashboard/DashboardOverviewHero';
import { DashboardIndicatorsStrip } from '../components/dashboard/DashboardIndicatorsStrip';
import { DashboardCategoryChart } from '../components/dashboard/DashboardCategoryChart';
import {
  DashboardActivityGrid,
  MarketBasketSnapshot,
} from '../components/dashboard/DashboardActivityGrid';
import { VaultsSection } from '../components/dashboard/VaultsSection';
import { InsightsSection } from '../components/dashboard/InsightsSection';
import { MarketBasketCard } from '../components/dashboard/MarketBasketCard';

const HIDE_BALANCES_KEY = 'masarifi_hide_balances';

const Dashboard: React.FC = () => {
  const {
    expenses,
    categories,
    accounts,
    goals,
    debts = [],
    gamaeyaList = [],
    currency,
    addExpense,
    setIsAddModalOpen,
    budgets,
    income = [],
    recurringExpenses = [],
    userName,
    firstDayOfMonth,
    dailyBudget,
    rollingBudgetEnabled,
    setEditingExpense,
    addGoal,
    updateGoal,
  } = useAppContext();

  const [activeDashboardTab, setActiveDashboardTab] = useState<DashboardTab>(() => {
    const saved = safeStorage.getItem('dashboard_active_tab');
    if (saved === 'vaults' || saved === 'insights' || saved === 'daily') {
      return saved;
    }
    return 'daily';
  });

  const [hideBalances, setHideBalances] = useState<boolean>(() => {
    return safeStorage.getItem(HIDE_BALANCES_KEY) === 'true';
  });

  const [isExportOpen, setIsExportOpen] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);

  // Physical Piggy Bank & Fakka Sweep states (used in Vaults tab)
  const [fakkaPrecision, setFakkaPrecision] = useState<'decimals' | 'nearest5' | 'nearest10'>('decimals');
  const [selectedSweepAccounts, setSelectedSweepAccounts] = useState<Record<string, boolean>>({
    cash: true,
    bank: false,
  });
  const [sweepSuccessMessage, setSweepSuccessMessage] = useState<{
    amount: number;
    accountName: string;
    date: string;
  } | null>(null);
  const [isSweeping, setIsSweeping] = useState(false);
  const [isManualDepositOpen, setIsManualDepositOpen] = useState(false);
  const [depositAmount, setDepositAmount] = useState('');
  const [depositSource, setDepositSource] = useState<'account' | 'external'>('account');
  const [selectedDepositAccountId, setSelectedDepositAccountId] = useState('cash');
  const [depositNote, setDepositNote] = useState('');
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Insights tab interactive states
  const [heroTab, setHeroTab] = useState<'wallet' | 'anatomy' | 'savings'>('wallet');
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [showChallengeHelp, setShowChallengeHelp] = useState(false);
  const [activeInsightIdx, setActiveInsightIdx] = useState(0);

  const toggleHideBalances = () => {
    hapticFeedback('light');
    setHideBalances((prev) => {
      const next = !prev;
      safeStorage.setItem(HIDE_BALANCES_KEY, String(next));
      return next;
    });
  };

  const openVaultsTab = () => {
    hapticFeedback('light');
    setActiveDashboardTab('vaults');
    safeStorage.setItem('dashboard_active_tab', 'vaults');
  };

  const handleOpenAddExpense = () => {
    hapticFeedback('light');
    setEditingExpense(null);
    setIsAddModalOpen(true);
  };

  const handleEditExpense = (expense: Expense) => {
    hapticFeedback('light');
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

  const { insights, rollingBudget } = useBehavioralEngine();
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

  const categoryBreakdown = useMemo(
    () => buildCategoryBreakdown(monthlyExpenses, categories, currentBudget),
    [monthlyExpenses, categories, currentBudget]
  );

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
  const healthReport = useMemo(
    () =>
      calculateSmartFinancialHealth({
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
      }),
    [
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
    ]
  );

  // Active category budget alerts count for the budget indicator card
  const categoryAlerts = useMemo(
    () =>
      evaluateCategoryBudgetAlerts({
        expenses,
        budgets,
        categories,
        firstDayOfMonth: effectiveFirstDay,
        currency,
        rollingBudgetEnabled,
      }),
    [expenses, budgets, categories, effectiveFirstDay, currency, rollingBudgetEnabled]
  );

  const exceededBudgetAlertsCount = useMemo(
    () => categoryAlerts.filter((a) => a.severity === 'exceeded').length,
    [categoryAlerts]
  );

  // Compact market basket snapshot (only shown when explicit basket category has spend or cap)
  const marketBasket = useMemo<MarketBasketSnapshot | null>(() => {
    const basketCat = categories.find(
      (c) =>
        c.name.includes('القفة') ||
        c.name.includes('السوق') ||
        c.name.includes('خضار') ||
        c.name.includes('بقالة') ||
        c.name.includes('غذاء')
    );
    if (!basketCat) return null;
    const limit = Number(currentBudget?.categoryBudgets?.[basketCat.id]) || 0;
    const spent =
      categoryBreakdown.items.find((item) => item.id === basketCat.id)?.value || 0;
    if (limit <= 0 && spent <= 0) return null;
    return { categoryName: basketCat.name, spent, limit };
  }, [categories, currentBudget, categoryBreakdown.items]);

  // Physical piggy bank goal & history
  const physicalGoal = useMemo(
    () =>
      (goals || []).find(
        (g) =>
          g.isPhysicalPiggyBank === true ||
          g.name.includes('حصالة الواقع') ||
          g.name.includes('الحصالة الفعلية')
      ),
    [goals]
  );

  const piggyBankHistory = useMemo(() => {
    if (!physicalGoal) return [];
    return (expenses || []).filter((e) => e.goalId === physicalGoal.id).slice(0, 5);
  }, [expenses, physicalGoal]);

  const calculateFakka = (
    balance: number,
    mode: 'decimals' | 'nearest5' | 'nearest10'
  ): number => {
    if (balance <= 0) return 0;
    if (mode === 'decimals') return Number((balance - Math.floor(balance)).toFixed(3));
    if (mode === 'nearest5') return Number((balance % 5).toFixed(3));
    return Number((balance % 10).toFixed(3));
  };

  const handleCreatePhysicalGoal = async () => {
    hapticFeedback('success');
    try {
      await addGoal({
        name: 'حصالة الواقع الفعلية',
        targetAmount: 500,
        currentAmount: 0,
        deadline: new Date(new Date().getFullYear(), 11, 31).toISOString(),
        isPhysicalPiggyBank: true,
      });
      toast.success('تم إنشاء حصالة الواقع الفعلية بنجاح');
    } catch {
      toast.error('حدث خطأ أثناء إنشاء الحصالة');
    }
  };

  const ensurePhysicalGoal = async () => {
    if (physicalGoal) return physicalGoal;
    hapticFeedback('light');
    const confirmed = window.confirm(
      'لم يتم العثور على حصالة مخصصة. هل تريد إنشاء "حصالة الواقع الفعلية" تلقائياً لحفظ هذه المبالغ؟'
    );
    if (!confirmed) return null;
    const newGoal = {
      id: crypto.randomUUID(),
      name: 'حصالة الواقع الفعلية',
      targetAmount: 500,
      currentAmount: 0,
      deadline: new Date(new Date().getFullYear(), 11, 31).toISOString(),
      createdAt: new Date().toISOString(),
      isPhysicalPiggyBank: true,
    };
    try {
      await addGoal(newGoal);
      return newGoal;
    } catch {
      toast.error('حدث خطأ أثناء إنشاء الحصالة');
      return null;
    }
  };

  const handleManualDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!physicalGoal) return;
    const amount = parseFloat(depositAmount);
    if (isNaN(amount) || amount <= 0) {
      toast.error('الرجاء إدخال مبلغ صحيح للإيداع');
      return;
    }
    const selectedAcc =
      depositSource === 'account'
        ? accounts.find((a) => a.id === selectedDepositAccountId)
        : null;
    if (depositSource === 'account' && selectedAcc && selectedAcc.balance < amount) {
      toast.error('رصيد الحساب غير كافٍ للإيداع');
      return;
    }

    hapticFeedback('success');
    setIsSweeping(true);
    try {
      await addExpense({
        amount,
        categoryId:
          categories.find((c) => c.type === 'saving')?.id || categories[0]?.id || 'saving',
        accountId: depositSource === 'account' ? selectedDepositAccountId : undefined,
        goalId: physicalGoal.id,
        date: new Date().toISOString().split('T')[0],
        note:
          depositNote.trim() ||
          (depositSource === 'account'
            ? `إيداع يدوي من حساب ${selectedAcc?.name}`
            : 'إيداع يدوي خارجي في الحصالة'),
        paymentMethod:
          depositSource === 'account'
            ? selectedDepositAccountId === 'cash'
              ? 'cash'
              : 'card'
            : 'cash',
      });
      toast.success(
        `تم تسجيل إيداع بقيمة ${formatCurrency(amount, currency)} في الحصالة بنجاح`
      );
      setDepositAmount('');
      setDepositNote('');
      setIsManualDepositOpen(false);
    } catch {
      toast.error('فشل إيداع المبلغ في الحصالة');
    } finally {
      setIsSweeping(false);
    }
  };

  const handleResetPiggyBank = async () => {
    if (!physicalGoal) return;
    hapticFeedback('warning');
    try {
      await updateGoal(physicalGoal.id, { currentAmount: 0 });
      toast.success('تم تصفير رصيد الحصالة بنجاح');
      setShowResetConfirm(false);
    } catch {
      toast.error('فشل تصفير الحصالة');
    }
  };

  const handleSweepAccount = async (accountId: string, amount: number) => {
    if (amount <= 0) return;
    const activePhysicalGoal = await ensurePhysicalGoal();
    if (!activePhysicalGoal) return;

    setIsSweeping(true);
    hapticFeedback('success');
    const accountName = accounts.find((a) => a.id === accountId)?.name || 'الحساب المالي';
    const savingCategory =
      categories.find((c) => c.type === 'saving') ||
      categories.find((c) => c.name.includes('ادخار')) ||
      categories[0];

    try {
      await addExpense({
        amount,
        categoryId: savingCategory.id,
        accountId,
        goalId: activePhysicalGoal.id,
        date: new Date().toISOString().split('T')[0],
        note: `تفريغ الفكة اليومية للحصالة (${accountName})`,
        paymentMethod: accountId === 'bank' ? 'card' : 'cash',
        isTransfer: true,
      });
      setSweepSuccessMessage({
        amount,
        accountName,
        date: new Date().toLocaleTimeString('ar-TN', { hour: '2-digit', minute: '2-digit' }),
      });
      toast.success(`تم تحويل فكة بقيمة ${formatCurrency(amount, currency)} بنجاح`);
    } catch (err) {
      console.error(err);
      toast.error('فشلت عملية تحويل الفكة');
    } finally {
      setIsSweeping(false);
    }
  };

  const handleSweepSelected = async () => {
    const accountsToSweep = accounts.filter(
      (acc) => selectedSweepAccounts[acc.id] && calculateFakka(acc.balance, fakkaPrecision) > 0
    );
    if (accountsToSweep.length === 0) {
      toast.error('لا توجد فكة متبقية في الحسابات المحددة');
      return;
    }
    const activePhysicalGoal = await ensurePhysicalGoal();
    if (!activePhysicalGoal) return;

    setIsSweeping(true);
    hapticFeedback('success');
    const savingCategory =
      categories.find((c) => c.type === 'saving') ||
      categories.find((c) => c.name.includes('ادخار')) ||
      categories[0];

    let totalSwept = 0;
    try {
      for (const acc of accountsToSweep) {
        const amount = calculateFakka(acc.balance, fakkaPrecision);
        await addExpense({
          amount,
          categoryId: savingCategory.id,
          accountId: acc.id,
          goalId: activePhysicalGoal.id,
          date: new Date().toISOString().split('T')[0],
          note: `تفريغ الفكة اليومية للحصالة (${acc.name})`,
          paymentMethod: acc.id === 'bank' ? 'card' : 'cash',
          isTransfer: true,
        });
        totalSwept += amount;
      }
      setSweepSuccessMessage({
        amount: totalSwept,
        accountName: accountsToSweep.map((a) => a.name).join(' و '),
        date: new Date().toLocaleTimeString('ar-TN', { hour: '2-digit', minute: '2-digit' }),
      });
      toast.success(`تم تحويل إجمالي فكة ${formatCurrency(totalSwept, currency)} بنجاح`);
    } catch (err) {
      console.error(err);
      toast.error('فشلت عملية التحويل المتعددة');
    } finally {
      setIsSweeping(false);
    }
  };

  // Legacy props required by InsightsSection
  const activeAccount = useMemo(
    () => (selectedAccountId ? accounts.find((a) => a.id === selectedAccountId) : accounts[0]),
    [accounts, selectedAccountId]
  );
  const remainingDailyBudget = useMemo(
    () => Math.max(0, rollingBudget - todaySpent),
    [rollingBudget, todaySpent]
  );
  const budgetStatus = useMemo<'red' | 'orange' | 'green'>(() => {
    if (rollingBudget <= 0) return todaySpent > 0 ? 'red' : 'green';
    const ratio = todaySpent / rollingBudget;
    if (ratio > 1) return 'red';
    if (ratio > 0.8) return 'orange';
    return 'green';
  }, [todaySpent, rollingBudget]);

  const currentChallenge = useMemo(() => {
    if (todaySpent === 0) {
      return {
        title: 'بداية يوم بلا مصاريف',
        desc: 'لم تسجّل أي مصروف اليوم حتى الآن. حافظ على هذا الإيقاع قدر الإمكان.',
      };
    }
    if (todaySpent < effectiveDailyLimit * 0.4) {
      return {
        title: 'انضباط يومي ممتاز',
        desc: 'استهلاكك اليوم أقل من 40% من الحد المسموح. أداء رائع في ضبط ميزانيتك.',
      };
    }
    if (todaySpent <= effectiveDailyLimit) {
      return {
        title: 'ضمن نطاق الأمان',
        desc: 'أنت ملتزم بالحد اليومي المسموح به. واصل متابعة عملياتك بوعي.',
      };
    }
    return {
      title: 'توازن الغد',
      desc: 'تجاوزت الحد اليومي. يُنصح بتخفيف مصروف الغد للحفاظ على توازن الشهر.',
    };
  }, [todaySpent, effectiveDailyLimit]);

  const itemVariants: Variants = {
    hidden: { y: 14, opacity: 0 },
    visible: { y: 0, opacity: 1, transition: { duration: 0.28, ease: 'easeOut' } },
  };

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
      <SeptemberToAugustBanner />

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
              to="/income"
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
      <BudgetAlerts />
      <UpcomingCommitmentsBanner />

      {/* Section Switcher */}
      <div className="flex items-center justify-start">
        <DashboardTabSwitcher
          activeDashboardTab={activeDashboardTab}
          setActiveDashboardTab={(tab) => {
            setActiveDashboardTab(tab);
            if (tab !== 'daily') setSelectedCategoryId(null);
          }}
          itemVariants={itemVariants}
        />
      </div>

      {/* Main Default Overview */}
      {activeDashboardTab === 'daily' && (
        <div className="space-y-5">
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
            onOpenVaults={openVaultsTab}
          />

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
            onAddExpense={handleOpenAddExpense}
            onOpenVaults={openVaultsTab}
            onOpenExport={() => {
              hapticFeedback('light');
              setIsExportOpen(true);
            }}
          />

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
        </div>
      )}

      {/* Vaults & Physical Piggy Bank */}
      {activeDashboardTab === 'vaults' && (
        <VaultsSection
          accounts={accounts}
          physicalGoal={physicalGoal}
          totalNetWorth={totalNetWorth}
          currency={currency}
          fakkaPrecision={fakkaPrecision}
          setFakkaPrecision={setFakkaPrecision}
          selectedSweepAccounts={selectedSweepAccounts}
          setSelectedSweepAccounts={setSelectedSweepAccounts}
          sweepSuccessMessage={sweepSuccessMessage}
          setSweepSuccessMessage={setSweepSuccessMessage}
          isSweeping={isSweeping}
          isManualDepositOpen={isManualDepositOpen}
          setIsManualDepositOpen={setIsManualDepositOpen}
          depositAmount={depositAmount}
          setDepositAmount={setDepositAmount}
          depositSource={depositSource}
          setDepositSource={setDepositSource}
          selectedDepositAccountId={selectedDepositAccountId}
          setSelectedDepositAccountId={setSelectedDepositAccountId}
          depositNote={depositNote}
          setDepositNote={setDepositNote}
          showResetConfirm={showResetConfirm}
          setShowResetConfirm={setShowResetConfirm}
          piggyBankHistory={piggyBankHistory}
          handleManualDeposit={handleManualDeposit}
          handleResetPiggyBank={handleResetPiggyBank}
          calculateFakka={calculateFakka}
          handleCreatePhysicalGoal={handleCreatePhysicalGoal}
          handleSweepAccount={handleSweepAccount}
          handleSweepSelected={handleSweepSelected}
          itemVariants={itemVariants}
        />
      )}

      {/* Detailed Weekly Analysis & Market Basket */}
      {activeDashboardTab === 'insights' && (
        <div className="space-y-6">
          <InsightsSection
            expenses={expenses}
            categories={categories}
            currency={currency}
            heroTab={heroTab}
            setHeroTab={setHeroTab}
            totalNetWorth={totalNetWorth}
            totalMonthlyIncome={totalMonthlyIncome}
            totalMonthlyExpense={totalMonthlyExpense}
            accounts={accounts}
            selectedAccountId={selectedAccountId}
            setSelectedAccountId={setSelectedAccountId}
            activeAccount={activeAccount}
            typeSpent={categoryBreakdown.byType}
            goals={goals}
            setIsAddModalOpen={setIsAddModalOpen}
            setEditingExpense={setEditingExpense}
            budgetStatus={budgetStatus}
            todaySpending={todaySpent}
            rollingBudget={rollingBudget}
            rollingBudgetEnabled={rollingBudgetEnabled}
            dailyBudget={dailyBudget}
            remainingDailyBudget={remainingDailyBudget}
            showChallengeHelp={showChallengeHelp}
            setShowChallengeHelp={setShowChallengeHelp}
            currentChallenge={currentChallenge}
            insights={insights}
            activeInsightIdx={activeInsightIdx}
            setActiveInsightIdx={setActiveInsightIdx}
            itemVariants={itemVariants}
          />

          <MarketBasketCard
            categories={categories}
            expenses={expenses}
            budgets={budgets}
            currency={currency}
            firstDayOfMonth={effectiveFirstDay}
            itemVariants={itemVariants}
          />
        </div>
      )}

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
