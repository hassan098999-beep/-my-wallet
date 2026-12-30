import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  BellOff,
  BellRing,
  X,
  Zap,
  AlertTriangle,
  BarChart3,
  CheckCheck,
  Wallet,
  ChevronLeft,
} from 'lucide-react';
import { useAppContext } from '../store/AppContext';
import { useBudgetStatus } from '../hooks/useBudgetStatus';
import { motion, AnimatePresence } from 'motion/react';
import { cn, formatCurrency, hapticFeedback, safeStorage } from '../utils';
import { notifyPaceAlertIfAppropriate } from '../utils/paceAnalysis';
import {
  BrowserNotificationPermission,
  CategoryBudgetAlert,
  CategoryBudgetAlertSettings,
  dismissCategoryAlert,
  evaluateCategoryBudgetAlerts,
  getBrowserNotificationPermission,
  getCategoryBudgetAlertSettings,
  getDismissedCategoryAlerts,
  requestBrowserNotificationPermission,
  saveCategoryBudgetAlertSettings,
  subscribeBudgetAlertSettings,
  subscribeDismissedCategoryAlerts,
} from '../utils/budgetAlerts';
import { DynamicIcon } from './DynamicIcon';
import toast from 'react-hot-toast';

const DISMISSED_BELL_KEY = 'masarifi_dismissed_bell_alerts';

const getDismissedBellToday = (): string[] => {
  try {
    const raw = safeStorage.getItem(DISMISSED_BELL_KEY);
    if (!raw) return [];
    const parsed: Record<string, string> = JSON.parse(raw);
    const todayStr = new Date().toISOString().split('T')[0];
    return Object.entries(parsed)
      .filter(([, dateStr]) => dateStr === todayStr)
      .map(([id]) => id);
  } catch {
    return [];
  }
};

const saveDismissedBellToday = (id: string) => {
  try {
    const raw = safeStorage.getItem(DISMISSED_BELL_KEY);
    const parsed: Record<string, string> = raw ? JSON.parse(raw) : {};
    const todayStr = new Date().toISOString().split('T')[0];
    parsed[id] = todayStr;
    safeStorage.setItem(DISMISSED_BELL_KEY, JSON.stringify(parsed));
  } catch (err) {
    console.warn('Failed to save dismissed bell item:', err);
  }
};

interface BellNotificationItem {
  id: string;
  message: string;
  type: 'budget' | 'unusual_expense' | 'achievement' | 'pace_warning' | 'debt_due' | 'category_threshold';
  createdAt: string;
  categoryId?: string;
  debtId?: string;
  categoryAlert?: CategoryBudgetAlert;
}

const NotificationBell = () => {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const {
    notifications,
    removeNotification,
    recurringExpenses,
    expenses,
    budgets,
    income,
    currency,
    categories,
    firstDayOfMonth,
    rollingBudgetEnabled,
  } = useAppContext();
  const { overallPercentage, totalSpent, globalBudgetNum, categoryPaces } = useBudgetStatus();

  const [isOpen, setIsOpen] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<string[]>(() => getDismissedBellToday());
  const [dismissedCatAlerts, setDismissedCatAlerts] = useState<Record<string, number>>(() =>
    getDismissedCategoryAlerts()
  );
  const [alertSettings, setAlertSettings] = useState<CategoryBudgetAlertSettings>(() =>
    getCategoryBudgetAlertSettings()
  );
  const [browserPermission, setBrowserPermission] = useState<BrowserNotificationPermission>(() =>
    getBrowserNotificationPermission()
  );
  const [recurringSettingsVersion, setRecurringSettingsVersion] = useState(0);

  useEffect(() => {
    const unsubSettings = subscribeBudgetAlertSettings(setAlertSettings);
    const unsubDismissed = subscribeDismissedCategoryAlerts(setDismissedCatAlerts);
    const handleRecurringChange = () => setRecurringSettingsVersion((v) => v + 1);
    window.addEventListener('masarifi:recurringSettingsChanged', handleRecurringChange);
    return () => {
      unsubSettings();
      unsubDismissed();
      window.removeEventListener('masarifi:recurringSettingsChanged', handleRecurringChange);
    };
  }, []);

  // Close dropdown on outside click or Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // 1. Category budget threshold alerts (default >= 80%, critical >= 100%)
  const categoryThresholdAlerts = useMemo<CategoryBudgetAlert[]>(() => {
    return evaluateCategoryBudgetAlerts({
      expenses,
      budgets,
      categories,
      firstDayOfMonth: firstDayOfMonth || 1,
      currency,
      settings: alertSettings,
      rollingBudgetEnabled,
    });
  }, [expenses, budgets, categories, firstDayOfMonth, currency, alertSettings, rollingBudgetEnabled]);

  const thresholdCategoryIds = useMemo(
    () => new Set(categoryThresholdAlerts.map((a) => a.categoryId)),
    [categoryThresholdAlerts]
  );

  const categoryThresholdItems = useMemo<BellNotificationItem[]>(() => {
    return categoryThresholdAlerts
      .filter((a) => !dismissedCatAlerts[a.id])
      .map((alert) => ({
        id: `virtual-cat-threshold-${alert.id}`,
        message: alert.message,
        type: 'category_threshold',
        createdAt: new Date().toISOString(),
        categoryId: alert.categoryId,
        categoryAlert: alert,
      }));
  }, [categoryThresholdAlerts, dismissedCatAlerts]);

  // 2. Smart Daily Spending Pace Alerts (deduplicated against threshold alerts & excluding savings)
  const paceAlerts = useMemo<BellNotificationItem[]>(() => {
    if (!categoryPaces || categoryPaces.length === 0) return [];

    return categoryPaces
      .filter((p) => {
        if (p.status !== 'critical' && p.status !== 'warning' && p.status !== 'exceeded') return false;
        if (thresholdCategoryIds.has(p.categoryId)) return false;
        const cat = (categories || []).find((c) => c.id === p.categoryId);
        if (cat?.type === 'saving') return false;
        return true;
      })
      .map((p) => ({
        id: `virtual-pace-${p.categoryId}-${p.status}`,
        message: `${p.alertTitle}: ${p.alertMessage}`,
        type: 'pace_warning' as const,
        createdAt: new Date().toISOString(),
        categoryId: p.categoryId,
      }));
  }, [categoryPaces, thresholdCategoryIds, categories]);

  // Trigger browser push notifications for pace items only when not already covered by threshold alerts
  useEffect(() => {
    if (!categoryPaces || categoryPaces.length === 0) return;
    categoryPaces.forEach((p) => {
      if (thresholdCategoryIds.has(p.categoryId)) return;
      const cat = (categories || []).find((c) => c.id === p.categoryId);
      if (cat?.type === 'saving') return;
      if (p.status === 'critical' || p.status === 'warning' || p.status === 'exceeded') {
        notifyPaceAlertIfAppropriate(p, currency);
      }
    });
  }, [categoryPaces, thresholdCategoryIds, categories, currency]);

  // 3. Overall budget limit warning (uses thresholdPercent default 80%)
  const budgetAlert = useMemo<BellNotificationItem | null>(() => {
    if (!alertSettings.enabled) return null;
    const threshold = alertSettings.thresholdPercent || 80;
    if (globalBudgetNum > 0 && overallPercentage >= threshold) {
      const isOver = overallPercentage >= 100;
      return {
        id: `virtual-budget-alert-${isOver ? 'over' : 'warn'}`,
        message: isOver
          ? `تجاوزت ميزانيتك الإجمالية (${Math.round(overallPercentage)}%): صرفت ${formatCurrency(totalSpent, currency)} من أصل ${formatCurrency(globalBudgetNum, currency)}.`
          : `تنبيه ميزانية إجمالية: استهلكت ${Math.round(overallPercentage)}% من ميزانيتك (${formatCurrency(totalSpent, currency)} من أصل ${formatCurrency(globalBudgetNum, currency)}).`,
        type: 'unusual_expense',
        createdAt: new Date().toISOString(),
      };
    }
    return null;
  }, [globalBudgetNum, overallPercentage, totalSpent, currency, alertSettings]);

  // 4. Due recurring expenses according to user local notification settings
  const recurringAlerts = useMemo<BellNotificationItem[]>(() => {
    const isEnabled = safeStorage.getItem('masarifi_recurring_notifications_enabled') !== 'false';
    if (!isEnabled || !recurringExpenses || recurringExpenses.length === 0) return [];

    const parsedNotice = parseInt(safeStorage.getItem('masarifi_recurring_notice_days') || '1', 10);
    const noticeDays = Number.isFinite(parsedNotice) && parsedNotice >= 0 ? parsedNotice : 1;
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const todayMs = new Date(todayStr).getTime();
    const noticeMs = noticeDays * 24 * 60 * 60 * 1000;

    return recurringExpenses
      .filter((re) => {
        if (!re?.nextDate) return false;
        const nextMs = new Date(re.nextDate).getTime();
        if (!Number.isFinite(nextMs)) return false;
        const diff = nextMs - todayMs;
        return diff >= 0 && diff <= noticeMs;
      })
      .map((re) => {
        const nextDateObj = new Date(re.nextDate);
        const daysDiff = Math.round((nextDateObj.getTime() - todayMs) / (1000 * 60 * 60 * 24));
        const timeText = daysDiff === 0 ? 'اليوم' : daysDiff === 1 ? 'غداً' : `خلال ${daysDiff} أيام`;

        return {
          id: `virtual-recurring-${re.id}`,
          message: `مصروف دوري: "${re.note || 'مصروف مجدول'}" بقيمة ${formatCurrency(re.amount, currency)} مستحق ${timeText} (${nextDateObj.toLocaleDateString('ar-TN', { day: 'numeric', month: 'long' })}).`,
          type: 'budget' as const,
          createdAt: re.nextDate,
        };
      });
  }, [recurringExpenses, currency, recurringSettingsVersion]);

  // 5. Sunday weekly summary comparisons
  const weeklySummaryAlert = useMemo<BellNotificationItem | null>(() => {
    const today = new Date();
    if (today.getDay() !== 0) return null;

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const currentWeekTotal = (expenses || [])
      .filter((e) => {
        if (e.isTransfer) return false;
        const ts = new Date(e.date).getTime();
        return Number.isFinite(ts) && ts >= sevenDaysAgo.getTime();
      })
      .reduce((sum, e) => sum + e.amount, 0);

    const twentyEightDaysAgo = new Date();
    twentyEightDaysAgo.setDate(twentyEightDaysAgo.getDate() - 28);

    const previousWeeksTotal = (expenses || [])
      .filter((e) => {
        if (e.isTransfer) return false;
        const ts = new Date(e.date).getTime();
        return Number.isFinite(ts) && ts >= twentyEightDaysAgo.getTime() && ts < sevenDaysAgo.getTime();
      })
      .reduce((sum, e) => sum + e.amount, 0);
    const averageWeeklySpend = previousWeeksTotal / 3;

    let compareMsg = '';
    if (averageWeeklySpend > 0) {
      const diff = currentWeekTotal - averageWeeklySpend;
      const diffPct = (Math.abs(diff) / averageWeeklySpend) * 100;
      compareMsg =
        diff > 0
          ? `صرف هذا الأسبوع زاد بنسبة ${diffPct.toFixed(0)}% مقارنة بمعدل الأسابيع الماضية.`
          : `صرف هذا الأسبوع انخفض بنسبة ${diffPct.toFixed(0)}% مقارنة بمعدل الأسابيع الماضية. أحسنت!`;
    } else {
      compareMsg = `إجمالي صرفك للأسبوع الحالي: ${formatCurrency(currentWeekTotal, currency)}.`;
    }

    return {
      id: 'virtual-weekly-summary',
      message: `تقرير الأحد الأسبوعي: ${compareMsg}`,
      type: 'achievement',
      createdAt: today.toISOString(),
    };
  }, [expenses, currency]);

  // 6. Daily 24h reminder at end of day
  const dailyReminderAlert = useMemo<BellNotificationItem | null>(() => {
    const isEnabled = safeStorage.getItem('masarifi_daily_reminder_enabled') !== 'false';
    if (!isEnabled) return null;

    const now = new Date();
    const oneDayInMs = 24 * 60 * 60 * 1000;

    const hasRecentExpense = (expenses || []).some((e) => {
      const ts = new Date(e.createdAt || e.date).getTime();
      return Number.isFinite(ts) && now.getTime() - ts < oneDayInMs;
    });
    const hasRecentIncome =
      (expenses || []).length === 0 &&
      (income || []).some((i) => {
        const ts = new Date(i.createdAt || i.date).getTime();
        return Number.isFinite(ts) && now.getTime() - ts < oneDayInMs;
      });

    if (!hasRecentExpense && !hasRecentIncome && now.getHours() >= 20) {
      return {
        id: 'virtual-daily-reminder-24h',
        message: 'لم تقم بتسجيل أي مصروفات أو دخل خلال الـ 24 ساعة الماضية. سجّل معاملاتك الآن للحفاظ على دقة ميزانيتك.',
        type: 'unusual_expense',
        createdAt: now.toISOString(),
      };
    }
    return null;
  }, [expenses, income]);

  const showInteractiveWeeklyToast = (msg: string) => {
    toast.custom(
      (t) => (
        <div
          onClick={() => {
            hapticFeedback('medium');
            toast.dismiss(t.id);
            navigate('/analytics?tab=weekly');
          }}
          className={cn(
            'max-w-md w-full bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xl rounded-2xl border-2 border-indigo-500/60 p-4 text-right cursor-pointer transition-all hover:scale-[1.01] group pointer-events-auto',
            t.visible ? 'animate-enter' : 'animate-leave'
          )}
          dir="rtl"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/15 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5">
              <BarChart3 size={20} />
            </div>
            <div className="flex-1">
              <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">تذكير الميزانية الأسبوعية</span>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-1 leading-relaxed">{msg}</p>
            </div>
          </div>
        </div>
      ),
      { duration: 7000, position: 'top-center' }
    );
  };

  useEffect(() => {
    const today = new Date();
    if (today.getDay() === 0 && weeklySummaryAlert) {
      const todayStr = today.toISOString().split('T')[0];
      try {
        const hasToasted = sessionStorage.getItem(`masarifi_weekly_toast_${todayStr}`);
        if (!hasToasted) {
          showInteractiveWeeklyToast(weeklySummaryAlert.message);
          sessionStorage.setItem(`masarifi_weekly_toast_${todayStr}`, 'true');
        }
      } catch {
        // Ignore restricted sessionStorage access
      }
    }
  }, [weeklySummaryAlert]);

  useEffect(() => {
    if (!dailyReminderAlert) return;
    const todayStr = new Date().toISOString().split('T')[0];
    const hasNotifiedToday = safeStorage.getItem(`masarifi_daily_reminder_toast_${todayStr}`);
    if (!hasNotifiedToday) {
      toast(dailyReminderAlert.message, {
        icon: '🔔',
        duration: 7000,
        position: 'top-center',
        style: {
          border: '1px solid #fecaca',
          padding: '14px',
          color: '#991b1b',
          background: '#fef2f2',
          fontWeight: '700',
        },
      });
      safeStorage.setItem(`masarifi_daily_reminder_toast_${todayStr}`, 'true');
    }
  }, [dailyReminderAlert]);

  // Combine notifications ordered by urgency: category threshold alerts first
  const visibleNotifications = useMemo<BellNotificationItem[]>(() => {
    const safeStored = Array.isArray(notifications) ? notifications : [];
    const combined: BellNotificationItem[] = [
      ...categoryThresholdItems,
      ...(budgetAlert ? [budgetAlert] : []),
      ...paceAlerts,
      ...recurringAlerts,
      ...(weeklySummaryAlert ? [weeklySummaryAlert] : []),
      ...(dailyReminderAlert ? [dailyReminderAlert] : []),
      ...safeStored,
    ];

    return combined.filter((n) => {
      if (n.categoryAlert) return !dismissedCatAlerts[n.categoryAlert.id];
      return !dismissedIds.includes(n.id);
    });
  }, [
    notifications,
    categoryThresholdItems,
    budgetAlert,
    paceAlerts,
    recurringAlerts,
    weeklySummaryAlert,
    dailyReminderAlert,
    dismissedIds,
    dismissedCatAlerts,
  ]);

  const hasCriticalAlert = useMemo(
    () =>
      visibleNotifications.some(
        (n) =>
          n.categoryAlert?.severity === 'exceeded' ||
          n.id === 'virtual-budget-alert-over' ||
          n.type === 'unusual_expense'
      ),
    [visibleNotifications]
  );

  const hasWarningAlert = useMemo(
    () =>
      visibleNotifications.some(
        (n) => n.categoryAlert?.severity === 'warning' || n.type === 'pace_warning'
      ),
    [visibleNotifications]
  );

  const handleDismiss = (item: BellNotificationItem) => {
    hapticFeedback('light');
    if (item.categoryAlert) {
      dismissCategoryAlert(item.categoryAlert.id);
      return;
    }
    saveDismissedBellToday(item.id);
    setDismissedIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
    if (!item.id.startsWith('virtual-')) {
      removeNotification(item.id);
    }
  };

  const handleDismissAll = () => {
    hapticFeedback('light');
    visibleNotifications.forEach((item) => {
      if (item.categoryAlert) {
        dismissCategoryAlert(item.categoryAlert.id);
      } else {
        saveDismissedBellToday(item.id);
        if (!item.id.startsWith('virtual-')) {
          removeNotification(item.id);
        }
      }
    });
    const nonCatIds = visibleNotifications
      .filter((item) => !item.categoryAlert)
      .map((item) => item.id);
    if (nonCatIds.length > 0) {
      setDismissedIds((prev) => Array.from(new Set([...prev, ...nonCatIds])));
    }
  };

  const handleNotificationClick = (n: BellNotificationItem) => {
    hapticFeedback('light');
    setIsOpen(false);
    if (n.categoryAlert) {
      navigate('/budget', { state: { focusCategoryId: n.categoryAlert.categoryId } });
    } else if (n.id.startsWith('virtual-budget-alert')) {
      navigate('/budget');
    } else if (n.type === 'debt_due' || n.debtId) {
      navigate('/debts');
    } else if (n.id.startsWith('virtual-pace-')) {
      navigate('/budget', { state: { focusCategoryId: n.categoryId } });
    } else if (n.id.startsWith('virtual-recurring-')) {
      navigate('/recurring');
    } else if (n.id === 'virtual-daily-reminder-24h') {
      navigate('/transactions');
    } else if (n.id === 'virtual-weekly-summary') {
      navigate('/analytics?tab=weekly');
    } else {
      navigate('/analytics');
    }
  };

  const handleToggleAutoAlerts = () => {
    const next = saveCategoryBudgetAlertSettings({ enabled: !alertSettings.enabled });
    toast.success(
      next.enabled
        ? `تم تفعيل التنبيهات التلقائية عند ${next.thresholdPercent}% من ميزانية كل فئة`
        : 'تم إيقاف التنبيهات التلقائية للفئات مؤقتاً'
    );
  };

  const handleEnableBrowserNotifications = async () => {
    const perm = await requestBrowserNotificationPermission();
    setBrowserPermission(perm);
    if (perm === 'granted') {
      saveCategoryBudgetAlertSettings({ browserNotifications: true });
      toast.success('تم تفعيل إشعارات المتصفح بنجاح');
    } else if (perm === 'denied') {
      toast.error('تم حظر إشعارات المتصفح من إعدادات الجهاز');
    }
  };

  const badgeCount = visibleNotifications.length;
  const badgeText = badgeCount > 9 ? '9+' : String(badgeCount);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label="الإشعارات"
        onClick={() => setIsOpen((prev) => !prev)}
        className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 relative cursor-pointer transition-colors"
      >
        {badgeCount > 0 ? (
          <BellRing
            size={20}
            className={cn(
              hasCriticalAlert
                ? 'text-rose-600 dark:text-rose-400'
                : hasWarningAlert
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-slate-600 dark:text-slate-400'
            )}
          />
        ) : (
          <Bell size={20} className="text-slate-600 dark:text-slate-400" />
        )}

        {badgeCount > 0 && (
          <span
            className={cn(
              'absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-black text-white flex items-center justify-center border-2 border-white dark:border-slate-900 font-mono leading-none',
              hasCriticalAlert ? 'bg-rose-500 animate-pulse' : hasWarningAlert ? 'bg-amber-500' : 'bg-indigo-600'
            )}
          >
            {badgeText}
          </span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            dir="rtl"
            className="absolute left-0 mt-2 w-[calc(100vw-2rem)] max-w-sm sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl z-50 p-4 text-right font-tajawal"
          >
            {/* Header */}
            <div className="flex justify-between items-center mb-3">
              <div className="flex items-center gap-2">
                <h3 className="font-black text-sm text-slate-900 dark:text-white">التنبيهات والإشعارات</h3>
                <span
                  className={cn(
                    'text-[10px] font-black px-2 py-0.5 rounded-full border',
                    hasCriticalAlert
                      ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900'
                      : badgeCount > 0
                      ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-900'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700'
                  )}
                >
                  {badgeCount} تنبيه
                </span>
              </div>
              <div className="flex items-center gap-1">
                {badgeCount > 1 && (
                  <button
                    type="button"
                    onClick={handleDismissAll}
                    className="text-[10px] font-bold text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center gap-1"
                  >
                    <CheckCheck size={12} />
                    <span>مسح الكل</span>
                  </button>
                )}
                <button
                  type="button"
                  aria-label="إغلاق الإشعارات"
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Compact automatic budget alert control bar */}
            <div className="mb-3 p-2.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200/70 dark:border-slate-700/60 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleToggleAutoAlerts}
                className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {alertSettings.enabled ? (
                  <BellRing size={13} className="text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <BellOff size={13} className="text-slate-400" />
                )}
                <span>
                  تنبيه الفئات ({alertSettings.thresholdPercent}%):{' '}
                  <strong className={alertSettings.enabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}>
                    {alertSettings.enabled ? 'مفعّل' : 'متوقف'}
                  </strong>
                </span>
              </button>

              <div className="flex items-center gap-1.5">
                {browserPermission === 'default' && (
                  <button
                    type="button"
                    onClick={handleEnableBrowserNotifications}
                    className="text-[10px] font-bold px-2 py-1 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:bg-amber-200/70 transition-colors cursor-pointer"
                  >
                    تفعيل إشعار الجهاز
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    navigate('/budget');
                  }}
                  className="text-[10px] font-bold px-2 py-1 rounded-lg bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 border border-slate-200 dark:border-slate-700 hover:border-indigo-300 transition-colors cursor-pointer flex items-center gap-1"
                >
                  <Wallet size={11} />
                  <span>الميزانية</span>
                </button>
              </div>
            </div>

            {/* Notification list */}
            <div className="space-y-2.5 max-h-80 overflow-y-auto custom-scrollbar">
              {visibleNotifications.length === 0 ? (
                <div className="text-center py-7">
                  <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/50 dark:border-emerald-800/40 flex items-center justify-center mx-auto mb-2 text-emerald-600 dark:text-emerald-400">
                    <Bell size={18} />
                  </div>
                  <p className="text-xs font-black text-slate-700 dark:text-slate-200">كل شيء تحت السيطرة</p>
                  <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                    {alertSettings.enabled
                      ? `لم تتجاوز أي فئة ${alertSettings.thresholdPercent}% من ميزانيتها المحددة.`
                      : 'التنبيهات التلقائية للفئات متوقفة حالياً.'}
                  </p>
                </div>
              ) : (
                visibleNotifications.map((n) => {
                  // Rich category threshold alert card
                  if (n.categoryAlert) {
                    const alert = n.categoryAlert;
                    const isExceeded = alert.severity === 'exceeded';
                    const pctRounded = Math.round(alert.percentage);
                    const barWidth = Math.min(100, Math.max(0, alert.percentage));

                    return (
                      <div
                        key={n.id}
                        onClick={() => handleNotificationClick(n)}
                        className={cn(
                          'p-3 rounded-xl border text-right relative group/item transition-all cursor-pointer hover:shadow-md',
                          isExceeded
                            ? 'bg-rose-50/90 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60'
                            : 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/60'
                        )}
                      >
                        <button
                          type="button"
                          aria-label="إغلاق"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDismiss(n);
                          }}
                          className="absolute left-2 top-2 p-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                        >
                          <X size={13} />
                        </button>

                        <div className="flex items-start gap-2.5 pl-5">
                          <div
                            className={cn(
                              'w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5',
                              isExceeded
                                ? 'bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-300'
                                : 'bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300'
                            )}
                          >
                            <DynamicIcon name={alert.categoryIcon || 'Tag'} size={16} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                                {alert.categoryName}
                              </span>
                              <span
                                className={cn(
                                  'text-[10px] font-black px-1.5 py-0.5 rounded-full font-mono',
                                  isExceeded ? 'bg-rose-500 text-white' : 'bg-amber-500 text-white'
                                )}
                              >
                                {pctRounded}%
                              </span>
                              <span
                                className={cn(
                                  'text-[9px] font-bold',
                                  isExceeded
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-amber-700 dark:text-amber-400'
                                )}
                              >
                                {isExceeded ? 'تجاوز السقف' : `تجاوز ${alert.thresholdPercent}%`}
                              </span>
                            </div>

                            <div className="mt-2 h-1.5 w-full rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                              <div
                                className={cn('h-full rounded-full', isExceeded ? 'bg-rose-500' : 'bg-amber-500')}
                                style={{ width: `${barWidth}%` }}
                              />
                            </div>

                            <div className="mt-1.5 flex items-center justify-between text-[10px] font-bold font-mono">
                              <span className="text-slate-700 dark:text-slate-200">
                                {formatCurrency(alert.spent, currency)} / {formatCurrency(alert.limit, currency)}
                              </span>
                              <span
                                className={cn(
                                  isExceeded
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-amber-700 dark:text-amber-400'
                                )}
                              >
                                {isExceeded
                                  ? `زيادة ${formatCurrency(alert.excess, currency)}`
                                  : `متبقي ${formatCurrency(alert.remaining, currency)}`}
                              </span>
                            </div>

                            <p className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                              {alert.advice}
                            </p>

                            <div className="mt-2 pt-1.5 border-t border-black/5 dark:border-white/10 flex items-center justify-between text-[10px] font-bold">
                              <span
                                className={cn(
                                  'inline-flex items-center gap-0.5 group-hover/item:underline',
                                  isExceeded
                                    ? 'text-rose-700 dark:text-rose-300'
                                    : 'text-amber-800 dark:text-amber-300'
                                )}
                              >
                                <span>تعديل سقف الفئة</span>
                                <ChevronLeft size={11} />
                              </span>
                              <span className="text-[9px] text-slate-500 dark:text-slate-400">
                                {alert.period === 'weekly' ? 'أسبوعية' : 'شهرية'}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  const isPace = n.id.startsWith('virtual-pace-') || n.type === 'pace_warning';
                  const isWeekly = n.id === 'virtual-weekly-summary';
                  const isRecurring = n.id.startsWith('virtual-recurring-');
                  const isGlobalBudget = n.id.startsWith('virtual-budget-alert');

                  return (
                    <div
                      key={n.id}
                      onClick={() => handleNotificationClick(n)}
                      className={cn(
                        'p-3 rounded-xl text-xs font-medium leading-relaxed shadow-xs border text-right relative group/item transition-all cursor-pointer hover:shadow-md',
                        isWeekly
                          ? 'bg-indigo-50/90 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800 text-indigo-950 dark:text-indigo-200'
                          : isPace
                          ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/50 text-amber-950 dark:text-amber-200'
                          : isGlobalBudget
                          ? 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50 text-rose-950 dark:text-rose-200'
                          : n.type === 'budget'
                          ? 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-200'
                          : n.type === 'achievement'
                          ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-100 dark:border-emerald-900/30 text-emerald-950 dark:text-emerald-200'
                          : 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-100 dark:border-rose-900/30 text-rose-950 dark:text-rose-200'
                      )}
                    >
                      {isPace && (
                        <div className="flex items-center gap-1.5 mb-1 text-[10px] font-black text-amber-700 dark:text-amber-400">
                          <Zap size={12} className="text-amber-500 fill-amber-500" />
                          <span>وتيرة إنفاق سريعة</span>
                        </div>
                      )}
                      {isGlobalBudget && (
                        <div className="flex items-center gap-1.5 mb-1 text-[10px] font-black text-rose-700 dark:text-rose-400">
                          <AlertTriangle size={12} />
                          <span>الميزانية الإجمالية</span>
                        </div>
                      )}
                      {isWeekly && (
                        <div className="flex items-center gap-1.5 mb-1 text-[10px] font-black text-indigo-700 dark:text-indigo-300">
                          <BarChart3 size={12} />
                          <span>ملخص الأسبوع</span>
                        </div>
                      )}

                      <div className="pl-6">
                        <p className="text-[11px] leading-relaxed font-semibold">{n.message}</p>
                      </div>

                      <button
                        type="button"
                        aria-label="إغلاق"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDismiss(n);
                        }}
                        className="absolute left-2 top-2 p-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                      >
                        <X size={12} />
                      </button>

                      <div className="flex justify-between items-center mt-2 pt-1.5 border-t border-black/5 dark:border-white/5">
                        <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-0.5 group-hover/item:underline">
                          <span>
                            {isGlobalBudget || isPace
                              ? 'فتح صفحة الميزانية'
                              : isRecurring
                              ? 'عرض المصاريف الدورية'
                              : isWeekly
                              ? 'عرض التقرير الأسبوعي'
                              : 'عرض التفاصيل'}
                          </span>
                          <ChevronLeft size={11} />
                        </span>
                        <span className="text-[9px] text-slate-400 font-mono">
                          {Number.isFinite(new Date(n.createdAt).getTime())
                            ? new Date(n.createdAt).toLocaleTimeString('ar-TN', { hour: '2-digit', minute: '2-digit' })
                            : ''}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default NotificationBell;
