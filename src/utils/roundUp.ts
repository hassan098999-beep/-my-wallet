import { AutoRoundUpSetting, Expense, Goal, PaymentMethod } from '../types';

export const ROUND_UP_TAG = 'فكة تلقائية';
export const ROUND_UP_LEGACY_TAG = 'حصالة التوفير التلقائي';
export const ROUND_UP_SWEEP_TAG = 'تفريغ الفكة';

export const ROUND_UP_MULTIPLIERS: number[] = [0.5, 1, 5, 10];

export const DEFAULT_PIGGY_GOAL_NAME = 'حصالة الواقع والفكة النقدية';

/**
 * Calculates the rounded-up spare change using integer millimes
 * to avoid IEEE-754 floating-point drift (e.g. 12.350 % 1).
 */
export function calculateRoundUpAmount(amount: number, multiplier: number = 1): number {
  const safeAmount = Number(amount);
  const safeMultiplier = Number(multiplier);
  if (!Number.isFinite(safeAmount) || safeAmount <= 0) return 0;
  if (!Number.isFinite(safeMultiplier) || safeMultiplier <= 0) return 0;

  const amountMillimes = Math.round(safeAmount * 1000);
  const stepMillimes = Math.round(safeMultiplier * 1000);
  if (stepMillimes <= 0) return 0;

  const remainder = amountMillimes % stepMillimes;
  if (remainder === 0) return 0;

  return (stepMillimes - remainder) / 1000;
}

/**
 * Returns the rounded total (purchase + spare change).
 */
export function getRoundedTotal(amount: number, multiplier: number = 1): number {
  const change = calculateRoundUpAmount(amount, multiplier);
  return Number((amount + change).toFixed(3));
}

/**
 * Checks whether an expense entry is a spare-change round-up deposit.
 */
export function isAutoRoundUpExpense(exp: Expense): boolean {
  if (exp.roundUpSourceExpenseId) return true;
  if (!exp.isTransfer) return false;
  const note = exp.note || '';
  return note.includes(ROUND_UP_TAG) || note.includes(ROUND_UP_LEGACY_TAG);
}

/**
 * Checks whether an expense entry is any piggy bank sweep/round-up transfer.
 */
export function isPiggyTransferExpense(exp: Expense): boolean {
  if (isAutoRoundUpExpense(exp)) return true;
  if (!exp.isTransfer) return false;
  const note = exp.note || '';
  return note.includes(ROUND_UP_SWEEP_TAG) || note.includes('حصالة');
}

/**
 * Finds the best goal to act as the dedicated piggy bank.
 */
export function findPhysicalPiggyGoal(goals: Goal[]): Goal | undefined {
  return (goals || []).find(
    (g) =>
      g.isPhysicalPiggyBank === true ||
      (g.name &&
        (g.name.includes('حصالة الواقع') ||
          g.name.includes('الحصالة الفعلية') ||
          g.name.includes('حصالة') ||
          g.name.includes('فكة')))
  );
}

/**
 * Resolves the target goal for automatic round-up deposits.
 */
export function resolveRoundUpTargetGoal(
  goals: Goal[],
  preferredGoalId?: string
): Goal | undefined {
  if (preferredGoalId) {
    const match = (goals || []).find((g) => g.id === preferredGoalId);
    if (match) return match;
  }
  return findPhysicalPiggyGoal(goals) || (goals || [])[0];
}

/**
 * Checks whether a purchase qualifies for automatic spare-change collection.
 */
export function shouldTriggerAutoRoundUp(params: {
  setting: AutoRoundUpSetting | undefined;
  amount: number;
  isTransfer?: boolean;
  goalId?: string;
  categoryType?: 'need' | 'want' | 'saving';
  paymentMethod?: PaymentMethod;
}): boolean {
  const { setting, amount, isTransfer, goalId, categoryType, paymentMethod } = params;
  if (!setting?.enabled) return false;
  if (isTransfer || goalId) return false;
  if (categoryType === 'saving') return false;
  if (!Number.isFinite(amount) || amount <= 0) return false;

  const minPurchase = Number(setting.minPurchaseAmount) || 0;
  if (minPurchase > 0 && amount < minPurchase) return false;

  if (
    Array.isArray(setting.paymentMethods) &&
    setting.paymentMethods.length > 0 &&
    paymentMethod &&
    !setting.paymentMethods.includes(paymentMethod)
  ) {
    return false;
  }

  return calculateRoundUpAmount(amount, setting.multiplier || 1) > 0;
}
