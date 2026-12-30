import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useAppContext } from '../store/AppContext';
import {
  CategoryBudgetAlertSettings,
  evaluateCategoryBudgetAlerts,
  getCategoryBudgetAlertSettings,
  subscribeBudgetAlertSettings,
  syncAndDetectNewAlerts,
} from '../utils/budgetAlerts';

const MAX_INDIVIDUAL_TOASTS = 2;

export const CategoryBudgetAlertWatcher: React.FC = () => {
  const { expenses, budgets, categories, firstDayOfMonth, currency, rollingBudgetEnabled } = useAppContext();
  const [settings, setSettings] = useState<CategoryBudgetAlertSettings>(() =>
    getCategoryBudgetAlertSettings()
  );

  useEffect(() => {
    return subscribeBudgetAlertSettings(setSettings);
  }, []);

  useEffect(() => {
    try {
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

      if (settings.toastAlerts) {
        const individual = newlyTriggered.slice(0, MAX_INDIVIDUAL_TOASTS);
        const overflow = newlyTriggered.slice(MAX_INDIVIDUAL_TOASTS);

        individual.forEach((alert) => {
          const isExceeded = alert.severity === 'exceeded';
          toast(alert.message, {
            id: `cat-budget-alert-${alert.id}`,
            icon: isExceeded ? '🚨' : '⚠️',
            duration: isExceeded ? 6500 : 5000,
            position: 'top-center',
          });
        });

        if (overflow.length > 0) {
          const names = overflow
            .slice(0, 3)
            .map((a) => a.categoryName)
            .join('، ');
          toast(`تنبيهات إضافية لـ ${overflow.length} فئات أخرى: ${names}`, {
            id: `cat-budget-alert-summary-${Date.now()}`,
            icon: '⚠️',
            duration: 5500,
            position: 'top-center',
          });
        }
      }
    } catch (err) {
      console.warn('CategoryBudgetAlertWatcher skipped:', err);
    }
  }, [expenses, budgets, categories, firstDayOfMonth, currency, rollingBudgetEnabled, settings]);

  return null;
};

export default CategoryBudgetAlertWatcher;
