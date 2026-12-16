import React, { useMemo, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppContext } from '../store/AppContext';
import { formatCurrency, cn, getBudgetRange, getBudgetMonth, getWeekRange, safeParseISO, hapticFeedback } from '../utils';
import { TriangleAlert, CircleAlert, X, Zap, Clock, BarChart3, ChevronLeft, BellRing, Wallet } from 'lucide-react';
import { motion, AnimatePresence, PanInfo } from 'motion/react';
import { DynamicIcon } from './DynamicIcon';
import { BudgetPeriod } from '../types';
import { useBudgetStatus } from '../hooks/useBudgetStatus';
import {
  CategoryBudgetAlertSettings,
  dismissCategoryAlert,
  evaluateCategoryBudgetAlerts,
  getCategoryBudgetAlertSettings,
  getDismissedCategoryAlerts,
  subscribeBudgetAlertSettings,
  subscribeDismissedCategoryAlerts,
} from '../utils/budgetAlerts';

const DISMISSED_ALERTS_KEY = 'masarifi_dismissed_budget_alerts';

const getDismissedAlertsToday = (): Record<string, string> => {
  try {
    const raw = localStorage.getItem(DISMISSED_ALERTS_KEY);
    if (!raw) return {};
    const parsed: Record<string, string> = JSON.parse(raw);
    const todayStr = new Date().toISOString().split('T')[0];
    const cleaned: Record<string, string> = {};
    for (const [id, dateStr] of Object.entries(parsed)) {
      if (dateStr === todayStr) {
        cleaned[id] = dateStr;
      }
    }
    return cleaned;
  } catch {
    return {};
  }
};

const saveDismissedAlertToday = (alertId: string) => {
  try {
    const current = getDismissedAlertsToday();
    const todayStr = new Date().toISOString().split('T')[0];
    current[alertId] = todayStr;
    localStorage.setItem(DISMISSED_ALERTS_KEY, JSON.stringify(current));
  } catch (err) {
    console.warn('Failed to save dismissed alert:', err);
  }
};

export const BudgetAlerts = () => {
  const navigate = useNavigate();
  const {
    expenses,
    budgets,
    currency,
    removeNotification,
    notifications = [],
    firstDayOfMonth,
    categories = [],
    rollingBudgetEnabled,
  } = useAppContext();
  const { fastBurningPaces = [] } = useBudgetStatus();

  const [dismissedMap, setDismissedMap] = useState<Record<string, string>>(() => getDismissedAlertsToday());
  const [dismissedCatAlerts, setDismissedCatAlerts] = useState<Record<string, number>>(() =>
    getDismissedCategoryAlerts()
  );
  const [alertSettings, setAlertSettings] = useState<CategoryBudgetAlertSettings>(() =>
    getCategoryBudgetAlertSettings()
  );

  useEffect(() => {
    const unsubSettings = subscribeBudgetAlertSettings(setAlertSettings);
    const unsubDismissed = subscribeDismissedCategoryAlerts(setDismissedCatAlerts);
    return () => {
      unsubSettings();
      unsubDismissed();
    };
  }, []);

  const currentMonth = useMemo(() => getBudgetMonth(new Date(), firstDayOfMonth || 1), [firstDayOfMonth]);
  const budget = useMemo(() => budgets?.find((b) => b.month === currentMonth), [budgets, currentMonth]);

  const { start: rangeStart, end: rangeEnd } = useMemo(
    () => getBudgetRange(currentMonth, firstDayOfMonth || 1),
    [currentMonth, firstDayOfMonth]
  );
  const { start: weekStart, end: weekEnd } = useMemo(() => getWeekRange(new Date(), 1), []);

  const overallPeriod: BudgetPeriod = budget?.period || 'monthly';
  const globalLimit = budget?.amount || budget?.totalLimit || 0;

  const totalMonthlyExpense = useMemo(
    () =>
      (expenses || [])
        .filter((e) => {
          const d = safeParseISO(e.date);
          return !e.isTransfer && d >= rangeStart && d <= rangeEnd;
        })
        .reduce((sum, e) => sum + e.amount, 0),
    [expenses, rangeStart, rangeEnd]
  );

  const totalWeeklyExpense = useMemo(
    () =>
      (expenses || [])
        .filter((e) => {
          const d = safeParseISO(e.date);
          return !e.isTransfer && d >= weekStart && d <= weekEnd;
        })
        .reduce((sum, e) => sum + e.amount, 0),
    [expenses, weekStart, weekEnd]
  );

  const activeTotalExpense = overallPeriod === 'weekly' ? totalWeeklyExpense : totalMonthlyExpense;

  // Automatic category threshold alerts (default >= 80%, critical >= 100%)
  // Evaluated even when globalLimit is 0 so category-only budgets still alert!
  const categoryThresholdAlerts = useMemo(
    () =>
      evaluateCategoryBudgetAlerts({
        expenses,
        budgets,
        categories,
        firstDayOfMonth: firstDayOfMonth || 1,
        currency,
        settings: alertSettings,
        rollingBudgetEnabled,
      }),
    [expenses, budgets, categories, firstDayOfMonth, currency, alertSettings, rollingBudgetEnabled]
  );

  const visibleCategoryAlerts = useMemo(
    () => categoryThresholdAlerts.filter((a) => !dismissedCatAlerts[a.id]),
    [categoryThresholdAlerts, dismissedCatAlerts]
  );

  const thresholdCategoryIds = useMemo(
    () => new Set(categoryThresholdAlerts.map((a) => a.categoryId)),
    [categoryThresholdAlerts]
  );

  const handleDismissAlert = (alertId: string, customAction?: () => void) => {
    hapticFeedback('medium');
    saveDismissedAlertToday(alertId);
    setDismissedMap((prev) => ({
      ...prev,
      [alertId]: new Date().toISOString().split('T')[0],
    }));
    if (customAction) {
      customAction();
    }
  };

  const threshold = alertSettings.thresholdPercent || 80;
  const percentSpent = globalLimit > 0 ? (activeTotalExpense / globalLimit) * 100 : 0;
  const isExceeded =
    alertSettings.enabled &&
    globalLimit > 0 &&
    activeTotalExpense >= globalLimit &&
    !dismissedMap['global-budget-exceeded'];
  const isNearLimit =
    alertSettings.enabled &&
    globalLimit > 0 &&
    percentSpent >= threshold &&
    activeTotalExpense < globalLimit &&
    !dismissedMap['global-budget-near-limit'];

  const safeNotifications = Array.isArray(notifications) ? notifications : [];
  const budgetNotifications = safeNotifications.filter(
    (n) => (n.type === 'budget' || n.type === 'pace_warning') && !dismissedMap[n.id]
  );

  // Exclude categories already covered by threshold alerts & saving categories
  const visibleFastPaces = fastBurningPaces.filter((p) => {
    if (thresholdCategoryIds.has(p.categoryId)) return false;
    if (dismissedMap[`pace-${p.categoryId}`]) return false;
    const cat = categories.find((c) => c.id === p.categoryId);
    if (cat?.type === 'saving') return false;
    return true;
  });

  const hasNoAlerts =
    !isNearLimit &&
    !isExceeded &&
    visibleCategoryAlerts.length === 0 &&
    budgetNotifications.length === 0 &&
    visibleFastPaces.length === 0;

  if (hasNoAlerts) return null;

  return (
    <div className="space-y-3 mb-6" dir="rtl">
      <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 dark:text-slate-500 px-1 select-none">
        <span className="flex items-center gap-1">
          <ChevronLeft size={13} className="text-amber-500" />
          <span>اسحب التنبيه للإغلاق أو اضغط لمراجعة الميزانية</span>
        </span>
      </div>

      <AnimatePresence mode="popLayout">
        {/* Overall Limit Exceeded */}
        {isExceeded && (
          <motion.div
            key="global-budget-exceeded"
            layout
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.7}
            onDragEnd={(_, info: PanInfo) => {
              if (Math.abs(info.offset.x) > 100 || Math.abs(info.velocity.x) > 400) {
                handleDismissAlert('global-budget-exceeded');
              }
            }}
            initial={{ opacity: 0, y: -16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 200, scale: 0.95, transition: { duration: 0.2 } }}
            onClick={() => {
              hapticFeedback('medium');
              navigate('/budget');
            }}
            className="relative overflow-hidden bg-rose-500 hover:bg-rose-600 text-white p-4 md:p-5 rounded-2xl shadow-sm hover:shadow-md cursor-pointer transition-all group text-right touch-pan-y select-none"
          >
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                  <CircleAlert size={22} className="text-white" />
                </div>
                <div className="flex-1 text-right">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-sm font-black">
                      {overallPeriod === 'weekly'
                        ? 'تجاوزت الميزانية الأسبوعية الإجمالية'
                        : 'تجاوزت الميزانية الشهرية الإجمالية'}
                    </h4>
                    <span className="text-[10px] bg-white/25 px-2 py-0.5 rounded-full font-black font-mono">
                      {Math.round(percentSpent)}%
                    </span>
                  </div>
                  <p className="text-xs font-bold opacity-95 mt-0.5">
                    تجاوزت ميزانيتك بمقدار{' '}
                    <span className="underline decoration-2 underline-offset-4 font-mono">
                      {formatCurrency(Math.max(0, activeTotalExpense - globalLimit), currency)}
                    </span>{' '}
                    ({formatCurrency(activeTotalExpense, currency)} / {formatCurrency(globalLimit, currency)}).
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-2">
                <div className="flex items-center gap-1.5 text-xs font-black bg-white/20 hover:bg-white/30 px-3 py-2 rounded-xl shrink-0 transition-colors">
                  <Wallet size={14} />
                  <span>فتح الميزانية</span>
                  <ChevronLeft size={14} />
                </div>
                <button
                  type="button"
                  aria-label="إغلاق التنبيه"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDismissAlert('global-budget-exceeded');
                  }}
                  className="p-2 bg-white/20 hover:bg-white/30 text-white rounded-xl transition-colors shrink-0 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* Overall Limit Near */}
        {isNearLimit && (
          <motion.div
            key="global-budget-near-limit"
            layout
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.7}
            onDragEnd={(_, info: PanInfo) => {
              if (Math.abs(info.offset.x) > 100 || Math.abs(info.velocity.x) > 400) {
                handleDismissAlert('global-budget-near-limit');
              }
            }}
            initial={{ opacity: 0, y: -16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 200, scale: 0.95, transition: { duration: 0.2 } }}
            onClick={() => {
              hapticFeedback('medium');
              navigate('/budget');
            }}
            className="relative overflow-hidden bg-amber-500 hover:bg-amber-600 text-white p-4 md:p-5 rounded-2xl shadow-sm hover:shadow-md cursor-pointer transition-all group text-right touch-pan-y select-none"
          >
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                  <TriangleAlert size={22} className="text-white" />
                </div>
                <div className="flex-1 text-right">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-sm font-black">
                      {overallPeriod === 'weekly'
                        ? 'اقتربت من سقف الميزانية الأسبوعية'
                        : 'اقتربت من سقف الميزانية الشهرية'}
                    </h4>
                    <span className="text-[10px] bg-white/25 px-2 py-0.5 rounded-full font-black font-mono">
                      {Math.round(percentSpent)}%
                    </span>
                  </div>
                  <p className="text-xs font-bold opacity-95 mt-0.5">
                    استهلكت <span className="font-black font-mono">{Math.round(percentSpent)}%</span> من ميزانيتك. المتبقي{' '}
                    <span className="underline decoration-2 underline-offset-4 font-mono">
                      {formatCurrency(globalLimit - activeTotalExpense, currency)}
                    </span>{' '}
                    فقط.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-2">
                <div className="flex items-center gap-1.5 text-xs font-black bg-white/20 hover:bg-white/30 px-3 py-2 rounded-xl shrink-0 transition-colors">
                  <Wallet size={14} />
                  <span>مراجعة الميزانية</span>
                  <ChevronLeft size={14} />
                </div>
                <button
                  type="button"
                  aria-label="إغلاق التنبيه"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDismissAlert('global-budget-near-limit');
                  }}
                  className="p-2 bg-white/20 hover:bg-white/30 text-white rounded-xl transition-colors shrink-0 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* Automatic Category Budget Threshold Alerts (>= 80% / >= 100%) */}
        {visibleCategoryAlerts.map((alert) => {
          const isCatExceeded = alert.severity === 'exceeded';
          const pctRounded = Math.round(alert.percentage);
          const barWidth = Math.min(100, Math.max(0, alert.percentage));

          return (
            <motion.div
              key={`cat-threshold-${alert.id}`}
              layout
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.7}
              onDragEnd={(_, info: PanInfo) => {
                if (Math.abs(info.offset.x) > 100 || Math.abs(info.velocity.x) > 400) {
                  hapticFeedback('medium');
                  dismissCategoryAlert(alert.id);
                }
              }}
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 200, scale: 0.95, transition: { duration: 0.2 } }}
              onClick={() => {
                hapticFeedback('light');
                navigate('/budget', { state: { focusCategoryId: alert.categoryId } });
              }}
              className={cn(
                'relative overflow-hidden p-4 rounded-2xl shadow-xs border text-right transition-all cursor-pointer hover:shadow-md group touch-pan-y select-none',
                isCatExceeded
                  ? 'bg-rose-50/95 hover:bg-rose-100/80 dark:bg-rose-950/25 dark:hover:bg-rose-950/40 border-rose-200 dark:border-rose-900/60 text-rose-950 dark:text-rose-100'
                  : 'bg-amber-50/95 hover:bg-amber-100/80 dark:bg-amber-950/25 dark:hover:bg-amber-950/40 border-amber-200 dark:border-amber-900/60 text-amber-950 dark:text-amber-100'
              )}
            >
              <div className="flex items-start gap-3.5">
                <div
                  className={cn(
                    'w-11 h-11 rounded-xl flex items-center justify-center shrink-0 shadow-xs',
                    isCatExceeded
                      ? 'bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-300'
                      : 'bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300'
                  )}
                >
                  {alert.categoryIcon ? (
                    <DynamicIcon name={alert.categoryIcon} size={21} />
                  ) : (
                    <BellRing size={20} />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-black tracking-tight">{alert.title}</span>
                    <span
                      className={cn(
                        'text-[10px] font-black px-2 py-0.5 rounded-full text-white font-mono',
                        isCatExceeded ? 'bg-rose-500' : 'bg-amber-500'
                      )}
                    >
                      {isCatExceeded ? 'تجاوز السقف' : `تجاوز ${alert.thresholdPercent}%`}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-300">
                      {alert.period === 'weekly' ? 'أسبوعية' : 'شهرية'}
                    </span>

                    <div className="mr-auto flex items-center gap-1.5">
                      <span
                        className={cn(
                          'hidden sm:inline-flex items-center gap-0.5 text-[11px] font-bold group-hover:underline',
                          isCatExceeded
                            ? 'text-rose-700 dark:text-rose-300'
                            : 'text-amber-800 dark:text-amber-300'
                        )}
                      >
                        <span>تعديل السقف</span>
                        <ChevronLeft size={12} />
                      </span>
                      <button
                        type="button"
                        aria-label="إغلاق التنبيه"
                        onClick={(e) => {
                          e.stopPropagation();
                          hapticFeedback('light');
                          dismissCategoryAlert(alert.id);
                        }}
                        className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 text-slate-500 hover:text-rose-600 transition-colors cursor-pointer"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs mt-1 font-semibold leading-relaxed opacity-90">{alert.message}</p>

                  {/* Progress bar */}
                  <div className="mt-2.5 space-y-1">
                    <div className="h-2 w-full rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-500',
                          isCatExceeded ? 'bg-rose-500' : 'bg-amber-500'
                        )}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
                      <span className="opacity-80">{alert.advice}</span>
                      <span className="font-mono">
                        {formatCurrency(alert.spent, currency)} / {formatCurrency(alert.limit, currency)} ({pctRounded}%)
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })}

        {/* Remaining Intelligent Category Daily Spending Pace Alerts (non-duplicated) */}
        {visibleFastPaces.map((pace) => {
          const isCritical = pace.status === 'critical' || pace.status === 'exceeded';
          const isExceededType = pace.status === 'exceeded';
          const isWeeklyCat = pace.period === 'weekly';
          const paceAlertId = `pace-${pace.categoryId}`;

          return (
            <motion.div
              key={pace.categoryId}
              layout
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.7}
              onDragEnd={(_, info: PanInfo) => {
                if (Math.abs(info.offset.x) > 100 || Math.abs(info.velocity.x) > 400) {
                  handleDismissAlert(paceAlertId);
                }
              }}
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 200, scale: 0.95, transition: { duration: 0.2 } }}
              onClick={() => {
                hapticFeedback('light');
                navigate('/budget', { state: { focusCategoryId: pace.categoryId } });
              }}
              className={cn(
                'relative overflow-hidden p-4 rounded-2xl shadow-xs border text-right transition-all cursor-pointer hover:shadow-md group touch-pan-y select-none',
                isExceededType
                  ? 'bg-rose-50/90 hover:bg-rose-100/90 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/50 text-rose-950 dark:text-rose-200'
                  : isCritical
                  ? 'bg-amber-50/90 hover:bg-amber-100/90 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/50 text-amber-950 dark:text-amber-200'
                  : 'bg-indigo-50/80 hover:bg-indigo-100/80 dark:bg-indigo-950/20 border-indigo-200/80 dark:border-indigo-900/40 text-indigo-950 dark:text-indigo-200'
              )}
            >
              <div className="flex items-start gap-3.5">
                <div
                  className={cn(
                    'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs',
                    isExceededType
                      ? 'bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-300'
                      : isCritical
                      ? 'bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-300'
                      : 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300'
                  )}
                >
                  <DynamicIcon name={pace.categoryIcon || 'Layers'} size={20} />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-black tracking-tight">{pace.alertTitle}</span>
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 flex items-center gap-1">
                      <Clock size={10} />
                      {isWeeklyCat ? 'ميزانية أسبوعية' : 'ميزانية شهرية'}
                    </span>
                    <button
                      type="button"
                      aria-label="إغلاق التنبيه"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDismissAlert(paceAlertId);
                      }}
                      className="mr-auto p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 text-slate-400 hover:text-rose-500 transition-colors shrink-0 cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  </div>

                  <p className="text-xs mt-1 font-medium leading-relaxed opacity-90">{pace.alertMessage}</p>
                  <p className="text-[11px] mt-1.5 font-bold opacity-80">{pace.actionAdvice}</p>
                </div>
              </div>
            </motion.div>
          );
        })}

        {/* Other custom budget notifications from context */}
        {budgetNotifications.map((notification) => (
          <motion.div
            key={notification.id}
            layout
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.7}
            onDragEnd={(_, info: PanInfo) => {
              if (Math.abs(info.offset.x) > 100 || Math.abs(info.velocity.x) > 400) {
                handleDismissAlert(notification.id, () => removeNotification(notification.id));
              }
            }}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 200, scale: 0.9, transition: { duration: 0.2 } }}
            onClick={() => {
              hapticFeedback('light');
              navigate('/budget');
            }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-xs hover:shadow-md cursor-pointer flex items-center justify-between gap-4 group text-right transition-all touch-pan-y select-none"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 dark:bg-amber-500/20 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
                <Zap size={18} />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">{notification.message}</p>
                <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold inline-flex items-center gap-0.5 group-hover:underline">
                  <BarChart3 size={11} />
                  <span>فتح صفحة الميزانية</span>
                </span>
              </div>
            </div>
            <button
              type="button"
              aria-label="إغلاق التنبيه"
              onClick={(e) => {
                e.stopPropagation();
                handleDismissAlert(notification.id, () => removeNotification(notification.id));
              }}
              className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors text-slate-400 mr-auto cursor-pointer"
            >
              <X size={16} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};
