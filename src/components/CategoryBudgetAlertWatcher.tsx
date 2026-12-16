import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AlertTriangle, BellRing, ChevronLeft, X } from 'lucide-react';
import { useAppContext } from '../store/AppContext';
import { cn, formatCurrency, hapticFeedback } from '../utils';
import {
  CategoryBudgetAlert,
  CategoryBudgetAlertSettings,
  evaluateCategoryBudgetAlerts,
  getCategoryBudgetAlertSettings,
  sendBrowserBudgetNotification,
  subscribeBudgetAlertSettings,
  syncAndDetectNewAlerts,
} from '../utils/budgetAlerts';
import { DynamicIcon } from './DynamicIcon';

const MAX_INDIVIDUAL_TOASTS = 2;

export const CategoryBudgetAlertWatcher: React.FC = () => {
  const navigate = useNavigate();
  const { expenses, budgets, categories, firstDayOfMonth, currency, rollingBudgetEnabled } = useAppContext();
  const [settings, setSettings] = useState<CategoryBudgetAlertSettings>(() =>
    getCategoryBudgetAlertSettings()
  );

  useEffect(() => {
    return subscribeBudgetAlertSettings(setSettings);
  }, []);

  useEffect(() => {
    if (!settings.enabled) return;

    const activeAlerts = evaluateCategoryBudgetAlerts({
      expenses,
      budgets,
      categories,
      firstDayOfMonth: firstDayOfMonth || 1,
      currency,
      settings,
      rollingBudgetEnabled,
    });

    const newlyTriggered = syncAndDetectNewAlerts(activeAlerts, settings);
    if (newlyTriggered.length === 0) return;

    const showAlertToast = (alert: CategoryBudgetAlert) => {
      const isExceeded = alert.severity === 'exceeded';
      const pctRounded = Math.round(alert.percentage);
      const barWidth = Math.min(100, Math.max(0, alert.percentage));

      toast.custom(
        (t) => (
          <div
            role="alert"
            dir="rtl"
            onClick={() => {
              hapticFeedback(isExceeded ? 'warning' : 'light');
              toast.dismiss(t.id);
              navigate('/budget', { state: { focusCategoryId: alert.categoryId } });
            }}
            className={cn(
              'pointer-events-auto max-w-md w-full rounded-2xl border-2 bg-white dark:bg-slate-900 p-4 shadow-2xl text-right cursor-pointer transition-all hover:scale-[1.01] font-tajawal',
              isExceeded
                ? 'border-rose-500/80 shadow-rose-500/15'
                : 'border-amber-400/90 shadow-amber-500/15',
              t.visible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2'
            )}
          >
            <div className="flex items-start gap-3">
              <div
                className={cn(
                  'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5',
                  isExceeded
                    ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                    : 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                )}
              >
                {alert.categoryIcon ? (
                  <DynamicIcon name={alert.categoryIcon} size={20} />
                ) : isExceeded ? (
                  <AlertTriangle size={20} />
                ) : (
                  <BellRing size={20} />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={cn(
                        'text-[10px] font-black px-2 py-0.5 rounded-full shrink-0',
                        isExceeded
                          ? 'bg-rose-500 text-white'
                          : 'bg-amber-500 text-white'
                      )}
                    >
                      {pctRounded}%
                    </span>
                    <h4
                      className={cn(
                        'text-xs font-black truncate',
                        isExceeded
                          ? 'text-rose-700 dark:text-rose-300'
                          : 'text-amber-800 dark:text-amber-300'
                      )}
                    >
                      {isExceeded ? 'تجاوز سقف الفئة!' : `تجاوز ${alert.thresholdPercent}% من الميزانية`}
                    </h4>
                  </div>

                  <button
                    type="button"
                    aria-label="إغلاق التنبيه"
                    onClick={(e) => {
                      e.stopPropagation();
                      toast.dismiss(t.id);
                    }}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                  >
                    <X size={14} />
                  </button>
                </div>

                <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-1 leading-relaxed">
                  {alert.message}
                </p>

                <div className="mt-2.5 space-y-1">
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all',
                        isExceeded ? 'bg-rose-500' : 'bg-amber-500'
                      )}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-bold">
                    <span className="text-slate-500 dark:text-slate-400 font-mono">
                      {formatCurrency(alert.spent, currency)} / {formatCurrency(alert.limit, currency)}
                    </span>
                    <span
                      className={cn(
                        'inline-flex items-center gap-0.5',
                        isExceeded
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-amber-700 dark:text-amber-400'
                      )}
                    >
                      <span>مراجعة الميزانية</span>
                      <ChevronLeft size={12} />
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ),
        {
          id: `cat-budget-alert-${alert.id}`,
          duration: isExceeded ? 8000 : 6500,
          position: 'top-center',
        }
      );
    };

    const showSummaryToast = (remainingAlerts: CategoryBudgetAlert[]) => {
      const hasExceeded = remainingAlerts.some((a) => a.severity === 'exceeded');
      const names = remainingAlerts
        .slice(0, 3)
        .map((a) => a.categoryName)
        .join('، ');
      const extraCount = Math.max(0, remainingAlerts.length - 3);

      toast.custom(
        (t) => (
          <div
            role="alert"
            dir="rtl"
            onClick={() => {
              toast.dismiss(t.id);
              navigate('/budget');
            }}
            className={cn(
              'pointer-events-auto max-w-md w-full rounded-2xl border-2 bg-white dark:bg-slate-900 p-3.5 shadow-2xl text-right cursor-pointer font-tajawal flex items-center justify-between gap-3',
              hasExceeded ? 'border-rose-500/80' : 'border-amber-400/90',
              t.visible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2'
            )}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={cn(
                  'w-9 h-9 rounded-xl flex items-center justify-center shrink-0',
                  hasExceeded
                    ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                    : 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                )}
              >
                <AlertTriangle size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-black text-slate-900 dark:text-white">
                  تنبيهات إضافية لـ {remainingAlerts.length} فئات أخرى
                </p>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                  {names}
                  {extraCount > 0 ? ` و+${extraCount}` : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="إغلاق التنبيه"
              onClick={(e) => {
                e.stopPropagation();
                toast.dismiss(t.id);
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <X size={14} />
            </button>
          </div>
        ),
        {
          id: `cat-budget-alert-summary-${Date.now()}`,
          duration: 7000,
          position: 'top-center',
        }
      );
    };

    if (settings.toastAlerts) {
      const individual = newlyTriggered.slice(0, MAX_INDIVIDUAL_TOASTS);
      const overflow = newlyTriggered.slice(MAX_INDIVIDUAL_TOASTS);
      individual.forEach(showAlertToast);
      if (overflow.length > 0) {
        showSummaryToast(overflow);
      }
    }

    if (settings.browserNotifications) {
      newlyTriggered.slice(0, 3).forEach((alert) => {
        sendBrowserBudgetNotification(alert, settings);
      });
    }
  }, [expenses, budgets, categories, firstDayOfMonth, currency, rollingBudgetEnabled, settings, navigate]);

  return null;
};

export default CategoryBudgetAlertWatcher;
