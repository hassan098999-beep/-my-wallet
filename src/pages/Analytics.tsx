import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams, useLocation, useNavigate } from 'react-router-dom';
import { useAppContext } from '../store/AppContext';
import { cn, hapticFeedback, getBudgetRange, getBudgetMonth, safeStorage } from '../utils';
import { 
  format, 
  parseISO, 
  eachDayOfInterval, 
  startOfYear, 
  endOfYear, 
  subDays,
  subMonths,
  startOfMonth,
  differenceInDays
} from 'date-fns';
import { ar } from 'date-fns/locale';
import { motion, AnimatePresence, Variants } from 'motion/react';
import { 
  Calendar, 
  Activity, 
  Target, 
  Sparkles,
  BarChart3,
  ChevronRight,
  ChevronLeft,
  GitCompareArrows,
  Download,
  HeartPulse,
} from 'lucide-react';
import { useWindowSize } from '../hooks/useWindowSize';
import { useBehavioralEngine } from '../hooks/useBehavioralEngine';
import {
  buildCategoryBreakdown,
  getExpenseDate,
  getIncomeDate,
  isSavingExpense,
  parseMonthKey
} from '../utils/monthlyAnalytics';

import PageHeader from '../components/ui/PageHeader';
import { SeptemberToAugustBanner } from '../components/SeptemberToAugustBanner';
import { SmartMonthAdviceBanner } from '../components/analytics/SmartMonthAdviceBanner';
import { AnalyticsHighlightCard } from '../components/analytics/AnalyticsHighlightCard';
import { OverviewSection } from '../components/analytics/OverviewSection';
import { ChartsSection, ChartSubTab } from '../components/analytics/ChartsSection';
import { MonthlyComparisonSection } from '../components/analytics/MonthlyComparisonSection';
import { WeeklySection } from '../components/analytics/WeeklySection';
import { AISavingsAdvisor } from '../components/analytics/AISavingsAdvisor';
import { HealthSavingsAnalyticsSection } from '../components/analytics/HealthSavingsAnalyticsSection';
import { ExportReportModal } from '../components/ExportReportModal';

type PeriodPreset = 'this_month' | 'last_month' | 'last_3_months' | 'this_year' | 'custom';
type AnalyticsTab = 'overview' | 'health' | 'charts' | 'compare' | 'ai_savings' | 'weekly';
const VALID_TABS: AnalyticsTab[] = ['overview', 'health', 'charts', 'compare', 'ai_savings', 'weekly'];

// Static animation variants defined outside component to preserve stable object references for memoized children
const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.15 } }
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 6 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.2, ease: 'easeOut' } }
};

const PERIOD_PRESETS: { id: PeriodPreset; label: string }[] = [
  { id: 'this_month', label: 'هذا الشهر' },
  { id: 'last_month', label: 'الشهر الماضي' },
  { id: 'last_3_months', label: '3 أشهر' },
  { id: 'this_year', label: 'السنة' },
  { id: 'custom', label: 'مخصص' }
];

const Analytics = () => {
  const {
    expenses,
    income = [],
    categories,
    accounts = [],
    debts = [],
    gamaeyaList = [],
    recurringExpenses = [],
    currency,
    budgets = [],
    goals = [],
    dailyBudget,
    firstDayOfMonth,
    aiInsights,
    setIsAddModalOpen
  } = useAppContext();
  const { width } = useWindowSize();
  const { insights } = useBehavioralEngine();

  // Period Preset State
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>('this_month');
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const saved = safeStorage.getItem('masarifi_analytics_selected_month');
    const current = getBudgetMonth(new Date(), firstDayOfMonth);
    if (saved === '2026-08' && current === '2026-09') {
      return '2026-09';
    }
    return saved || current;
  }); // YYYY-MM

  const updateSelectedMonth = useCallback((val: string) => {
    setSelectedMonth(val);
    safeStorage.setItem('masarifi_analytics_selected_month', val);
  }, []);

  const handleSelectMonthKey = useCallback((monthKey: string) => {
    const current = getBudgetMonth(new Date(), firstDayOfMonth);
    const prev = format(subMonths(parseMonthKey(current), 1), 'yyyy-MM');
    updateSelectedMonth(monthKey);
    if (monthKey === current) setPeriodPreset('this_month');
    else if (monthKey === prev) setPeriodPreset('last_month');
    else setPeriodPreset('custom');
  }, [firstDayOfMonth, updateSelectedMonth]);

  const [startDate, setStartDate] = useState(() => format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<AnalyticsTab>(() => {
    const tabParam = new URLSearchParams(window.location.search).get('tab') || 
                     new URLSearchParams(window.location.hash.split('?')[1] || '').get('tab');
    if (tabParam && VALID_TABS.includes(tabParam as AnalyticsTab)) {
      return tabParam as AnalyticsTab;
    }
    return 'overview';
  });
  const [chartSubTab, setChartSubTab] = useState<ChartSubTab>('monthly');
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);

  // React to search params or location state changes
  useEffect(() => {
    const tabParam = searchParams.get('tab') || (location.state as { tab?: string } | null)?.tab;
    if (tabParam === 'budget') {
      navigate('/budget', { replace: true });
      return;
    }
    if (tabParam && VALID_TABS.includes(tabParam as AnalyticsTab)) {
      setActiveTab(tabParam as AnalyticsTab);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [searchParams, location.state, navigate]);

  // Listen for month migration events
  useEffect(() => {
    const handleMonthMigrated = (e: any) => {
      const targetMonth = e?.detail?.targetMonth || getBudgetMonth(new Date(), firstDayOfMonth);
      updateSelectedMonth(targetMonth);
    };

    window.addEventListener('masarifi:monthMigrated', handleMonthMigrated);
    return () => {
      window.removeEventListener('masarifi:monthMigrated', handleMonthMigrated);
    };
  }, [updateSelectedMonth, firstDayOfMonth]);

  const budget = useMemo(() => budgets?.find(b => b.month === selectedMonth), [budgets, selectedMonth]);

  const displayMonthName = useMemo(() => {
    try {
      const d = parseISO(`${selectedMonth}-01`);
      return format(d, 'MMMM yyyy', { locale: ar });
    } catch {
      return selectedMonth;
    }
  }, [selectedMonth]);

  const handlePrevMonth = useCallback(() => {
    try {
      const prev = subMonths(parseMonthKey(selectedMonth), 1);
      handleSelectMonthKey(format(prev, 'yyyy-MM'));
      hapticFeedback('light');
    } catch {}
  }, [selectedMonth, handleSelectMonthKey]);

  const handleNextMonth = useCallback(() => {
    try {
      const next = subMonths(parseMonthKey(selectedMonth), -1);
      handleSelectMonthKey(format(next, 'yyyy-MM'));
      hapticFeedback('light');
    } catch {}
  }, [selectedMonth, handleSelectMonthKey]);

  // Handle Preset Changes
  const handlePresetSelect = useCallback((preset: PeriodPreset) => {
    hapticFeedback('light');
    setPeriodPreset(preset);
    const now = new Date();
    const currentBudgetMonth = getBudgetMonth(now, firstDayOfMonth);

    if (preset === 'this_month') {
      updateSelectedMonth(currentBudgetMonth);
    } else if (preset === 'last_month') {
      const prev = subMonths(parseMonthKey(currentBudgetMonth), 1);
      updateSelectedMonth(format(prev, 'yyyy-MM'));
    } else if (preset === 'last_3_months') {
      setStartDate(format(subMonths(now, 3), 'yyyy-MM-dd'));
      setEndDate(format(now, 'yyyy-MM-dd'));
    } else if (preset === 'this_year') {
      setStartDate(format(startOfYear(now), 'yyyy-MM-dd'));
      setEndDate(format(endOfYear(now), 'yyyy-MM-dd'));
    }
  }, [updateSelectedMonth, firstDayOfMonth]);

  const dateRange = useMemo(() => {
    if (periodPreset === 'this_month' || periodPreset === 'last_month' || periodPreset === 'custom') {
      try {
        return getBudgetRange(selectedMonth, firstDayOfMonth);
      } catch {
        return getBudgetRange(getBudgetMonth(new Date(), firstDayOfMonth), firstDayOfMonth);
      }
    }
    const start = parseISO(startDate);
    const end = parseISO(endDate);
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }, [periodPreset, selectedMonth, firstDayOfMonth, startDate, endDate]);

  const categoryMap = useMemo(() => {
    const map = new Map<string, (typeof categories)[number]>();
    categories.forEach((c) => map.set(c.id, c));
    return map;
  }, [categories]);

  const filteredExpensesInRange = useMemo(() => {
    const { start, end } = dateRange;
    return expenses.filter(e => {
      const d = getExpenseDate(e);
      return d >= start && d <= end;
    });
  }, [expenses, dateRange]);


  // Actual consumption expenses (excludes transfers and dedicated goal/saving deposits)
  const filteredExpenses = useMemo(
    () => filteredExpensesInRange.filter(e => !e.isTransfer && !isSavingExpense(e, categoryMap)),
    [filteredExpensesInRange, categoryMap]
  );

  const filteredIncome = useMemo(() => {
    const { start, end } = dateRange;
    return income.filter(i => {
      if (i.isTransfer) return false;
      const d = getIncomeDate(i);
      return d >= start && d <= end;
    });
  }, [income, dateRange]);

  const categoryBreakdown = useMemo(
    () => buildCategoryBreakdown(filteredExpensesInRange, categories, budget),
    [filteredExpensesInRange, categories, budget]
  );

  const totalMonthlyExpense = categoryBreakdown.totalConsumption;
  const totalDedicatedSavings = categoryBreakdown.totalDedicatedSavings;
  const totalMonthlyIncome = useMemo(() => filteredIncome.reduce((sum, i) => sum + i.amount, 0), [filteredIncome]);
  const netBalance = useMemo(() => totalMonthlyIncome - totalMonthlyExpense, [totalMonthlyIncome, totalMonthlyExpense]);
  const categoryData = categoryBreakdown.items;

  const incomeSourceData = useMemo(() => {
    const sourceSums = filteredIncome.reduce((acc, i) => {
      const source = i.source || 'أخرى';
      acc[source] = (acc[source] || 0) + i.amount;
      return acc;
    }, {} as Record<string, number>);

    const colors = ['#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#f43f5e'];

    return Object.entries(sourceSums)
      .map(([name, value], index) => ({
        name,
        value,
        color: colors[index % colors.length]
      }))
      .filter(d => d.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [filteredIncome]);

  const dailyData = useMemo(() => {
    try {
      const days = eachDayOfInterval({ start: dateRange.start, end: dateRange.end });
      const isLongRange = days.length > 35;

      const expenseMap: Record<string, number> = {};
      const savingsMap: Record<string, number> = {};

      filteredExpensesInRange.forEach((e) => {
        const key = format(getExpenseDate(e), 'yyyy-MM-dd');
        const saving = isSavingExpense(e, categoryMap);
        if (saving) {
          savingsMap[key] = (savingsMap[key] || 0) + e.amount;
        } else if (!e.isTransfer) {
          expenseMap[key] = (expenseMap[key] || 0) + e.amount;
        }
      });

      const incomeMap: Record<string, number> = {};
      filteredIncome.forEach((i) => {
        const key = format(getIncomeDate(i), 'yyyy-MM-dd');
        incomeMap[key] = (incomeMap[key] || 0) + i.amount;
      });

      return days.map(day => {
        const dateStr = format(day, 'yyyy-MM-dd');
        return {
          isoDate: dateStr,
          date: format(day, isLongRange ? 'dd/MM' : 'dd', { locale: ar }),
          fullDate: format(day, 'dd MMMM yyyy', { locale: ar }),
          expenseAmount: expenseMap[dateStr] || 0,
          incomeAmount: incomeMap[dateStr] || 0,
          savingsAmount: savingsMap[dateStr] || 0,
        };
      });
    } catch {
      return [];
    }
  }, [filteredExpensesInRange, filteredIncome, dateRange, categoryMap]);

  const elapsedDailyData = useMemo(() => {
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    return dailyData.filter((d) => d.isoDate <= todayStr);
  }, [dailyData]);

  const highestExpenseDay = useMemo(() => {
    if (dailyData.length === 0) return { date: '-', expenseAmount: 0, fullDate: '-' };
    const max = dailyData.reduce((max, day) => day.expenseAmount > max.expenseAmount ? day : max, dailyData[0]);
    if (!max || max.expenseAmount <= 0) {
      return { date: '-', expenseAmount: 0, fullDate: '-' };
    }
    return max;
  }, [dailyData]);

  const averageDailyExpense = useMemo(() => {
    const divisor = elapsedDailyData.length > 0 ? elapsedDailyData.length : dailyData.length || 1;
    return totalMonthlyExpense / divisor;
  }, [totalMonthlyExpense, elapsedDailyData.length, dailyData.length]);

  const dailyPerformance = useMemo(() => {
    const expenseMap: Record<string, number> = {};
    expenses.forEach(e => {
      if (e.isTransfer || isSavingExpense(e, categoryMap)) return;
      const dateStr = format(getExpenseDate(e), 'yyyy-MM-dd');
      expenseMap[dateStr] = (expenseMap[dateStr] || 0) + e.amount;
    });

    const last30Days = Array.from({ length: 30 }, (_, i) => {
      const d = subDays(new Date(), i);
      const dateStr = format(d, 'yyyy-MM-dd');
      const dayExpenses = expenseMap[dateStr] || 0;
      
      return {
        date: format(d, 'MMM dd', { locale: ar }),
        spent: dayExpenses,
        budget: dailyBudget,
        status: dayExpenses > dailyBudget ? 'over' : dayExpenses > dailyBudget * 0.82 ? 'near' : 'under'
      };
    }).reverse();

    const overBudgetDays = last30Days.filter(d => d.spent > dailyBudget).length;
    const avgDailySpending = last30Days.reduce((sum, d) => sum + d.spent, 0) / 30;

    return {
      data: last30Days,
      overBudgetDays,
      avgDailySpending,
      performanceScore: Math.max(0, 100 - (overBudgetDays * 3.33))
    };
  }, [expenses, dailyBudget, categoryMap]);

  const noSpendDaysCount = useMemo(() => {
    return elapsedDailyData.filter(d => d.expenseAmount === 0).length;
  }, [elapsedDailyData]);

  const prevMonthDateRange = useMemo(() => {
    if (periodPreset === 'this_month' || periodPreset === 'last_month' || periodPreset === 'custom') {
      try {
        const prevMonthKey = format(subMonths(parseMonthKey(selectedMonth), 1), 'yyyy-MM');
        return getBudgetRange(prevMonthKey, firstDayOfMonth);
      } catch {
        const prevMonthKey = format(subMonths(parseMonthKey(getBudgetMonth(new Date(), firstDayOfMonth)), 1), 'yyyy-MM');
        return getBudgetRange(prevMonthKey, firstDayOfMonth);
      }
    }
    
    const spanDays = Math.max(1, differenceInDays(dateRange.end, dateRange.start) + 1);
    const prevEnd = subDays(dateRange.start, 1);
    const prevStart = subDays(prevEnd, spanDays - 1);
    prevStart.setHours(0, 0, 0, 0);
    prevEnd.setHours(23, 59, 59, 999);
    return { start: prevStart, end: prevEnd };
  }, [dateRange, periodPreset, selectedMonth, firstDayOfMonth]);

  const prevMonthExpenses = useMemo(() => {
    const { start, end } = prevMonthDateRange;
    return expenses.filter(e => {
      if (e.isTransfer || isSavingExpense(e, categoryMap)) return false;
      const d = getExpenseDate(e);
      return d >= start && d <= end;
    }).reduce((sum, e) => sum + e.amount, 0);
  }, [expenses, prevMonthDateRange, categoryMap]);

  const prevMonthIncome = useMemo(() => {
    const { start, end } = prevMonthDateRange;
    return income.filter(i => {
      if (i.isTransfer) return false;
      const d = getIncomeDate(i);
      return d >= start && d <= end;
    }).reduce((sum, i) => sum + i.amount, 0);
  }, [income, prevMonthDateRange]);

  const expenseDiff = useMemo(() => 
    prevMonthExpenses > 0 ? ((totalMonthlyExpense - prevMonthExpenses) / prevMonthExpenses) * 100 : 0,
  [totalMonthlyExpense, prevMonthExpenses]);

  const incomeDiff = useMemo(() => 
    prevMonthIncome > 0 ? ((totalMonthlyIncome - prevMonthIncome) / prevMonthIncome) * 100 : 0,
  [totalMonthlyIncome, prevMonthIncome]);

  return (
    <motion.div 
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-5 sm:space-y-6 pb-24 relative text-right w-full font-tajawal"
      dir="rtl"
    >
      {/* 1. Header & Period Filters */}
      <PageHeader
        title="التحليل المالي والإحصائيات"
        subtitle="لوحة مؤشرات تنفيذية ورسوم بيانية ذكية لتتبع صحتك المالية وتدفقاتك"
        action={
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto">
            {/* Quick Period Presets */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800/90 p-1 rounded-2xl border border-slate-200/50 dark:border-slate-700/50 gap-1 overflow-x-auto no-scrollbar max-w-full">
              {PERIOD_PRESETS.map(p => (
                <button
                  key={p.id}
                  onClick={() => handlePresetSelect(p.id)}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0",
                    periodPreset === p.id 
                      ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs" 
                      : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
            
            {/* Month Navigator with Next / Prev Controls */}
            {(periodPreset === 'this_month' || periodPreset === 'last_month' || periodPreset === 'custom') && (
              <div className="flex items-center justify-between sm:justify-start gap-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl px-2 py-1 shadow-xs">
                <button
                  onClick={handleNextMonth}
                  aria-label="الشهر التالي"
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <ChevronRight size={16} />
                </button>

                <div className="relative flex items-center justify-center gap-1.5 px-2">
                  <Calendar size={13} className="text-indigo-500 shrink-0" />
                  <span className="text-xs font-black text-slate-800 dark:text-slate-200 whitespace-nowrap select-none">
                    {displayMonthName}
                  </span>
                  {/* Invisible native month picker overlay for quick jump */}
                  <input
                    type="month"
                    value={selectedMonth}
                    onChange={(e) => {
                      if (e.target.value) {
                        updateSelectedMonth(e.target.value);
                        setPeriodPreset('custom');
                      }
                    }}
                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                    title="اختر شهراً محدداً"
                  />
                </div>

                <button
                  onClick={handlePrevMonth}
                  aria-label="الشهر السابق"
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <ChevronLeft size={16} />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                hapticFeedback('light');
                setIsExportModalOpen(true);
              }}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-xs shadow-emerald-600/20 transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download size={14} />
              <span>تصدير التقرير</span>
            </button>
          </div>
        }
      />

      {/* September to August Date Correction Banner */}
      <SeptemberToAugustBanner />

      {/* Smart Month Advice Banner for Empty / Incomplete Data */}
      <SmartMonthAdviceBanner
        selectedMonth={selectedMonth}
        periodPreset={periodPreset}
        filteredExpensesCount={filteredExpenses.length}
        filteredIncomeCount={filteredIncome.length}
        allExpenses={expenses}
        allIncome={income}
        currency={currency}
        onSelectMonth={(m) => {
          updateSelectedMonth(m);
          setPeriodPreset('custom');
        }}
        onSelectPreset={(preset) => handlePresetSelect(preset)}
      />

      {/* 2. Top "الأهم الآن" Executive Data Center Highlight Card */}
      <AnalyticsHighlightCard
        netBalance={netBalance}
        totalMonthlyIncome={totalMonthlyIncome}
        totalMonthlyExpense={totalMonthlyExpense}
        currency={currency}
        expenseDiff={expenseDiff}
        incomeDiff={incomeDiff}
        prevMonthExpenses={prevMonthExpenses}
        prevMonthIncome={prevMonthIncome}
        categoryData={categoryData}
        insights={insights}
        aiInsights={aiInsights}
        itemVariants={itemVariants}
      />

      {/* 3. Unified Refined Tab Navigation Bar with Full Mobile Horizontal Scroll Support */}
      <motion.div 
        variants={itemVariants} 
        className="w-full max-w-full overflow-x-auto no-scrollbar py-0.5"
      >
        <div className="flex items-center gap-1.5 p-1.5 bg-slate-100/90 dark:bg-slate-800/90 backdrop-blur-xl rounded-2xl border border-slate-200/50 dark:border-slate-700/50 min-w-full sm:min-w-0 sm:max-w-5xl sm:mx-auto">
          {[
            { id: 'overview' as const, label: 'النظرة التنفيذية', icon: Activity },
            { id: 'health' as const, label: 'الصحة والادخار', icon: HeartPulse },
            { id: 'charts' as const, label: 'الرسوم والتدفقات', icon: BarChart3 },
            { id: 'compare' as const, label: 'المقارنة الشهرية', icon: GitCompareArrows },
            { id: 'ai_savings' as const, label: 'مستشار التوفير', icon: Sparkles },
            { id: 'weekly' as const, label: 'الأسبوعية', icon: Calendar }
          ].map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  hapticFeedback('light');
                  setActiveTab(tab.id);
                }}
                className={cn(
                  "flex-1 min-w-[120px] sm:min-w-0 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0",
                  activeTab === tab.id 
                    ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-black" 
                    : "text-slate-500 hover:text-slate-800 dark:text-slate-400 font-semibold"
                )}
              >
                <Icon size={14} className={cn("shrink-0", activeTab === tab.id ? "text-indigo-600 dark:text-indigo-400" : "")} />
                <span>{tab.label}</span>
              </button>
            );
          })}
          <Link
            to="/budget"
            className="hidden md:flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0"
          >
            <Target size={14} className="shrink-0" />
            <span>الميزانية</span>
          </Link>
        </div>
      </motion.div>

      {/* 3. Active Tab Content Panel */}
      <div className="relative min-h-[420px] w-full">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.15 }}
            className="w-full"
          >
            {activeTab === 'overview' && (
              <OverviewSection
                netBalance={netBalance}
                totalMonthlyIncome={totalMonthlyIncome}
                totalMonthlyExpense={totalMonthlyExpense}
                currency={currency}
                filteredExpensesLength={filteredExpenses.length}
                filteredIncomeLength={filteredIncome.length}
                prevMonthExpenses={prevMonthExpenses}
                prevMonthIncome={prevMonthIncome}
                expenseDiff={expenseDiff}
                incomeDiff={incomeDiff}
                averageDailyExpense={averageDailyExpense}
                highestExpenseDay={highestExpenseDay}
                categoryData={categoryData}
                insights={insights}
                aiInsights={aiInsights}
                itemVariants={itemVariants}
                dailyBudget={dailyBudget}
                overBudgetDaysCount={dailyPerformance.overBudgetDays}
                noSpendDaysCount={noSpendDaysCount}
                expenses={expenses}
                income={income}
                categories={categories}
                budgets={budgets}
                goals={goals}
                budget={budget}
                selectedMonth={selectedMonth}
                firstDayOfMonth={firstDayOfMonth}
                onSelectMonth={handleSelectMonthKey}
                onOpenCharts={() => setActiveTab('charts')}
                onOpenCompare={() => setActiveTab('compare')}
                onAddExpense={() => setIsAddModalOpen(true)}
              />
            )}

            {activeTab === 'health' && (
              <HealthSavingsAnalyticsSection
                expenses={expenses}
                income={income}
                categories={categories}
                accounts={accounts}
                budgets={budgets}
                goals={goals}
                debts={debts}
                gamaeyaList={gamaeyaList}
                recurringExpenses={recurringExpenses}
                selectedMonth={selectedMonth}
                firstDayOfMonth={firstDayOfMonth}
                dailyBudget={dailyBudget}
                currency={currency}
              />
            )}

            {activeTab === 'ai_savings' && (
              <motion.div variants={itemVariants} className="w-full">
                <AISavingsAdvisor
                  expenses={expenses}
                  categories={categories}
                  currency={currency}
                  budget={budget || null}
                  dailyBudget={dailyBudget}
                />
              </motion.div>
            )}

            {activeTab === 'charts' && (
              <ChartsSection
                chartSubTab={chartSubTab}
                setChartSubTab={setChartSubTab}
                dailyData={dailyData}
                categoryData={categoryData}
                byTypeTotals={categoryBreakdown.byType}
                incomeSourceData={incomeSourceData}
                totalMonthlyExpense={totalMonthlyExpense}
                totalDedicatedSavings={totalDedicatedSavings}
                totalMonthlyIncome={totalMonthlyIncome}
                dailyBudget={dailyBudget}
                currency={currency}
                width={width}
                expenses={expenses}
                income={income}
                categories={categories}
                budgets={budgets}
                goals={goals}
                budget={budget}
                selectedMonth={selectedMonth}
                firstDayOfMonth={firstDayOfMonth}
                onSelectMonth={handleSelectMonthKey}
                onAddExpense={() => setIsAddModalOpen(true)}
              />
            )}

            {activeTab === 'compare' && (
              <MonthlyComparisonSection
                expenses={expenses}
                income={income}
                categories={categories}
                budgets={budgets}
                goals={goals}
                currency={currency}
                selectedMonth={selectedMonth}
                firstDayOfMonth={firstDayOfMonth}
                onAddExpense={() => setIsAddModalOpen(true)}
              />
            )}


            {activeTab === 'weekly' && (
              <WeeklySection
                expenses={expenses}
                categories={categories}
                currency={currency}
                itemVariants={itemVariants}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <ExportReportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        initialMonth={
          periodPreset === 'last_3_months'
            ? getBudgetMonth(new Date(), firstDayOfMonth || 1)
            : selectedMonth
        }
        initialPeriodType={
          periodPreset === 'last_3_months'
            ? '3m'
            : periodPreset === 'this_year'
            ? 'year'
            : 'month'
        }
      />
    </motion.div>
  );
};

export default Analytics;
