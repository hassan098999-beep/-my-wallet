import { Expense, Goal, Income } from '../types';

export const DEFAULT_EMERGENCY_FUND_NAME = 'صندوق الطوارئ';
export const EMERGENCY_QUICK_AMOUNTS = [10, 20, 50, 100] as const;

export const roundAmount3 = (value: number): number =>
  Number((Number.isFinite(value) ? value : 0).toFixed(3));

export const findEmergencyFundGoal = (goals: Goal[]): Goal | undefined => {
  const list = goals || [];
  return (
    list.find((g) => !g.isPhysicalPiggyBank && g.isEmergencyFund) ||
    list.find((g) => g.isEmergencyFund) ||
    list.find(
      (g) =>
        !g.isPhysicalPiggyBank &&
        (g.name.includes('طوارئ') || g.name.includes('أمان'))
    )
  );
};

export const getSuggestedEmergencyTarget = (
  monthlyAvgExpense: number,
  months = 3
): number => {
  if (!Number.isFinite(monthlyAvgExpense) || monthlyAvgExpense <= 0) {
    return months === 6 ? 3000 : 1500;
  }
  const raw = monthlyAvgExpense * months;
  return Math.max(100, Math.round(raw / 50) * 50);
};

export const getEmergencyCoverageMonths = (
  currentAmount: number,
  monthlyAvgExpense: number
): number => {
  if (!Number.isFinite(monthlyAvgExpense) || monthlyAvgExpense <= 0) return 0;
  if (!Number.isFinite(currentAmount) || currentAmount <= 0) return 0;
  return Number((currentAmount / monthlyAvgExpense).toFixed(1));
};

export const getEmergencyFundProgress = (goal: Goal) => {
  const current = Math.max(0, Number(goal.currentAmount) || 0);
  const target = Math.max(1, Number(goal.targetAmount) || 1);
  const remaining = Math.max(0, roundAmount3(target - current));
  const pct = Math.min(100, Math.round((current / target) * 100));
  const isComplete = current >= target;
  return { current, target, remaining, pct, isComplete };
};

export interface EmergencyFundActivityItem {
  id: string;
  kind: 'deposit' | 'withdrawal';
  amount: number;
  date: string;
  note: string;
  createdAt?: string;
}

export const buildEmergencyFundActivity = (
  goalId: string,
  expenses: Expense[],
  income: Income[],
  limit = 5
): EmergencyFundActivityItem[] => {
  const deposits: EmergencyFundActivityItem[] = (expenses || [])
    .filter((e) => e.goalId === goalId)
    .map((e) => ({
      id: `dep-${e.id}`,
      kind: 'deposit',
      amount: Number(e.amount) || 0,
      date: e.date,
      note: e.note || 'إيداع في صندوق الطوارئ',
      createdAt: e.createdAt,
    }));

  const withdrawals: EmergencyFundActivityItem[] = (income || [])
    .filter((i) => i.goalId === goalId)
    .map((i) => ({
      id: `wdr-${i.id}`,
      kind: 'withdrawal',
      amount: Number(i.amount) || 0,
      date: i.date,
      note: i.note || i.source || 'سحب طارئ من الصندوق',
      createdAt: i.createdAt,
    }));

  return [...deposits, ...withdrawals]
    .sort((a, b) => {
      const dateCmp = (b.date || '').localeCompare(a.date || '');
      if (dateCmp !== 0) return dateCmp;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    })
    .slice(0, limit);
};
