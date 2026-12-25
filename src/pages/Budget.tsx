import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ChartPie,
  Save,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  Sliders,
  BellRing,
  BellOff,
  AlertTriangle,
  RotateCcw,
  CheckCircle2,
  Smartphone,
  Layers,
  Copy,
  ArrowLeftRight,
} from 'lucide-react';
import { useAppContext } from '../store/AppContext';
import BudgetAlertBanner from '../components/BudgetAlertBanner';
import BudgetRebalanceModal from '../components/budget/BudgetRebalanceModal';
import BudgetCategoryCharts from '../components/budget/BudgetCategoryCharts';
import toast from 'react-hot-toast';
import { showUndoToast } from '../utils/undoToast';
import { formatCurrency, hapticFeedback, getBudgetMonth, getBudgetRange, safeParseISO, cn } from '../utils';
import { parseISO, format, subMonths } from 'date-fns';
import { ar } from 'date-fns/locale';
import {
  BUDGET_ALERT_THRESHOLD_OPTIONS,
  BrowserNotificationPermission,
  CategoryBudgetAlertSettings,
  clearDismissedCategoryAlerts,
  evaluateCategoryBudgetAlerts,
  getBrowserNotificationPermission,
  getCategoryBudgetAlertSettings,
  getDismissedCategoryAlerts,
  requestBrowserNotificationPermission,
  saveCategoryBudgetAlertSettings,
  subscribeBudgetAlertSettings,
  subscribeDismissedCategoryAlerts,
} from '../utils/budgetAlerts';

export const Budget: React.FC = () => {
  const location = useLocation();
  const { budgets, setBudget, expenses, categories, currency, firstDayOfMonth, rollingBudgetEnabled, hideBalances } = useAppContext();

  const initialMonth = useMemo(() => {
    const param = new URLSearchParams(location.search).get('month');
    if (param && /^\d{4}-\d{2}$/.test(param)) return param;
    return getBudgetMonth(new Date(), firstDayOfMonth || 1);
  }, [location.search, firstDayOfMonth]);

  const [selectedMonth, setSelectedMonth] = useState(() => initialMonth);

  useEffect(() => {
    const param = new URLSearchParams(location.search).get('month');
    if (param && /^\d{4}-\d{2}$/.test(param)) {
      setSelectedMonth(param);
    }
  }, [location.search]);
  const [focusedCategoryId, setFocusedCategoryId] = useState<string | null>(null);
  const [isRebalanceOpen, setIsRebalanceOpen] = useState(false);
  const [alertSettings, setAlertSettings] = useState<CategoryBudgetAlertSettings>(() =>
    getCategoryBudgetAlertSettings()
  );
  const [dismissedCatAlerts, setDismissedCatAlerts] = useState<Record<string, number>>(() =>
    getDismissedCategoryAlerts()
  );
  const [browserPermission, setBrowserPermission] = useState<BrowserNotificationPermission>(() =>
    getBrowserNotificationPermission()
  );

  useEffect(() => {
    const unsubSettings = subscribeBudgetAlertSettings(setAlertSettings);
    const unsubDismissed = subscribeDismissedCategoryAlerts(setDismissedCatAlerts);
    return () => {
      unsubSettings();
      unsubDismissed();
    };
  }, []);

  const focusCategory = useCallback((catId: string) => {
    setFocusedCategoryId(catId);
    const el = document.getElementById(`budget-cat-${catId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    window.setTimeout(() => {
      setFocusedCategoryId((prev) => (prev === catId ? null : prev));
    }, 2600);
  }, []);

  // Scroll to focused category when navigated from a notification toast/bell/dashboard card
  useEffect(() => {
    const state = location.state as { focusCategoryId?: string } | null;
    if (state?.focusCategoryId) {
      const timer = window.setTimeout(() => focusCategory(state.focusCategoryId!), 120);
      return () => window.clearTimeout(timer);
    }
  }, [location.state, focusCategory]);

  const budget = useMemo(() => {
    return (budgets || []).find((b) => b.month === selectedMonth) || {
      id: 'b-' + selectedMonth,
      month: selectedMonth,
      amount: 1500,
      totalLimit: 1500,
      dailyLimit: 50,
      categoryBudgets: {},
    };
  }, [budgets, selectedMonth]);

  const [totalLimit, setTotalLimit] = useState((budget.amount || budget.totalLimit || 1500).toString());
  const [categoryBudgets, setCategoryBudgets] = useState<Record<string, number>>(budget.categoryBudgets || {});

  useEffect(() => {
    const current = (budgets || []).find((b) => b.month === selectedMonth);
    const amt = current?.amount || current?.totalLimit || 1500;
    setTotalLimit(amt.toString());
    setCategoryBudgets(current?.categoryBudgets || {});
  }, [selectedMonth, budgets]);

  const displayMonthName = useMemo(() => {
    try {
      return format(parseISO(`${selectedMonth}-01`), 'MMMM yyyy', { locale: ar });
    } catch {
      return selectedMonth;
    }
  }, [selectedMonth]);

  const hasSavedBudgetForMonth = useMemo(
    () => (budgets || []).some((b) => b.month === selectedMonth),
    [budgets, selectedMonth]
  );

  const sourceBudgetToCopy = useMemo(() => {
    if (!budgets || budgets.length === 0) return null;
    let exactPrevMonth = '';
    try {
      exactPrevMonth = format(subMonths(parseISO(`${selectedMonth}-01`), 1), 'yyyy-MM');
    } catch {
      return null;
    }
    const exactMatch = budgets.find((b) => b.month === exactPrevMonth);
    const chosen =
      exactMatch ||
      [...budgets]
        .filter((b) => b.month < selectedMonth)
        .sort((a, b) => b.month.localeCompare(a.month))[0] ||
      null;
    if (!chosen) return null;
    let label = chosen.month;
    try {
      label = format(parseISO(`${chosen.month}-01`), 'MMMM yyyy', { locale: ar });
    } catch {}
    return { budget: chosen, label, isExactPrevious: chosen.month === exactPrevMonth };
  }, [budgets, selectedMonth]);

  const { start: monthStart, end: monthEnd } = useMemo(() => {
    return getBudgetRange(selectedMonth, firstDayOfMonth || 1);
  }, [selectedMonth, firstDayOfMonth]);

  const monthExpenses = useMemo(() => {
    return (expenses || []).filter((e) => {
      if (e.isTransfer) return false;
      const d =
        e.parsedDate instanceof Date && !isNaN(e.parsedDate.getTime())
          ? e.parsedDate
          : safeParseISO(e.date);
      return d >= monthStart && d <= monthEnd;
    });
  }, [expenses, monthStart, monthEnd]);

  const totalSpent = useMemo(() => monthExpenses.reduce((sum, e) => sum + e.amount, 0), [monthExpenses]);
  const budgetLimitNum = parseFloat(totalLimit) || 1500;
  const remainingBudget = budgetLimitNum - totalSpent;
  const rawSpendPercentage = budgetLimitNum > 0 ? (totalSpent / budgetLimitNum) * 100 : 0;
  const spendPercentage = Math.round(rawSpendPercentage);
  const spendBarWidth = Math.min(100, Math.max(0, rawSpendPercentage));

  const categorySpentMap = useMemo(() => {
    return monthExpenses.reduce((acc, e) => {
      acc[e.categoryId] = (acc[e.categoryId] || 0) + e.amount;
      return acc;
    }, {} as Record<string, number>);
  }, [monthExpenses]);

  const activeCategoryAlerts = useMemo(
    () =>
      evaluateCategoryBudgetAlerts({
        expenses,
        budgets,
        categories,
        firstDayOfMonth: firstDayOfMonth || 1,
        currency,
        settings: alertSettings,
        overrideMonth: selectedMonth,
        rollingBudgetEnabled,
        ignoreEnabledFlag: true,
      }),
    [expenses, budgets, categories, firstDayOfMonth, currency, alertSettings, selectedMonth, rollingBudgetEnabled]
  );

  const dismissedCountForMonth = useMemo(
    () => activeCategoryAlerts.filter((a) => !!dismissedCatAlerts[a.id]).length,
    [activeCategoryAlerts, dismissedCatAlerts]
  );

  const handleCategoryBudgetChange = (catId: string, value: string) => {
    const num = parseFloat(value) || 0;
    setCategoryBudgets((prev) => ({
      ...prev,
      [catId]: num,
    }));
  };

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const limit = parseFloat(totalLimit);
    if (isNaN(limit) || limit <= 0) {
      toast.error('الرجاء إدخال حد ميزانية صحيح');
      return;
    }

    await setBudget({
      ...budget,
      id: budget.id || 'b-' + selectedMonth,
      month: selectedMonth,
      amount: limit,
      totalLimit: limit,
      dailyLimit: Number((limit / 30).toFixed(3)),
      categoryBudgets,
    });
    hapticFeedback('success');
  };

  const applyTemplate = (type: 'balanced' | 'family' | 'economy') => {
    hapticFeedback('light');
    let limit = 1500;
    const catMap: Record<string, number> = {};

    if (type === 'balanced') {
      limit = 1500;
      categories.forEach((c) => {
        if (c.type === 'need') catMap[c.id] = 200;
        else if (c.type === 'saving') catMap[c.id] = 150;
        else catMap[c.id] = 100;
      });
    } else if (type === 'family') {
      limit = 2200;
      categories.forEach((c) => {
        if (c.name.includes('القفة') || c.name.includes('الطعام')) catMap[c.id] = 600;
        else if (c.name.includes('الرضيع')) catMap[c.id] = 350;
        else if (c.name.includes('الفواتير')) catMap[c.id] = 250;
        else catMap[c.id] = 150;
      });
    } else {
      limit = 1000;
      categories.forEach((c) => {
        catMap[c.id] = 120;
      });
    }

    setTotalLimit(limit.toString());
    setCategoryBudgets(catMap);
    toast.success('تم تطبيق قالب الميزانية — اضغط حفظ لتفعيله');
  };

  const handleCopyPreviousMonth = () => {
    if (!sourceBudgetToCopy) return;
    hapticFeedback('medium');
    const { budget: src, label } = sourceBudgetToCopy;
    const copiedTotal = src.amount || src.totalLimit || 1500;
    const activeIds = new Set(categories.map((c) => c.id));
    const copiedCats: Record<string, number> = {};
    Object.entries(src.categoryBudgets || {}).forEach(([catId, val]) => {
      if (activeIds.has(catId) && typeof val === 'number' && val > 0) {
        copiedCats[catId] = val;
      }
    });
    setTotalLimit(copiedTotal.toString());
    setCategoryBudgets(copiedCats);
    toast.success(`تم نسخ ميزانية ${label} — اضغط حفظ لتفعيلها`);
  };

  const handleApplyRebalance = async (fromCatId: string, toCatId: string, amount: number) => {
    const round3 = (n: number) => Math.max(0, Math.round(n * 1000) / 1000);
    const prevCategoryBudgets = { ...categoryBudgets };
    const fromPrev = prevCategoryBudgets[fromCatId] || 0;
    const toPrev = prevCategoryBudgets[toCatId] || 0;
    const nextCategoryBudgets: Record<string, number> = {
      ...prevCategoryBudgets,
      [fromCatId]: round3(fromPrev - amount),
      [toCatId]: round3(toPrev + amount),
    };

    const limitNum = parseFloat(totalLimit);
    const validLimit = !isNaN(limitNum) && limitNum > 0 ? limitNum : budget.amount || budget.totalLimit || 1500;
    const baseBudgetPayload = {
      ...budget,
      id: budget.id || 'b-' + selectedMonth,
      month: selectedMonth,
      amount: validLimit,
      totalLimit: validLimit,
      dailyLimit: Number((validLimit / 30).toFixed(3)),
    };

    setCategoryBudgets(nextCategoryBudgets);
    await setBudget({
      ...baseBudgetPayload,
      categoryBudgets: nextCategoryBudgets,
    });
    hapticFeedback('success');

    const fromName = categories.find((c) => c.id === fromCatId)?.name || 'فئة';
    const toName = categories.find((c) => c.id === toCatId)?.name || 'فئة';
    showUndoToast(
      `تم نقل ${formatCurrency(amount, currency)} من "${fromName}" إلى "${toName}"`,
      async () => {
        setCategoryBudgets(prevCategoryBudgets);
        await setBudget({
          ...baseBudgetPayload,
          categoryBudgets: prevCategoryBudgets,
        });
      }
    );
  };

  const handleBrowserNotificationAction = async () => {
    if (browserPermission === 'default') {
      const perm = await requestBrowserNotificationPermission();
      setBrowserPermission(perm);
      if (perm === 'granted') {
        saveCategoryBudgetAlertSettings({ browserNotifications: true });
        toast.success('تم تفعيل إشعارات الجهاز بنجاح');
      } else if (perm === 'denied') {
        toast.error('تم حظر الإشعارات من إعدادات المتصفح');
      }
      return;
    }
    if (browserPermission === 'granted') {
      const next = saveCategoryBudgetAlertSettings({
        browserNotifications: !alertSettings.browserNotifications,
      });
      toast.success(next.browserNotifications ? 'تم تفعيل إشعارات الجهاز' : 'تم إيقاف إشعارات الجهاز');
    }
  };

  const threshold = alertSettings.thresholdPercent || 80;
  const exceededCount = activeCategoryAlerts.filter((a) => a.severity === 'exceeded').length;
  const warningCount = activeCategoryAlerts.filter((a) => a.severity === 'warning').length;

  return (
    <div className="space-y-4 sm:space-y-6 font-tajawal max-w-4xl mx-auto pb-20 sm:pb-24" dir="rtl">
      {/* Page Header with Month Navigator */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5 bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <ChartPie size={22} />
          </div>
          <div>
            <h2 className="text-base sm:text-lg md:text-xl font-black text-slate-900 dark:text-white">
              إدارة الميزانية الذكية والأقسام
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-400 font-semibold mt-0.5">
              خطط لنفقاتك الشهرية وتلقَّ تنبيهات تلقائية عند اقتراب سقف أي فئة
            </p>
          </div>
        </div>

        {/* Month Selector, Setup Page, Copy Previous & Categories shortcut */}
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Link
            to={`/budget/setup?month=${selectedMonth}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white border border-indigo-600 text-xs font-black transition-all shadow-sm shadow-indigo-600/20"
            title="فتح الصفحة المخصصة لضبط الميزانية الشهرية وتوزيعها على الفئات"
          >
            <Sliders size={14} />
            <span>ضبط وتوزيع الميزانية</span>
          </Link>
          {sourceBudgetToCopy && (
            <button
              type="button"
              onClick={handleCopyPreviousMonth}
              title={`نسخ حدود الميزانية والأقسام من ${sourceBudgetToCopy.label}`}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl border text-xs font-black transition-all cursor-pointer active:scale-95',
                !hasSavedBudgetForMonth
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600 shadow-sm shadow-emerald-600/20'
                  : 'bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70'
              )}
            >
              <Copy size={14} />
              <span>
                {sourceBudgetToCopy.isExactPrevious
                  ? 'نسخ الشهر السابق'
                  : `نسخ ${sourceBudgetToCopy.label}`}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              hapticFeedback('light');
              setIsRebalanceOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-slate-100 hover:bg-emerald-50 dark:bg-slate-800 dark:hover:bg-emerald-950/40 text-slate-700 hover:text-emerald-700 dark:text-slate-200 dark:hover:text-emerald-300 border border-slate-200/60 dark:border-slate-700/60 text-xs font-bold transition-colors cursor-pointer"
            title="نقل مبلغ متبقٍ من فئة إلى فئة أخرى"
          >
            <ArrowLeftRight size={14} />
            <span>نقل ميزانية</span>
          </button>
          <Link
            to="/categories"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-slate-100 hover:bg-emerald-50 dark:bg-slate-800 dark:hover:bg-emerald-950/40 text-slate-700 hover:text-emerald-700 dark:text-slate-200 dark:hover:text-emerald-300 border border-slate-200/60 dark:border-slate-700/60 text-xs font-bold transition-colors"
            title="إضافة أو تعديل فئات المصاريف"
          >
            <Layers size={14} />
            <span>الفئات</span>
          </Link>
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl border border-slate-200/50 dark:border-slate-700/50">
            <button
              type="button"
              aria-label="الشهر السابق"
              onClick={() => {
                hapticFeedback('light');
                try {
                  const prev = subMonths(parseISO(`${selectedMonth}-01`), 1);
                  setSelectedMonth(format(prev, 'yyyy-MM'));
                } catch {}
              }}
              className="p-1.5 rounded-xl text-slate-500 hover:bg-white dark:hover:bg-slate-700 transition-all cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>

            <span className="text-xs font-black px-3 text-slate-900 dark:text-white whitespace-nowrap">
              {displayMonthName}
            </span>

            <button
              type="button"
              aria-label="الشهر التالي"
              onClick={() => {
                hapticFeedback('light');
                try {
                  const next = subMonths(parseISO(`${selectedMonth}-01`), -1);
                  setSelectedMonth(format(next, 'yyyy-MM'));
                } catch {}
              }}
              className="p-1.5 rounded-xl text-slate-500 hover:bg-white dark:hover:bg-slate-700 transition-all cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>
          </div>
        </div>
      </div>

      <BudgetAlertBanner selectedMonth={selectedMonth} onSelectCategory={focusCategory} />

      {/* Executive Budget Health Overview Card */}
      <div className="bg-gradient-to-br from-indigo-950 via-indigo-900 to-slate-900 text-white p-5 md:p-8 rounded-3xl shadow-xl relative overflow-hidden space-y-4 sm:space-y-6">
        <div className="absolute top-0 right-0 w-72 h-72 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <span className="text-xs text-indigo-300 font-bold block">ملخص ميزانية الشهر</span>
            <h3 className="text-2xl sm:text-3xl font-black font-mono mt-0.5">
              {formatCurrency(totalSpent, currency)}{' '}
              <strong className="text-slate-400 font-normal text-lg">/ {formatCurrency(budgetLimitNum, currency)}</strong>
            </h3>
          </div>

          <div
            className={cn(
              'px-3.5 py-1.5 rounded-xl text-xs font-black border flex items-center gap-1.5 font-mono',
              rawSpendPercentage >= 100
                ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                : rawSpendPercentage >= threshold
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
            )}
          >
            <span>معدل الاستهلاك: {spendPercentage}%</span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-2 relative z-10">
          <div className="h-3 w-full bg-white/10 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${spendBarWidth}%` }}
              transition={{ duration: 0.6 }}
              className={cn(
                'h-full rounded-full',
                rawSpendPercentage >= 100
                  ? 'bg-rose-500'
                  : rawSpendPercentage >= threshold
                  ? 'bg-amber-500'
                  : 'bg-emerald-500'
              )}
            />
          </div>
          <div className="flex flex-wrap justify-between gap-2 text-xs font-bold text-slate-300 font-mono">
            <span>
              {remainingBudget >= 0 ? 'المتبقي الآمن:' : 'مقدار التجاوز:'}{' '}
              <strong className={remainingBudget >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                {formatCurrency(Math.abs(remainingBudget), currency)}
              </strong>
            </span>
            <span>الحد اليومي المتاح: {formatCurrency(budgetLimitNum / 30, currency)}/يوم</span>
          </div>
        </div>
      </div>

      {/* Interactive Recharts Category Spending Share & Cap Usage Analysis */}
      <BudgetCategoryCharts
        categories={categories}
        categorySpentMap={categorySpentMap}
        categoryBudgets={categoryBudgets}
        totalSpent={totalSpent}
        currency={currency}
        thresholdPercent={threshold}
        hideBalances={hideBalances}
        monthLabel={displayMonthName}
        onSelectCategory={focusCategory}
      />

      {/* Automatic Category Budget Alerts Settings Card */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={cn(
                'w-9 h-9 rounded-xl flex items-center justify-center shrink-0',
                alertSettings.enabled
                  ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
              )}
            >
              {alertSettings.enabled ? <BellRing size={18} /> : <BellOff size={18} />}
            </div>
            <div>
              <h4 className="text-xs font-black text-slate-900 dark:text-white">
                إعدادات التنبيه التلقائي للفئات
              </h4>
              <p className="text-[11px] text-slate-400 font-semibold">
                إشعار فوري عند وصول أي فئة إنفاق إلى النسبة المحددة أو تجاوزها السقف
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {exceededCount > 0 && (
              <span className="text-[10px] font-black px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900">
                {exceededCount} تجاوز السقف
              </span>
            )}
            {warningCount > 0 && (
              <span className="text-[10px] font-black px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900">
                {warningCount} فوق {threshold}%
              </span>
            )}
            {exceededCount === 0 && warningCount === 0 && (
              <span className="text-[10px] font-black px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900 inline-flex items-center gap-1">
                <CheckCircle2 size={11} />
                <span>الفئات ضمن السقف</span>
              </span>
            )}

            <button
              type="button"
              role="switch"
              aria-checked={alertSettings.enabled}
              aria-label="تفعيل التنبيهات التلقائية للفئات"
              onClick={() => {
                const next = saveCategoryBudgetAlertSettings({ enabled: !alertSettings.enabled });
                toast.success(
                  next.enabled
                    ? `تم تفعيل التنبيه التلقائي عند ${next.thresholdPercent}%`
                    : 'تم إيقاف التنبيهات التلقائية للفئات'
                );
              }}
              className={cn(
                'relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer shrink-0',
                alertSettings.enabled ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
              )}
            >
              <span
                className={cn(
                  'inline-block h-4.5 w-4.5 rounded-full bg-white shadow-xs transition-transform',
                  alertSettings.enabled ? '-translate-x-5.5' : '-translate-x-1'
                )}
              />
            </button>
          </div>
        </div>

        {alertSettings.enabled && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">نسبة التنبيه:</span>
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                {BUDGET_ALERT_THRESHOLD_OPTIONS.map((opt) => {
                  const active = threshold === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        hapticFeedback('light');
                        saveCategoryBudgetAlertSettings({ thresholdPercent: opt });
                      }}
                      className={cn(
                        'px-2.5 py-1 rounded-lg text-[11px] font-black font-mono transition-all cursor-pointer',
                        active
                          ? 'bg-amber-500 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
                      )}
                    >
                      {opt}%
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() =>
                  saveCategoryBudgetAlertSettings({ toastAlerts: !alertSettings.toastAlerts })
                }
                className={cn(
                  'px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer',
                  alertSettings.toastAlerts
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700'
                )}
              >
                {alertSettings.toastAlerts ? 'تنبيه داخل التطبيق: مفعّل' : 'تنبيه داخل التطبيق: متوقف'}
              </button>

              {browserPermission !== 'unsupported' && (
                <button
                  type="button"
                  disabled={browserPermission === 'denied'}
                  onClick={handleBrowserNotificationAction}
                  className={cn(
                    'px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors inline-flex items-center gap-1',
                    browserPermission === 'denied'
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700 cursor-not-allowed'
                      : browserPermission === 'granted' && alertSettings.browserNotifications
                      ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800 cursor-pointer'
                      : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800 cursor-pointer'
                  )}
                >
                  <Smartphone size={12} />
                  <span>
                    {browserPermission === 'denied'
                      ? 'إشعار الجهاز محظور'
                      : browserPermission === 'default'
                      ? 'تفعيل إشعار الجهاز'
                      : alertSettings.browserNotifications
                      ? 'إشعار الجهاز: مفعّل'
                      : 'إشعار الجهاز: متوقف'}
                  </span>
                </button>
              )}

              {dismissedCountForMonth > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    clearDismissedCategoryAlerts();
                    toast.success('تمت إعادة إظهار التنبيهات المخفية');
                  }}
                  className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer inline-flex items-center gap-1"
                >
                  <RotateCcw size={12} />
                  <span>إظهار المخفية ({dismissedCountForMonth})</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Quick Smart Templates */}
      <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-indigo-500" />
            <h4 className="text-xs font-black text-slate-900 dark:text-white">قوالب ميزانية جاهزة سريعة</h4>
          </div>
          {sourceBudgetToCopy && (
            <button
              type="button"
              onClick={handleCopyPreviousMonth}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60 text-[11px] font-black transition-colors cursor-pointer"
            >
              <Copy size={12} />
              <span>
                نسخ من {sourceBudgetToCopy.label} ({formatCurrency(sourceBudgetToCopy.budget.amount || sourceBudgetToCopy.budget.totalLimit || 0, currency)})
              </span>
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => applyTemplate('economy')}
            className="p-3 sm:p-3.5 bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60 rounded-2xl text-right transition-all cursor-pointer"
          >
            <span className="text-xs font-black text-slate-900 dark:text-white block">قالب اقتصادي مبسط</span>
            <span className="text-[10px] text-slate-400 font-semibold block mt-0.5">ميزانية 1,000 {currency}</span>
          </button>

          <button
            type="button"
            onClick={() => applyTemplate('balanced')}
            className="p-3 sm:p-3.5 bg-indigo-50/50 dark:bg-indigo-950/30 hover:bg-indigo-50 border border-indigo-200/60 dark:border-indigo-900/40 rounded-2xl text-right transition-all cursor-pointer"
          >
            <span className="text-xs font-black text-indigo-900 dark:text-indigo-300 block">قالب متوازن</span>
            <span className="text-[10px] text-indigo-500 font-semibold block mt-0.5">ميزانية 1,500 {currency}</span>
          </button>

          <button
            type="button"
            onClick={() => applyTemplate('family')}
            className="p-3 sm:p-3.5 bg-emerald-50/50 dark:bg-emerald-950/30 hover:bg-emerald-50 border border-emerald-200/60 dark:border-emerald-900/40 rounded-2xl text-right transition-all cursor-pointer"
          >
            <span className="text-xs font-black text-emerald-900 dark:text-emerald-300 block">قالب شامل</span>
            <span className="text-[10px] text-emerald-600 font-semibold block mt-0.5">ميزانية 2,200 {currency}</span>
          </button>
        </div>
      </div>

      {/* Main Form: Total Limit & Category Allocations */}
      <form
        onSubmit={handleSaveBudget}
        className="bg-white dark:bg-slate-900 p-4 sm:p-6 md:p-8 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-5 sm:space-y-6"
      >
        <div>
          <label className="block text-xs font-black text-slate-800 dark:text-slate-200 mb-2">
            الحد الأقصى الإجمالي للميزانية الشهرية ({currency})
          </label>
          <input
            type="number"
            step="any"
            value={totalLimit}
            onChange={(e) => setTotalLimit(e.target.value)}
            placeholder="1500"
            className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl text-xl font-black text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500 font-mono"
            required
          />
        </div>

        {/* Category Specific Budgets */}
        <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Sliders size={16} className="text-emerald-500" />
              <span>تخصيص الميزانية حسب أقسام المصاريف</span>
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  hapticFeedback('light');
                  setIsRebalanceOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60 text-[11px] font-black transition-colors cursor-pointer"
              >
                <ArrowLeftRight size={12} />
                <span>إعادة توزيع بين الفئات</span>
              </button>
              <span className="hidden sm:inline text-[11px] text-slate-400 font-bold">
                {alertSettings.enabled
                  ? `تنبيه عند ${threshold}% و100%`
                  : 'اختياري لدقة التتبع'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {categories.map((cat) => {
              const spent = categorySpentMap[cat.id] || 0;
              const catLimit = categoryBudgets[cat.id] || 0;
              const rawPct = catLimit > 0 ? (spent / catLimit) * 100 : 0;
              const barPct = Math.min(100, Math.max(0, rawPct));
              const displayPct = Math.round(rawPct);
              const isSaving = cat.type === 'saving';
              const isExceeded = !isSaving && catLimit > 0 && rawPct >= 100;
              const isWarning = !isSaving && catLimit > 0 && rawPct >= threshold && rawPct < 100;
              const isFocused = focusedCategoryId === cat.id;
              const diff = catLimit - spent;

              return (
                <div
                  key={cat.id}
                  id={`budget-cat-${cat.id}`}
                  className={cn(
                    'p-4 rounded-2xl border space-y-2.5 transition-all',
                    isExceeded
                      ? 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-300 dark:border-rose-800/80'
                      : isWarning
                      ? 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800/80'
                      : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200/60 dark:border-slate-700/60',
                    isFocused && 'ring-2 ring-offset-2 ring-amber-500 dark:ring-offset-slate-900'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                      <span className="text-xs font-black text-slate-800 dark:text-slate-200 truncate">
                        {cat.name}
                      </span>
                      {isExceeded && (
                        <span className="inline-flex items-center gap-0.5 text-[9px] font-black px-1.5 py-0.5 rounded-full bg-rose-500 text-white shrink-0">
                          <AlertTriangle size={9} />
                          <span>تجاوز السقف</span>
                        </span>
                      )}
                      {isWarning && (
                        <span className="inline-flex items-center gap-0.5 text-[9px] font-black px-1.5 py-0.5 rounded-full bg-amber-500 text-white shrink-0">
                          <BellRing size={9} />
                          <span>تجاوز {threshold}%</span>
                        </span>
                      )}
                      {isSaving && catLimit > 0 && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 shrink-0">
                          هدف ادخار
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 font-mono shrink-0">
                      صرف: {formatCurrency(spent, currency)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      step="any"
                      min="0"
                      placeholder="السقف المخصص..."
                      value={categoryBudgets[cat.id] || ''}
                      onChange={(e) => handleCategoryBudgetChange(cat.id, e.target.value)}
                      className="flex-1 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-black text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500"
                    />
                    <span className="text-[11px] text-slate-400 font-bold">{currency}</span>
                  </div>

                  {catLimit > 0 && (
                    <div className="space-y-1 pt-0.5">
                      <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div
                          className={cn(
                            'h-full rounded-full transition-all duration-300',
                            isSaving
                              ? 'bg-emerald-500'
                              : isExceeded
                              ? 'bg-rose-500'
                              : isWarning
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                          )}
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] font-bold">
                        <span
                          className={cn(
                            'font-mono',
                            isSaving
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : isExceeded
                              ? 'text-rose-600 dark:text-rose-400'
                              : isWarning
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-slate-500 dark:text-slate-400'
                          )}
                        >
                          {diff >= 0
                            ? `متبقي: ${formatCurrency(diff, currency)}`
                            : isSaving
                            ? `فوق الهدف: +${formatCurrency(Math.abs(diff), currency)}`
                            : `زيادة: ${formatCurrency(Math.abs(diff), currency)}`}
                        </span>
                        <span
                          className={cn(
                            'font-mono font-black',
                            isSaving
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : isExceeded
                              ? 'text-rose-600 dark:text-rose-400'
                              : isWarning
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-slate-600 dark:text-slate-300'
                          )}
                        >
                          {displayPct}%
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          className="w-full py-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black rounded-2xl shadow-lg shadow-emerald-600/25 transition-all flex items-center justify-center gap-2 cursor-pointer text-sm"
        >
          <Save size={18} />
          <span>حفظ الميزانية وتحديث التنبيهات الذكية</span>
        </button>
      </form>

      <BudgetRebalanceModal
        isOpen={isRebalanceOpen}
        onClose={() => setIsRebalanceOpen(false)}
        categories={categories}
        categoryBudgets={categoryBudgets}
        categorySpentMap={categorySpentMap}
        currency={currency}
        onApplyRebalance={handleApplyRebalance}
      />
    </div>
  );
};

export default Budget;
