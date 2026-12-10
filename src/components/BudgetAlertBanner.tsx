import React from 'react';
import { Bell, AlertTriangle } from 'lucide-react';
import { useAppContext } from '../store/AppContext';
import { formatCurrency, getBudgetMonth } from '../utils';

export const BudgetAlertBanner: React.FC = () => {
  const { expenses, budgets, currency, firstDayOfMonth } = useAppContext();
  const currentMonth = getBudgetMonth(new Date(), firstDayOfMonth || 1);
  const budget = budgets?.find(b => b.month === currentMonth);

  if (!budget) return null;

  const monthExpenses = expenses
    .filter(e => !e.isTransfer && e.date.startsWith(currentMonth))
    .reduce((sum, e) => sum + e.amount, 0);

  const budgetLimit = budget.amount || budget.totalLimit || 1000;
  const percentage = (monthExpenses / budgetLimit) * 100;

  if (percentage < 75) return null;

  const isOver = percentage >= 100;

  return (
    <div className={`p-4 rounded-2xl border flex items-center gap-3 ${
      isOver 
        ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50 text-rose-800 dark:text-rose-300' 
        : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/50 text-amber-800 dark:text-amber-300'
    }`}>
      <div className={`p-2 rounded-xl shrink-0 ${isOver ? 'bg-rose-100 text-rose-600' : 'bg-amber-100 text-amber-600'}`}>
        {isOver ? <AlertTriangle size={20} /> : <Bell size={20} />}
      </div>
      <div className="flex-1 text-xs font-bold leading-relaxed">
        {isOver ? (
          <span>تنبيه هام: لقد تجاوزت الميزانية الشهرية المحددة! إجمالي المصاريف ({formatCurrency(monthExpenses, currency)}) تجاوز السقف ({formatCurrency(budgetLimit, currency)}).</span>
        ) : (
          <span>تنبيه استباقي: لقد استهلكت {percentage.toFixed(0)}% من ميزانيتك الشهرية ({formatCurrency(monthExpenses, currency)} من {formatCurrency(budgetLimit, currency)}).</span>
        )}
      </div>
    </div>
  );
};

export default BudgetAlertBanner;
