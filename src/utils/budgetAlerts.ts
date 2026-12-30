import { addDays, differenceInDays, endOfDay, format, startOfDay } from 'date-fns';
import { Budget, BudgetPeriod, Category, Expense } from '../types';
import {
  formatCurrency,
  getBudgetMonth,
  getBudgetRange,
  getWeekRange,
  safeParseISO,
  safeStorage,
} from './index';

export type BudgetAlertSeverity = 'warning' | 'exceeded';

export interface CategoryBudgetAlert {
  id: string; // `${periodKey}:${categoryId}:${severity}`
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
  period: BudgetPeriod;
  periodKey: string;
  limit: number;
  spent: number;
  remaining: number;
  excess: number;
  percentage: number;
  severity: BudgetAlertSeverity;
  thresholdPercent: number;
  safeDailySpend: number;
  remainingDays: number;
  title: string;
  message: string;
  advice: string;
}

export interface CategoryBudgetAlertSettings {
  enabled: boolean;
  thresholdPercent: number;
  toastAlerts: boolean;
  browserNotifications: boolean;
}

export const DEFAULT_BUDGET_ALERT_SETTINGS: CategoryBudgetAlertSettings = {
  enabled: true,
  thresholdPercent: 80,
  toastAlerts: true,
  browserNotifications: true,
};

export const BUDGET_ALERT_THRESHOLD_OPTIONS = [60, 70, 75, 80, 85, 90, 95] as const;

const SETTINGS_KEY = 'masarifi_category_budget_alert_settings';
const FIRED_KEY = 'masarifi_category_budget_alerts_fired';
const DISMISSED_KEY = 'masarifi_category_budget_alerts_dismissed';
const SETTINGS_EVENT = 'masarifi:budgetAlertSettingsChanged';
const DISMISSED_EVENT = 'masarifi:budgetAlertsDismissedChanged';
const MAX_STORED_AGE_MS = 45 * 24 * 60 * 60 * 1000;

function clampThreshold(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return DEFAULT_BUDGET_ALERT_SETTINGS.thresholdPercent;
  return Math.min(99, Math.max(50, Math.round(num)));
}

export function getCategoryBudgetAlertSettings(): CategoryBudgetAlertSettings {
  try {
    const raw = safeStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_BUDGET_ALERT_SETTINGS };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_BUDGET_ALERT_SETTINGS };
    }
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_BUDGET_ALERT_SETTINGS.enabled,
      thresholdPercent: clampThreshold(parsed.thresholdPercent),
      toastAlerts: typeof parsed.toastAlerts === 'boolean' ? parsed.toastAlerts : DEFAULT_BUDGET_ALERT_SETTINGS.toastAlerts,
      browserNotifications:
        typeof parsed.browserNotifications === 'boolean'
          ? parsed.browserNotifications
          : DEFAULT_BUDGET_ALERT_SETTINGS.browserNotifications,
    };
  } catch {
    return { ...DEFAULT_BUDGET_ALERT_SETTINGS };
  }
}

export function saveCategoryBudgetAlertSettings(
  updates: Partial<CategoryBudgetAlertSettings>
): CategoryBudgetAlertSettings {
  const current = getCategoryBudgetAlertSettings();
  const next: CategoryBudgetAlertSettings = {
    enabled: typeof updates.enabled === 'boolean' ? updates.enabled : current.enabled,
    thresholdPercent:
      updates.thresholdPercent !== undefined
        ? clampThreshold(updates.thresholdPercent)
        : current.thresholdPercent,
    toastAlerts: typeof updates.toastAlerts === 'boolean' ? updates.toastAlerts : current.toastAlerts,
    browserNotifications:
      typeof updates.browserNotifications === 'boolean'
        ? updates.browserNotifications
        : current.browserNotifications,
  };
  safeStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SETTINGS_EVENT, { detail: next }));
  }
  return next;
}

export function subscribeBudgetAlertSettings(
  listener: (settings: CategoryBudgetAlertSettings) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handleCustom = () => listener(getCategoryBudgetAlertSettings());
  const handleStorage = (e: StorageEvent) => {
    if (e.key === SETTINGS_KEY) listener(getCategoryBudgetAlertSettings());
  };
  window.addEventListener(SETTINGS_EVENT, handleCustom);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(SETTINGS_EVENT, handleCustom);
    window.removeEventListener('storage', handleStorage);
  };
}

function readTimestampMap(key: string): Record<string, number> {
  try {
    const raw = safeStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const now = Date.now();
    const cleaned: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'number' && Number.isFinite(v) && now - v <= MAX_STORED_AGE_MS) {
        cleaned[k] = v;
      }
    }
    return cleaned;
  } catch {
    return {};
  }
}

function writeTimestampMap(key: string, map: Record<string, number>): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(key, JSON.stringify(map));
    return true;
  } catch {
    return false;
  }
}

export function getDismissedCategoryAlerts(): Record<string, number> {
  return readTimestampMap(DISMISSED_KEY);
}

export function dismissCategoryAlert(alertId: string): void {
  const current = readTimestampMap(DISMISSED_KEY);
  current[alertId] = Date.now();
  const saved = writeTimestampMap(DISMISSED_KEY, current);
  if (saved && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(DISMISSED_EVENT));
  }
}

export function clearDismissedCategoryAlerts(): void {
  safeStorage.removeItem(DISMISSED_KEY);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(DISMISSED_EVENT));
  }
}

export function subscribeDismissedCategoryAlerts(
  listener: (dismissed: Record<string, number>) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handleCustom = () => listener(getDismissedCategoryAlerts());
  const handleStorage = (e: StorageEvent) => {
    if (e.key === DISMISSED_KEY) listener(getDismissedCategoryAlerts());
  };
  window.addEventListener(DISMISSED_EVENT, handleCustom);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(DISMISSED_EVENT, handleCustom);
    window.removeEventListener('storage', handleStorage);
  };
}

export interface EvaluateBudgetAlertsParams {
  expenses: Expense[];
  budgets: Budget[];
  categories: Category[];
  firstDayOfMonth?: number;
  currency?: string;
  settings?: CategoryBudgetAlertSettings;
  overrideMonth?: string;
  now?: Date;
  rollingBudgetEnabled?: boolean;
  ignoreEnabledFlag?: boolean;
}

export function evaluateCategoryBudgetAlerts({
  expenses = [],
  budgets = [],
  categories = [],
  firstDayOfMonth = 1,
  currency = 'TND',
  settings = getCategoryBudgetAlertSettings(),
  overrideMonth,
  now = new Date(),
  rollingBudgetEnabled = true,
  ignoreEnabledFlag = false,
}: EvaluateBudgetAlertsParams): CategoryBudgetAlert[] {
  if (!ignoreEnabledFlag && !settings.enabled) return [];

  const activeMonth = overrideMonth || getBudgetMonth(now, firstDayOfMonth || 1);
  const budget = (budgets || []).find((b) => b.month === activeMonth);
  const categoryBudgets = budget?.categoryBudgets;
  if (!categoryBudgets) return [];

  const categoryPeriods = budget?.categoryPeriods || {};
  const threshold = clampThreshold(settings.thresholdPercent);

  const { start: monthStart, end: monthEnd } = getBudgetRange(activeMonth, firstDayOfMonth || 1);
  const { start: weekStart, end: weekEnd } = getWeekRange(now, 1);
  const weekKey = `week-${format(weekStart, 'yyyy-MM-dd')}`;

  const daysInMonth = Math.max(1, differenceInDays(monthEnd, monthStart) + 1);
  const todayStart = startOfDay(now);
  let remainingDaysInMonth = 0;
  if (todayStart <= startOfDay(monthEnd)) {
    remainingDaysInMonth =
      todayStart < startOfDay(monthStart)
        ? daysInMonth
        : differenceInDays(startOfDay(monthEnd), todayStart) + 1;
  }
  const remainingDaysInWeek = Math.max(1, differenceInDays(startOfDay(weekEnd), todayStart) + 1);

  const categoryMap = new Map<string, Category>();
  for (const cat of categories || []) {
    categoryMap.set(cat.id, cat);
  }

  const monthSpentByCat = new Map<string, number>();
  const weekSpentByCat = new Map<string, number>();

  for (const exp of expenses || []) {
    if (!exp || exp.isTransfer) continue;
    const amt = Number(exp.amount) || 0;
    if (amt <= 0) continue;
    const d = exp.parsedDate instanceof Date && !isNaN(exp.parsedDate.getTime())
      ? exp.parsedDate
      : safeParseISO(exp.date);
    if (d >= monthStart && d <= monthEnd) {
      monthSpentByCat.set(exp.categoryId, (monthSpentByCat.get(exp.categoryId) || 0) + amt);
    }
    if (d >= weekStart && d <= weekEnd) {
      weekSpentByCat.set(exp.categoryId, (weekSpentByCat.get(exp.categoryId) || 0) + amt);
    }
  }

  const alerts: CategoryBudgetAlert[] = [];

  for (const [catId, rawLimit] of Object.entries(categoryBudgets)) {
    const limit = Number(rawLimit) || 0;
    if (limit <= 0) continue;

    const category = categoryMap.get(catId);
    // Exclude savings categories — reaching 80%+ of a saving target is positive, not overspending.
    if (category?.type === 'saving') continue;

    const period: BudgetPeriod = categoryPeriods[catId] === 'weekly' ? 'weekly' : 'monthly';
    let effectiveLimit = limit;

    if (period === 'weekly' && rollingBudgetEnabled && !overrideMonth) {
      const weeks: { start: Date; end: Date }[] = [];
      let curStart = new Date(monthStart);
      let weekGuard = 0;
      while (curStart <= monthEnd && weekGuard < 10) {
        const curEnd = new Date(Math.min(monthEnd.getTime(), addDays(curStart, 6).getTime()));
        weeks.push({ start: curStart, end: curEnd });
        curStart = addDays(curEnd, 1);
        weekGuard++;
      }
      const currentWeekIndex = weeks.findIndex(
        (w) => now >= startOfDay(w.start) && now <= endOfDay(w.end)
      );
      if (currentWeekIndex > 0) {
        let pastSurplusDeficit = 0;
        for (let k = 0; k < currentWeekIndex; k++) {
          const w = weeks[k];
          const wStart = startOfDay(w.start);
          const wEnd = endOfDay(w.end);
          let wSpent = 0;
          for (const exp of expenses || []) {
            if (!exp || exp.isTransfer || exp.categoryId !== catId) continue;
            const d = safeParseISO(exp.date);
            if (d >= wStart && d <= wEnd) {
              wSpent += Number(exp.amount) || 0;
            }
          }
          const weekLimit = budget?.categoryWeeklyBudgets?.[catId]?.[k] ?? limit;
          pastSurplusDeficit += weekLimit - wSpent;
        }
        const currentWeekLimit = budget?.categoryWeeklyBudgets?.[catId]?.[currentWeekIndex] ?? limit;
        effectiveLimit = Math.max(0, currentWeekLimit + pastSurplusDeficit);
      }
    }

    if (effectiveLimit <= 0) continue;

    const spent = period === 'weekly' ? weekSpentByCat.get(catId) || 0 : monthSpentByCat.get(catId) || 0;
    const percentage = (spent / effectiveLimit) * 100;

    if (percentage < threshold) continue;

    const severity: BudgetAlertSeverity = percentage >= 100 ? 'exceeded' : 'warning';
    const remaining = Math.max(0, effectiveLimit - spent);
    const excess = Math.max(0, spent - effectiveLimit);
    const remainingDays = period === 'weekly' ? remainingDaysInWeek : remainingDaysInMonth;
    const safeDailySpend = remainingDays > 0 && remaining > 0 ? remaining / remainingDays : 0;
    const periodKey = period === 'weekly' ? weekKey : activeMonth;
    const categoryName = category?.name || 'فئة';
    const periodLabel = period === 'weekly' ? 'الأسبوعية' : 'الشهرية';
    const pctRounded = Math.round(percentage);

    const title =
      severity === 'exceeded'
        ? `تجاوزت ميزانية "${categoryName}" (${pctRounded}%)`
        : `تحذير: "${categoryName}" بلغت ${pctRounded}% من السقف`;

    const message =
      severity === 'exceeded'
        ? `صرفت ${formatCurrency(spent, currency)} من أصل ${formatCurrency(effectiveLimit, currency)} في ميزانية ${categoryName} ${periodLabel}، بزيادة ${formatCurrency(excess, currency)}.`
        : `استهلكت ${formatCurrency(spent, currency)} من أصل ${formatCurrency(effectiveLimit, currency)} في ميزانية ${categoryName} ${periodLabel}. المتبقي ${formatCurrency(remaining, currency)} فقط.`;

    const advice =
      severity === 'exceeded'
        ? `أوقف المصاريف غير الضرورية في هذه الفئة أو راجع سقفها المخصص من صفحة الميزانية.`
        : remainingDays > 0
        ? `الحد اليومي الآمن لما تبقى (${remainingDays} يوم): ${formatCurrency(safeDailySpend, currency)}/يوم.`
        : `حاول الإبقاء على مصاريف هذه الفئة ضمن المتبقي (${formatCurrency(remaining, currency)}).`;

    alerts.push({
      id: `${periodKey}:${catId}:${severity}`,
      categoryId: catId,
      categoryName,
      categoryColor: category?.color || '#f59e0b',
      categoryIcon: category?.icon || 'Tag',
      period,
      periodKey,
      limit: effectiveLimit,
      spent,
      remaining,
      excess,
      percentage,
      severity,
      thresholdPercent: threshold,
      safeDailySpend,
      remainingDays,
      title,
      message,
      advice,
    });
  }

  return alerts.sort((a, b) => {
    if (a.severity !== b.severity) {
      return a.severity === 'exceeded' ? -1 : 1;
    }
    return b.percentage - a.percentage;
  });
}

/**
 * Syncs the current active alerts against persisted fired/dismissed records.
 * - Returns only newly crossed alert milestones (`periodKey:categoryId:severity`).
 * - Clears fired & dismissed records when a category drops back below the threshold
 *   (e.g., after deleting an expense or raising the budget) so crossing again re-triggers.
 * - Keeps the `warning` milestone marked fired while `exceeded` is active to avoid
 *   re-firing a lower-tier warning if the user trims a single expense from 105% to 90%.
 */
export function syncAndDetectNewAlerts(
  alerts: CategoryBudgetAlert[],
  settings: CategoryBudgetAlertSettings = getCategoryBudgetAlertSettings()
): CategoryBudgetAlert[] {
  if (!settings.enabled) return [];

  const now = Date.now();
  const prevFired = readTimestampMap(FIRED_KEY);
  const nextFired: Record<string, number> = {};
  const activeIds = new Set<string>();
  const activeCategoryPeriods = new Set<string>();
  const newlyTriggered: CategoryBudgetAlert[] = [];

  for (const alert of alerts) {
    activeIds.add(alert.id);
    activeCategoryPeriods.add(`${alert.periodKey}:${alert.categoryId}`);
  }

  // Keep still-active fired keys (plus warning key while exceeded is active in same period)
  for (const [key, ts] of Object.entries(prevFired)) {
    const parts = key.split(':');
    const sev = parts[parts.length - 1];
    const catPeriod = parts.slice(0, -1).join(':');
    if (activeIds.has(key) || (sev === 'warning' && activeCategoryPeriods.has(catPeriod))) {
      nextFired[key] = ts;
    }
  }

  // Detect newly crossed milestones
  for (const alert of alerts) {
    if (!nextFired[alert.id]) {
      newlyTriggered.push(alert);
      nextFired[alert.id] = now;
      // If it jumped straight from <80% to >=100%, mark warning fired too so
      // reducing spend later from 105% to 90% doesn't fire a surprise warning.
      if (alert.severity === 'exceeded') {
        nextFired[`${alert.periodKey}:${alert.categoryId}:warning`] = now;
      }
    }
  }

  const firedChanged =
    Object.keys(prevFired).length !== Object.keys(nextFired).length ||
    Object.keys(nextFired).some((k) => prevFired[k] !== nextFired[k]);

  if (firedChanged) {
    writeTimestampMap(FIRED_KEY, nextFired);
  }

  // Also re-arm dismissed records when a category drops back into the safe zone
  const prevDismissed = readTimestampMap(DISMISSED_KEY);
  let dismissedChanged = false;
  const nextDismissed: Record<string, number> = {};
  for (const [key, ts] of Object.entries(prevDismissed)) {
    const parts = key.split(':');
    const sev = parts[parts.length - 1];
    const catPeriod = parts.slice(0, -1).join(':');
    if (activeIds.has(key) || (sev === 'warning' && activeCategoryPeriods.has(catPeriod))) {
      nextDismissed[key] = ts;
    } else {
      dismissedChanged = true;
    }
  }
  if (dismissedChanged) {
    const saved = writeTimestampMap(DISMISSED_KEY, nextDismissed);
    if (saved && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(DISMISSED_EVENT));
    }
  }

  return newlyTriggered;
}

export type BrowserNotificationPermission = NotificationPermission | 'unsupported';

export function getBrowserNotificationPermission(): BrowserNotificationPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function sendBrowserBudgetNotification(
  alert: CategoryBudgetAlert,
  settings: CategoryBudgetAlertSettings = getCategoryBudgetAlertSettings()
): void {
  if (!settings.enabled || !settings.browserNotifications) return;
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const options: NotificationOptions = {
    body: alert.message,
    icon: '/icon-192.png',
    tag: `masarifi-cat-budget-${alert.id}`,
    lang: 'ar',
    dir: 'rtl',
  };

  try {
    const notification = new Notification(alert.title, options);
    notification.onclick = () => {
      try {
        window.focus();
      } catch {}
      notification.close();
    };
  } catch {
    // Skip serviceWorker.ready fallback since legacy SWs are being unregistered
  }
}
