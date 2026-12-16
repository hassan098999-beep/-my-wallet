import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BellRing, ChevronDown, ChevronUp, X } from 'lucide-react';
import { useAppContext } from '../store/AppContext';
import { cn, formatCurrency, getBudgetMonth, getBudgetRange, safeParseISO } from '../utils';
import {
  CategoryBudgetAlertSettings,
  dismissCategoryAlert,
  evaluateCategoryBudgetAlerts,
  getCategoryBudgetAlertSettings,
  getDismissedCategoryAlerts,
  subscribeBudgetAlertSettings,
  subscribeDismissedCategoryAlerts,
} from '../utils/budgetAlerts';
import { DynamicIcon } from './DynamicIcon';

interface BudgetAlertBannerProps {
  selectedMonth?: string;
  onSelectCategory?: (categoryId: string) => void;
}

const MAX_VISIBLE_DEFAULT = 3;

export const BudgetAlertBanner: React.FC<BudgetAlertBannerProps> = ({
  selectedMonth,
  onSelectCategory,
}) => {
  const { expenses, budgets, categories, currency, firstDayOfMonth, rollingBudgetEnabled } = useAppContext();
  const [alertSettings, setAlertSettings] = useState<CategoryBudgetAlertSettings>(() =>
    getCategoryBudgetAlertSettings()
  );
  const [dismissedCatAlerts, setDismissedCatAlerts] = useState<Record<string, number>>(() =>
    getDismissedCategoryAlerts()
  );
  const [dismissedGlobalKey, setDismissedGlobalKey] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    const unsubSettings = subscribeBudgetAlertSettings(setAlertSettings);
    const unsubDismissed = subscribeDismissedCategoryAlerts(setDismissedCatAlerts);
    return () => {
      unsubSettings();
      unsubDismissed();
    };
  }, []);

  const activeMonth = selectedMonth || getBudgetMonth(new Date(), firstDayOfMonth || 1);
  const budget = useMemo(() => budgets?.find((b) => b.month === activeMonth), [budgets, activeMonth]);

  const { start: monthStart, end: monthEnd } = useMemo(
    () => getBudgetRange(activeMonth, firstDayOfMonth || 1),
    [activeMonth, firstDayOfMonth]
  );

  const monthExpenses = useMemo(
    () =>
      (expenses || [])
        .filter((e) => {
          if (e.isTransfer) return false;
          const d = safeParseISO(e.date);
          return d >= monthStart && d <= monthEnd;
        })
        .reduce((sum, e) => sum + e.amount, 0),
    [expenses, monthStart, monthEnd]
  );

  const globalLimit = budget?.amount || budget?.totalLimit || 0;
  const globalPct = globalLimit > 0 ? (monthExpenses / globalLimit) * 100 : 0;
  const threshold = alertSettings.thresholdPercent || 80;
  const isGlobalOver = globalPct >= 100;
  const globalKey = `${activeMonth}:${isGlobalOver ? 'over' : 'warn'}`;
  const showGlobalAlert =
    alertSettings.enabled && globalLimit > 0 && globalPct >= threshold && dismissedGlobalKey !== globalKey;

  const categoryAlerts = useMemo(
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
      }),
    [expenses, budgets, categories, firstDayOfMonth, currency, alertSettings, selectedMonth, rollingBudgetEnabled]
  );

  const visibleCategoryAlerts = useMemo(
    () => categoryAlerts.filter((a) => !dismissedCatAlerts[a.id]),
    [categoryAlerts, dismissedCatAlerts]
  );

  if (!showGlobalAlert && visibleCategoryAlerts.length === 0) return null;

  const exceededCount = visibleCategoryAlerts.filter((a) => a.severity === 'exceeded').length;
  const hasExceededCategory = exceededCount > 0;
  const displayedCategoryAlerts = isExpanded
    ? visibleCategoryAlerts
    : visibleCategoryAlerts.slice(0, MAX_VISIBLE_DEFAULT);
  const hiddenCount = Math.max(0, visibleCategoryAlerts.length - MAX_VISIBLE_DEFAULT);

  return (
    <div className="space-y-3" dir="rtl">
      {showGlobalAlert && (
        <div
          className={cn(
            'p-4 rounded-2xl border flex items-start gap-3',
            isGlobalOver
              ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50 text-rose-900 dark:text-rose-200'
              : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/50 text-amber-900 dark:text-amber-200'
          )}
        >
          <div
            className={cn(
              'p-2 rounded-xl shrink-0',
              isGlobalOver
                ? 'bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-300'
                : 'bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300'
            )}
          >
            {isGlobalOver ? <AlertTriangle size={18} /> : <BellRing size={18} />}
          </div>
          <div className="flex-1 text-xs font-bold leading-relaxed">
            {isGlobalOver ? (
              <span>
                تجاوزت الميزانية الشهرية الإجمالية ({Math.round(globalPct)}%): صرفت{' '}
                <strong className="font-mono">{formatCurrency(monthExpenses, currency)}</strong> من أصل{' '}
                <strong className="font-mono">{formatCurrency(globalLimit, currency)}</strong>.
              </span>
            ) : (
              <span>
                تنبيه استباقي: استهلكت <strong className="font-mono">{Math.round(globalPct)}%</strong> من ميزانيتك
                الشهرية ({formatCurrency(monthExpenses, currency)} من أصل {formatCurrency(globalLimit, currency)}).
              </span>
            )}
          </div>
          <button
            type="button"
            aria-label="إغلاق التنبيه"
            onClick={() => setDismissedGlobalKey(globalKey)}
            className="p-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 text-current opacity-60 hover:opacity-100 cursor-pointer shrink-0"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {visibleCategoryAlerts.length > 0 && (
        <div
          className={cn(
            'rounded-2xl border p-4 space-y-3',
            hasExceededCategory
              ? 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/50'
              : 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/50'
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div
                className={cn(
                  'w-8 h-8 rounded-xl flex items-center justify-center shrink-0',
                  hasExceededCategory
                    ? 'bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-300'
                    : 'bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300'
                )}
              >
                {hasExceededCategory ? <AlertTriangle size={16} /> : <BellRing size={16} />}
              </div>
              <div>
                <h4
                  className={cn(
                    'text-xs font-black',
                    hasExceededCategory
                      ? 'text-rose-900 dark:text-rose-200'
                      : 'text-amber-900 dark:text-amber-200'
                  )}
                >
                  {visibleCategoryAlerts.length === 1
                    ? exceededCount === 1
                      ? 'فئة واحدة تجاوزت السقف المحدد'
                      : `فئة واحدة تجاوزت ${threshold}% من ميزانيتها`
                    : `${visibleCategoryAlerts.length} فئات تجاوزت ${threshold}% من الميزانية${
                        exceededCount > 0 ? ` (${exceededCount} تجاوزت السقف)` : ''
                      }`}
                </h4>
              </div>
            </div>

            {hiddenCount > 0 && (
              <button
                type="button"
                onClick={() => setIsExpanded((prev) => !prev)}
                className="text-[11px] font-bold text-slate-700 dark:text-slate-300 hover:underline flex items-center gap-1 cursor-pointer shrink-0"
              >
                <span>{isExpanded ? 'عرض أقل' : `عرض الكل (+${hiddenCount})`}</span>
                {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
            )}
          </div>

          <div className="space-y-2">
            {displayedCategoryAlerts.map((alert) => {
              const isOver = alert.severity === 'exceeded';
              const pctRounded = Math.round(alert.percentage);
              const barWidth = Math.min(100, Math.max(0, alert.percentage));

              return (
                <div
                  key={alert.id}
                  onClick={() => onSelectCategory?.(alert.categoryId)}
                  className={cn(
                    'p-3 rounded-xl bg-white/90 dark:bg-slate-900/80 border flex items-center gap-3 transition-all',
                    onSelectCategory && 'cursor-pointer hover:shadow-xs',
                    isOver
                      ? 'border-rose-200/90 dark:border-rose-900/60'
                      : 'border-amber-200/90 dark:border-amber-900/60'
                  )}
                >
                  <div
                    className={cn(
                      'w-8 h-8 rounded-lg flex items-center justify-center shrink-0',
                      isOver
                        ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                        : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400'
                    )}
                  >
                    <DynamicIcon name={alert.categoryIcon || 'Tag'} size={15} />
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                          {alert.categoryName}
                        </span>
                        <span
                          className={cn(
                            'text-[10px] font-black px-1.5 py-0.5 rounded-full text-white font-mono shrink-0',
                            isOver ? 'bg-rose-500' : 'bg-amber-500'
                          )}
                        >
                          {pctRounded}%
                        </span>
                      </div>
                      <span
                        className={cn(
                          'text-[10px] font-bold font-mono shrink-0',
                          isOver ? 'text-rose-600 dark:text-rose-400' : 'text-amber-700 dark:text-amber-400'
                        )}
                      >
                        {isOver
                          ? `زيادة ${formatCurrency(alert.excess, currency)}`
                          : `متبقي ${formatCurrency(alert.remaining, currency)}`}
                      </span>
                    </div>

                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={cn('h-full rounded-full', isOver ? 'bg-rose-500' : 'bg-amber-500')}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    aria-label={`إغلاق تنبيه ${alert.categoryName}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      dismissCategoryAlert(alert.id);
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                  >
                    <X size={14} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default BudgetAlertBanner;
