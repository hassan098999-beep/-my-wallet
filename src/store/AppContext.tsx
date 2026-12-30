import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import toast from 'react-hot-toast';
import { showUndoToast } from '../utils/undoToast';
import { addDays, addWeeks, addMonths, addYears } from 'date-fns';
import {
  Expense,
  Income,
  Category,
  Account,
  Budget,
  Goal,
  Debt,
  Gamaeya,
  GamaeyaPayment,
  RecurringExpense,
  RecurringInterval,
  Achievement,
  AutoRoundUpSetting,
  SmartSavingChallenge,
  PaymentMethod,
} from '../types';
import { formatCurrency, safeStorage } from '../utils';
import {
  DEFAULT_PIGGY_GOAL_NAME,
  ROUND_UP_TAG,
  calculateRoundUpAmount,
  isAutoRoundUpExpense,
  resolveRoundUpTargetGoal,
  shouldTriggerAutoRoundUp,
} from '../utils/roundUp';
import {
  AccentPresetId,
  DEFAULT_ACCENT_COLOR,
  DEFAULT_CUSTOM_ACCENT_HEX,
  DEFAULT_DARK_TONE,
  DEFAULT_DENSITY,
  DEFAULT_FONT_SCALE,
  DarkToneId,
  DensityId,
  FontScaleId,
  THEME_STORAGE_KEYS,
  applyThemePreferences,
  isAccentPresetId,
  isDarkToneId,
  isDensityId,
  isFontScaleId,
  loadStoredThemePreferences,
} from '../utils/themePreferences';
import { ACHIEVEMENTS } from '../constants/achievements';
import { evaluateAchievements } from '../utils/achievements';
import {
  DEFAULT_CATEGORIES,
  TUNISIAN_FAMILY_TEMPLATE_CATEGORIES,
  normalizeArabic,
  normalizeCategoryName,
  resolveIconName,
} from '../constants/categoryCatalog';

interface AppContextType {
  expenses: Expense[];
  income: Income[];
  categories: Category[];
  accounts: Account[];
  budgets: Budget[];
  goals: Goal[];
  debts: Debt[];
  gamaeyaList: Gamaeya[];
  gamaeyas: Gamaeya[];
  recurringExpenses: RecurringExpense[];
  currency: string;
  setCurrency: (curr: string) => void;
  hasCompletedOnboarding: boolean;
  completeOnboarding: () => void;
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
  accentColor: AccentPresetId;
  setAccentColor: (accent: AccentPresetId) => void;
  customAccentHex: string;
  setCustomAccentHex: (hex: string) => void;
  darkTone: DarkToneId;
  setDarkTone: (tone: DarkToneId) => void;
  fontScale: FontScaleId;
  setFontScale: (scale: FontScaleId) => void;
  density: DensityId;
  setDensity: (density: DensityId) => void;
  resetAppearance: () => void;
  userName: string;
  setUserName: (name: string) => void;
  achievements: Achievement[];
  bestStreak: number;
  autoRoundUpSetting: AutoRoundUpSetting;
  updateAutoRoundUpSetting: (setting: AutoRoundUpSetting) => void;
  activeChallenge?: SmartSavingChallenge;
  updateActiveChallenge: (challenge: SmartSavingChallenge | undefined) => void;
  offlineMode: boolean;
  toggleOfflineMode: (enabled?: boolean) => void;
  isPinSet: boolean;
  isLocked: boolean;
  lockApp: () => void;
  autoLockMinutes: number;
  setAutoLockMinutes: (minutes: number) => void;
  lastBackupAt: string | null;
  recordBackupNow: (iso?: string) => void;
  hideBalances: boolean;
  toggleHideBalances: () => void;
  setAppPin: (pin: string | null) => Promise<boolean>;
  verifyAppPin: (pin: string) => Promise<boolean>;
  pinLockoutUntil: number;
  user: { email: string; displayName?: string; uid?: string } | null;
  isAuthReady: boolean;
  setIsAddModalOpen: (open: boolean) => void;
  setEditingExpense: (exp: Expense | null) => void;
  setInitialGoalId: (id: string | null) => void;
  setInitialModalType: (type: 'expense' | 'income' | 'transfer' | null) => void;
  setInitialModalTemplate: (tpl: QuickModalTemplate | null) => void;
  login: (email?: string) => void;
  logout: () => void;
  addExpense: (exp: Omit<Expense, 'id'>) => Promise<Expense>;
  updateExpense: (id: string, updates: Partial<Expense>) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  bulkUpdateExpenses: (ids: string[], updates: Partial<Expense>) => Promise<void>;
  bulkUpdateIncome: (ids: string[], updates: Partial<Income>) => Promise<void>;
  bulkDeleteTransactions: (expenseIds: string[], incomeIds: string[]) => Promise<void>;
  addIncome: (inc: Omit<Income, 'id' | 'createdAt'> & { createdAt?: string }) => Promise<Income>;
  updateIncome: (id: string, updates: Partial<Income>) => Promise<void>;
  deleteIncome: (id: string) => Promise<void>;
  addRecurringExpense: (exp: Omit<RecurringExpense, 'id'>) => Promise<void>;
  updateRecurringExpense: (id: string, updates: Partial<RecurringExpense>) => Promise<void>;
  deleteRecurringExpense: (id: string) => Promise<void>;
  payRecurringExpenseNow: (id: string, accountId?: string) => Promise<void>;
  addCategory: (cat: Omit<Category, 'id'>, options?: { silent?: boolean }) => Promise<Category>;
  updateCategory: (id: string, updates: Partial<Category>) => Promise<void>;
  deleteCategory: (id: string, reassignToCategoryId?: string) => Promise<void>;
  reorderCategories: (orderedCategories: Category[]) => Promise<void>;
  renameSubcategory: (categoryId: string, oldName: string, newName: string) => Promise<void>;
  addAccount: (acc: Omit<Account, 'id'>) => Promise<void>;
  updateAccount: (id: string, updates: Partial<Account>) => Promise<void>;
  deleteAccount: (id: string) => Promise<void>;
  transferAccount: (fromId: string, toId: string, amount: number, date?: string, note?: string) => Promise<void>;
  reconcileAccount: (
    id: string,
    actualBalance: number,
    note?: string,
    options?: {
      date?: string;
      categoryId?: string;
      paymentMethod?: Expense['paymentMethod'];
      logAdjustment?: boolean;
    }
  ) => Promise<void>;
  splitExpense: (expenseId: string, parts: { categoryId: string; amount: number; subcategoryId?: string; note?: string }[]) => Promise<void>;
  addDebt: (debt: Omit<Debt, 'id'>) => Promise<Debt>;
  addDebtPayment: (id: string, amount: number, note?: string, accountId?: string) => Promise<void>;
  toggleDebtPaid: (id: string) => Promise<void>;
  deleteDebt: (id: string) => Promise<void>;
  restoreDebt: (id: string, snapshot: Debt) => Promise<void>;
  addGamaeya: (gamaeya: Omit<Gamaeya, 'id' | 'status'> & { status?: 'active' | 'completed' }) => Promise<void>;
  payGamaeyaMonth: (id: string, monthNum: number) => Promise<void>;
  receiveGamaeyaPayout: (gamaeyaId: string) => Promise<void>;
  deleteGamaeya: (id: string) => Promise<void>;
  addGoal: (goal: Omit<Goal, 'id'>) => Promise<Goal>;
  updateGoal: (id: string, updates: Partial<Goal>) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
  setBudget: (budget: Budget) => Promise<void>;
  dailyBudget: number;
  setDailyBudget: (budget: number) => void;
  rollingBudgetEnabled: boolean;
  setRollingBudgetEnabled: (enabled: boolean) => void;
  firstDayOfMonth: number;
  notifications: any[];
  removeNotification: (id: string) => void;
  aiInsights?: any;
  updateAIInsights: (insights: any) => void;
  exportData: (format?: 'json' | 'csv') => void;
  importData: (jsonString: string, options?: { mode?: 'replace' | 'merge' }) => boolean;
  resetData: (options?: { silent?: boolean }) => void;
  migrateAugustDataToSeptember: (force?: boolean) => void;
  migrateSeptemberDataToAugust: (force?: boolean) => void;
  applyTunisianFamilyTemplate: () => Promise<void>;
}

const CATEGORIES_STORAGE_KEY = 'masarifi_categories_v1';
const DATA_RESET_FLAG_KEY = 'masarifi_data_reset_v1';
const STORAGE_KEYS = {
  expenses: 'masarifi_expenses_v1',
  income: 'masarifi_income_v1',
  accounts: 'masarifi_accounts_v1',
  budgets: 'masarifi_budgets_v1',
  goals: 'masarifi_goals_v1',
  debts: 'masarifi_debts_v1',
  gamaeyas: 'masarifi_gamaeyas_v1',
  recurring: 'masarifi_recurring_v1',
  currency: 'masarifi_currency_v1',
} as const;

const PRESERVED_STORAGE_KEYS = new Set<string>([
  'masarifi_onboarding_completed',
  'masarifi_theme',
  'masarifi_user_email',
  'masarifi_user_name',
  'masarifi_offline_mode',
  'masarifi_app_pin',
  'masarifi_app_pin_lockout',
  'gemini_api_key',
]);

const PIN_STORAGE_KEY = 'masarifi_app_pin';
const PIN_LOCKOUT_STORAGE_KEY = 'masarifi_app_pin_lockout';
const PIN_HASH_PREFIX = 'sha256$';
const MAX_PIN_ATTEMPTS = 5;
const BASE_LOCKOUT_MS = 30_000;

interface PinLockoutState {
  attempts: number;
  lockoutCount: number;
  lockoutUntil: number;
}

const EMPTY_PIN_LOCKOUT: PinLockoutState = { attempts: 0, lockoutCount: 0, lockoutUntil: 0 };

function isHashedPin(value: string | null): value is string {
  return Boolean(value && /^sha256\$[0-9a-f]+\$[0-9a-f]{64}$/i.test(value));
}

function isLegacyPlainPin(value: string | null): value is string {
  return Boolean(value && /^\d{4}$/.test(value));
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function generateSaltHex(length = 16): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

async function hashPinWithSalt(pin: string, saltHex: string): Promise<string> {
  const data = new TextEncoder().encode(`${saltHex}:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return `${PIN_HASH_PREFIX}${saltHex}$${bytesToHex(new Uint8Array(digest))}`;
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function loadPinLockoutState(): PinLockoutState {
  try {
    const raw = safeStorage.getItem(PIN_LOCKOUT_STORAGE_KEY);
    if (!raw) return { ...EMPTY_PIN_LOCKOUT };
    const parsed = JSON.parse(raw);
    const attempts = Number(parsed?.attempts);
    const lockoutCount = Number(parsed?.lockoutCount);
    const lockoutUntil = Number(parsed?.lockoutUntil);
    return {
      attempts: Number.isFinite(attempts) && attempts >= 0 ? Math.floor(attempts) : 0,
      lockoutCount: Number.isFinite(lockoutCount) && lockoutCount >= 0 ? Math.floor(lockoutCount) : 0,
      lockoutUntil: Number.isFinite(lockoutUntil) && lockoutUntil >= 0 ? Math.floor(lockoutUntil) : 0,
    };
  } catch {
    return { ...EMPTY_PIN_LOCKOUT };
  }
}

function savePinLockoutState(state: PinLockoutState): void {
  if (state.attempts === 0 && state.lockoutCount === 0 && state.lockoutUntil === 0) {
    safeStorage.removeItem(PIN_LOCKOUT_STORAGE_KEY);
  } else {
    safeStorage.setItem(PIN_LOCKOUT_STORAGE_KEY, JSON.stringify(state));
  }
}

function loadStoredArray<T>(key: string, fallback: () => T[]): T[] {
  try {
    const raw = safeStorage.getItem(key);
    if (raw === null) return fallback();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback();
  } catch {
    return fallback();
  }
}

function sortCategoriesByOrder(list: Category[]): Category[] {
  return [...list].sort((a, b) => (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER));
}

function loadInitialCategories(): Category[] {
  try {
    const raw = safeStorage.getItem(CATEGORIES_STORAGE_KEY);
    if (!raw) return DEFAULT_CATEGORIES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_CATEGORIES;
    const valid = parsed
      .filter((item): item is Category => Boolean(item && typeof item.id === 'string' && typeof item.name === 'string'))
      .map((item, idx): Category => ({
        ...item,
        color: typeof item.color === 'string' && item.color ? item.color : '#10b981',
        icon: resolveIconName(item.icon),
        type: item.type === 'want' || item.type === 'saving' ? item.type : 'need',
        subcategories: Array.isArray(item.subcategories)
          ? item.subcategories.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).map((s) => s.trim())
          : [],
        order: typeof item.order === 'number' ? item.order : idx,
      }));
    return valid.length > 0 ? sortCategoriesByOrder(valid) : DEFAULT_CATEGORIES;
  } catch {
    return DEFAULT_CATEGORIES;
  }
}

const DEFAULT_ACCOUNTS: Account[] = [
  { id: 'cash', name: 'السيولة النقدية (البيت)', balance: 450, type: 'cash' },
  { id: 'bank', name: 'حساب البنك (BIAT / BH)', balance: 1850, type: 'bank' }
];

const DEFAULT_GOALS: Goal[] = [
  { id: 'goal-1', name: 'حصالة الواقع والمدخرات 🪙', targetAmount: 1000, currentAmount: 320, deadline: '2026-12-31', isPhysicalPiggyBank: true, color: '#10b981', icon: 'Coins' }
];

function createDefaultAccounts(zeroed = false): Account[] {
  return DEFAULT_ACCOUNTS.map(acc => ({
    ...acc,
    balance: zeroed ? 0 : acc.balance,
  }));
}

function createDefaultGoals(): Goal[] {
  return DEFAULT_GOALS.map(goal => ({ ...goal }));
}

function createDefaultCategories(): Category[] {
  return DEFAULT_CATEGORIES.map((cat, idx) => ({
    ...cat,
    subcategories: [...(cat.subcategories || [])],
    order: typeof cat.order === 'number' ? cat.order : idx,
  }));
}

const DEFAULT_ROUND_UP: AutoRoundUpSetting = {
  enabled: false,
  targetGoalId: 'goal-1',
  multiplier: 1,
  deductFromAccount: true,
  paymentMethods: [],
  minPurchaseAmount: 0,
};

function advanceRecurringDate(interval: RecurringInterval, currentDate: string): string {
  const base = currentDate ? new Date(currentDate) : new Date();
  const safeBase = Number.isNaN(base.getTime()) ? new Date() : base;
  const next =
    interval === 'daily'
      ? addDays(safeBase, 1)
      : interval === 'weekly'
      ? addWeeks(safeBase, 1)
      : interval === 'yearly'
      ? addYears(safeBase, 1)
      : addMonths(safeBase, 1);
  return next.toISOString().split('T')[0];
}

export interface QuickModalTemplate {
  categoryId: string;
  subcategoryId?: string;
  amount: string;
  note?: string;
  accountId?: string;
  paymentMethod?: PaymentMethod;
}

interface AddModalStateContextType {
  isAddModalOpen: boolean;
  setIsAddModalOpen: (open: boolean) => void;
  editingExpense: Expense | null;
  setEditingExpense: (exp: Expense | null) => void;
  initialGoalId: string | null;
  setInitialGoalId: (id: string | null) => void;
  initialModalType: 'expense' | 'income' | 'transfer' | null;
  setInitialModalType: (type: 'expense' | 'income' | 'transfer' | null) => void;
  initialModalTemplate: QuickModalTemplate | null;
  setInitialModalTemplate: (tpl: QuickModalTemplate | null) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);
const AddModalStateContext = createContext<AddModalStateContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [expenses, setExpenses] = useState<Expense[]>(() => loadStoredArray<Expense>(STORAGE_KEYS.expenses, () => []));
  const [income, setIncome] = useState<Income[]>(() => loadStoredArray<Income>(STORAGE_KEYS.income, () => []));
  const [categories, setCategories] = useState<Category[]>(loadInitialCategories);
  const [accounts, setAccounts] = useState<Account[]>(() =>
    loadStoredArray<Account>(STORAGE_KEYS.accounts, () =>
      createDefaultAccounts(safeStorage.getItem(DATA_RESET_FLAG_KEY) === 'true')
    )
  );
  const [budgets, setBudgets] = useState<Budget[]>(() => loadStoredArray<Budget>(STORAGE_KEYS.budgets, () => []));
  const [goals, setGoals] = useState<Goal[]>(() =>
    loadStoredArray<Goal>(STORAGE_KEYS.goals, () =>
      safeStorage.getItem(DATA_RESET_FLAG_KEY) === 'true' ? [] : createDefaultGoals()
    )
  );
  const [debts, setDebts] = useState<Debt[]>(() => loadStoredArray<Debt>(STORAGE_KEYS.debts, () => []));
  const [gamaeyaList, setGamaeyaList] = useState<Gamaeya[]>(() => loadStoredArray<Gamaeya>(STORAGE_KEYS.gamaeyas, () => []));
  const [recurringExpenses, setRecurringExpenses] = useState<RecurringExpense[]>(() =>
    loadStoredArray<RecurringExpense>(STORAGE_KEYS.recurring, () => [])
  );
  const [currency, setCurrency] = useState(() => safeStorage.getItem(STORAGE_KEYS.currency) || 'TND');

  const persistJson = (key: string, value: unknown) => {
    try {
      safeStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      console.error(`Failed to persist ${key}:`, err);
    }
  };

  useEffect(() => { persistJson(STORAGE_KEYS.expenses, expenses); }, [expenses]);
  useEffect(() => { persistJson(STORAGE_KEYS.income, income); }, [income]);
  useEffect(() => { persistJson(CATEGORIES_STORAGE_KEY, categories); }, [categories]);
  useEffect(() => { persistJson(STORAGE_KEYS.accounts, accounts); }, [accounts]);
  useEffect(() => { persistJson(STORAGE_KEYS.budgets, budgets); }, [budgets]);
  useEffect(() => { persistJson(STORAGE_KEYS.goals, goals); }, [goals]);
  useEffect(() => { persistJson(STORAGE_KEYS.debts, debts); }, [debts]);
  useEffect(() => { persistJson(STORAGE_KEYS.gamaeyas, gamaeyaList); }, [gamaeyaList]);
  useEffect(() => { persistJson(STORAGE_KEYS.recurring, recurringExpenses); }, [recurringExpenses]);
  useEffect(() => { safeStorage.setItem(STORAGE_KEYS.currency, currency); }, [currency]);
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState<boolean>(() => {
    return safeStorage.getItem('masarifi_onboarding_completed') === 'true';
  });
  const completeOnboarding = useCallback(() => {
    setHasCompletedOnboarding(true);
    safeStorage.setItem('masarifi_onboarding_completed', 'true');
    toast.success('✨ أهلاً بك! تم بدء رحلتك المالية بنجاح');
  }, []);
  const initialThemePrefs = useMemo(() => loadStoredThemePreferences(), []);
  const [theme, setThemeState] = useState<'light' | 'dark'>(initialThemePrefs.theme);
  const [accentColor, setAccentColorState] = useState<AccentPresetId>(initialThemePrefs.accentColor);
  const [customAccentHex, setCustomAccentHexState] = useState<string>(initialThemePrefs.customAccentHex);
  const [darkTone, setDarkToneState] = useState<DarkToneId>(initialThemePrefs.darkTone);
  const [fontScale, setFontScaleState] = useState<FontScaleId>(initialThemePrefs.fontScale);
  const [density, setDensityState] = useState<DensityId>(initialThemePrefs.density);

  const setTheme = useCallback((next: 'light' | 'dark') => {
    setThemeState(next);
    safeStorage.setItem(THEME_STORAGE_KEYS.mode, next);
  }, []);
  const setAccentColor = useCallback((next: AccentPresetId) => {
    setAccentColorState(next);
    safeStorage.setItem(THEME_STORAGE_KEYS.accent, next);
  }, []);
  const setCustomAccentHex = useCallback((hex: string) => {
    setCustomAccentHexState(hex);
    safeStorage.setItem(THEME_STORAGE_KEYS.customHex, hex);
    setAccentColorState('custom');
    safeStorage.setItem(THEME_STORAGE_KEYS.accent, 'custom');
  }, []);
  const setDarkTone = useCallback((next: DarkToneId) => {
    setDarkToneState(next);
    safeStorage.setItem(THEME_STORAGE_KEYS.darkTone, next);
  }, []);
  const setFontScale = useCallback((next: FontScaleId) => {
    setFontScaleState(next);
    safeStorage.setItem(THEME_STORAGE_KEYS.fontScale, next);
  }, []);
  const setDensity = useCallback((next: DensityId) => {
    setDensityState(next);
    safeStorage.setItem(THEME_STORAGE_KEYS.density, next);
  }, []);
  const resetAppearance = useCallback(() => {
    setAccentColor(DEFAULT_ACCENT_COLOR);
    setCustomAccentHexState(DEFAULT_CUSTOM_ACCENT_HEX);
    safeStorage.setItem(THEME_STORAGE_KEYS.customHex, DEFAULT_CUSTOM_ACCENT_HEX);
    setDarkTone(DEFAULT_DARK_TONE);
    setFontScale(DEFAULT_FONT_SCALE);
    setDensity(DEFAULT_DENSITY);
    toast.success('تمت استعادة إعدادات المظهر الافتراضية');
  }, [setAccentColor, setDarkTone, setFontScale, setDensity]);

  useEffect(() => {
    applyThemePreferences({ theme, accentColor, customAccentHex, darkTone, fontScale, density });
  }, [theme, accentColor, customAccentHex, darkTone, fontScale, density]);

  const [userName, setUserNameState] = useState<string>(() => {
    return safeStorage.getItem('masarifi_user_name') || 'حسان الرياحي';
  });
  const setUserName = useCallback((name: string) => {
    const clean = name.trim() || 'حسان الرياحي';
    setUserNameState(clean);
    safeStorage.setItem('masarifi_user_name', clean);
  }, []);

  const [dailyBudget, setDailyBudgetState] = useState<number>(() => {
    const raw = Number(safeStorage.getItem('masarifi_daily_budget'));
    return Number.isFinite(raw) && raw > 0 ? raw : 35;
  });
  const setDailyBudget = useCallback((budget: number) => {
    if (!Number.isFinite(budget) || budget <= 0) return;
    setDailyBudgetState(budget);
    safeStorage.setItem('masarifi_daily_budget', String(budget));
  }, []);

  const [rollingBudgetEnabled, setRollingBudgetEnabledState] = useState<boolean>(() => {
    return safeStorage.getItem('masarifi_rolling_budget_enabled') !== 'false';
  });
  const setRollingBudgetEnabled = useCallback((enabled: boolean) => {
    setRollingBudgetEnabledState(enabled);
    safeStorage.setItem('masarifi_rolling_budget_enabled', enabled ? 'true' : 'false');
  }, []);

  const [autoRoundUpSetting, setAutoRoundUpSetting] = useState<AutoRoundUpSetting>(() => {
    try {
      const raw = safeStorage.getItem('masarifi_auto_roundup');
      if (!raw) return DEFAULT_ROUND_UP;
      const parsed = JSON.parse(raw);
      return {
        enabled: Boolean(parsed?.enabled),
        targetGoalId: typeof parsed?.targetGoalId === 'string' ? parsed.targetGoalId : DEFAULT_ROUND_UP.targetGoalId,
        multiplier: typeof parsed?.multiplier === 'number' && parsed.multiplier > 0 ? parsed.multiplier : 1,
        deductFromAccount: parsed?.deductFromAccount !== false,
        paymentMethods: Array.isArray(parsed?.paymentMethods) ? parsed.paymentMethods : [],
        minPurchaseAmount: typeof parsed?.minPurchaseAmount === 'number' && parsed.minPurchaseAmount >= 0 ? parsed.minPurchaseAmount : 0,
      };
    } catch {
      return DEFAULT_ROUND_UP;
    }
  });
  const updateAutoRoundUpSetting = useCallback((setting: AutoRoundUpSetting) => {
    setAutoRoundUpSetting(setting);
    try {
      safeStorage.setItem('masarifi_auto_roundup', JSON.stringify(setting));
    } catch {
      // Ignore storage quota issues
    }
  }, []);

  const [activeChallenge, setActiveChallenge] = useState<SmartSavingChallenge | undefined>(() => {
    try {
      const raw = safeStorage.getItem('masarifi_active_challenge');
      return raw ? (JSON.parse(raw) as SmartSavingChallenge) : undefined;
    } catch {
      return undefined;
    }
  });
  const updateActiveChallenge = useCallback((challenge: SmartSavingChallenge | undefined) => {
    setActiveChallenge(challenge);
    try {
      if (challenge) {
        safeStorage.setItem('masarifi_active_challenge', JSON.stringify(challenge));
      } else {
        safeStorage.removeItem('masarifi_active_challenge');
      }
    } catch {
      // Ignore storage quota issues
    }
  }, []);

  const [offlineMode, setOfflineMode] = useState<boolean>(() => {
    return safeStorage.getItem('masarifi_offline_mode') === 'true';
  });
  const toggleOfflineMode = useCallback((enabled?: boolean) => {
    setOfflineMode(prev => {
      const next = typeof enabled === 'boolean' ? enabled : !prev;
      safeStorage.setItem('masarifi_offline_mode', next ? 'true' : 'false');
      toast.success(next ? 'تم تفعيل وضع عدم الاتصال' : 'تم إيقاف وضع عدم الاتصال');
      return next;
    });
  }, []);

  const [appPin, setAppPinState] = useState<string | null>(() => {
    const saved = safeStorage.getItem(PIN_STORAGE_KEY);
    return isHashedPin(saved) || isLegacyPlainPin(saved) ? saved : null;
  });
  const [isLocked, setIsLocked] = useState<boolean>(() => {
    const saved = safeStorage.getItem(PIN_STORAGE_KEY);
    return isHashedPin(saved) || isLegacyPlainPin(saved);
  });
  const initialPinLockout = useMemo(() => loadPinLockoutState(), []);
  const pinLockoutRef = useRef<PinLockoutState>(initialPinLockout);
  const [pinLockoutUntil, setPinLockoutUntil] = useState<number>(initialPinLockout.lockoutUntil);
  const pinMigrationDoneRef = useRef<boolean>(false);
  const [autoLockMinutes, setAutoLockMinutesState] = useState<number>(() => {
    const raw = Number(safeStorage.getItem('masarifi_auto_lock_minutes'));
    return [0, 1, 5, 15].includes(raw) ? raw : 5;
  });
  const setAutoLockMinutes = useCallback((minutes: number) => {
    const safeVal = [0, 1, 5, 15].includes(minutes) ? minutes : 5;
    setAutoLockMinutesState(safeVal);
    safeStorage.setItem('masarifi_auto_lock_minutes', String(safeVal));
  }, []);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() => {
    return safeStorage.getItem('masarifi_last_backup_at') || null;
  });
  const recordBackupNow = useCallback((iso?: string) => {
    const ts = iso || new Date().toISOString();
    setLastBackupAt(ts);
    safeStorage.setItem('masarifi_last_backup_at', ts);
  }, []);
  const [hideBalances, setHideBalances] = useState<boolean>(() => {
    return safeStorage.getItem('masarifi_hide_balances') === 'true';
  });
  const toggleHideBalances = useCallback(() => {
    setHideBalances((prev) => {
      const next = !prev;
      safeStorage.setItem('masarifi_hide_balances', String(next));
      return next;
    });
  }, []);
  const isPinSet = Boolean(appPin);
  const lockApp = useCallback(() => {
    if (appPin) {
      setIsLocked(true);
    }
  }, [appPin]);
  useEffect(() => {
    if (pinMigrationDoneRef.current || !isLegacyPlainPin(appPin)) return;
    pinMigrationDoneRef.current = true;
    const plainPin = appPin;
    let cancelled = false;
    (async () => {
      try {
        const salt = generateSaltHex();
        const hashed = await hashPinWithSalt(plainPin, salt);
        if (cancelled) return;
        if (safeStorage.getItem(PIN_STORAGE_KEY) !== plainPin) return;
        safeStorage.setItem(PIN_STORAGE_KEY, hashed);
        setAppPinState(hashed);
      } catch {
        pinMigrationDoneRef.current = false;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [appPin]);
  const resetPinLockout = useCallback(() => {
    const clean = { ...EMPTY_PIN_LOCKOUT };
    pinLockoutRef.current = clean;
    savePinLockoutState(clean);
    setPinLockoutUntil(0);
  }, []);
  const setAppPin = useCallback(async (pin: string | null): Promise<boolean> => {
    if (pin === null) {
      setAppPinState(null);
      setIsLocked(false);
      safeStorage.removeItem(PIN_STORAGE_KEY);
      resetPinLockout();
      return true;
    }
    if (!/^\d{4}$/.test(pin)) {
      toast.error('يجب أن يتكون رمز PIN من 4 أرقام');
      return false;
    }
    const salt = generateSaltHex();
    const hashed = await hashPinWithSalt(pin, salt);
    setAppPinState(hashed);
    safeStorage.setItem(PIN_STORAGE_KEY, hashed);
    resetPinLockout();
    return true;
  }, [resetPinLockout]);
  const verifyAppPin = useCallback(async (pin: string): Promise<boolean> => {
    if (!appPin) {
      resetPinLockout();
      setIsLocked(false);
      return true;
    }
    const now = Date.now();
    if (pinLockoutRef.current.lockoutUntil > now) {
      setPinLockoutUntil(pinLockoutRef.current.lockoutUntil);
      return false;
    }
    let matched = false;
    if (isHashedPin(appPin)) {
      const parts = appPin.split('$');
      const saltHex = parts[1];
      if (saltHex) {
        const computed = await hashPinWithSalt(pin, saltHex);
        matched = timingSafeEqual(computed, appPin);
      }
    } else if (isLegacyPlainPin(appPin)) {
      matched = timingSafeEqual(pin, appPin);
      if (matched) {
        try {
          const salt = generateSaltHex();
          const hashed = await hashPinWithSalt(pin, salt);
          safeStorage.setItem(PIN_STORAGE_KEY, hashed);
          setAppPinState(hashed);
          pinMigrationDoneRef.current = true;
        } catch {
          // Keep user unlocked if migration storage fails unexpectedly
        }
      }
    }
    if (matched) {
      resetPinLockout();
      setIsLocked(false);
      return true;
    }
    const prev = pinLockoutRef.current;
    const nextAttempts = prev.attempts + 1;
    let next: PinLockoutState;
    if (nextAttempts >= MAX_PIN_ATTEMPTS) {
      const nextLockoutCount = prev.lockoutCount + 1;
      const durationMs = BASE_LOCKOUT_MS * Math.pow(2, nextLockoutCount - 1);
      next = {
        attempts: 0,
        lockoutCount: nextLockoutCount,
        lockoutUntil: Date.now() + durationMs,
      };
    } else {
      next = {
        attempts: nextAttempts,
        lockoutCount: prev.lockoutCount,
        lockoutUntil: 0,
      };
    }
    pinLockoutRef.current = next;
    savePinLockoutState(next);
    setPinLockoutUntil(next.lockoutUntil);
    return false;
  }, [appPin, resetPinLockout]);

  const [firstDayOfMonth] = useState(1);
  const [notifications, setNotifications] = useState<any[]>([]);
  const removeNotification = useCallback((id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  }, []);
  const [aiInsights, setAiInsights] = useState<any>(null);
  const updateAIInsights = (insights: any) => setAiInsights(insights);
  const migrateAugustDataToSeptember = () => {
    toast.success('تم ترحيل البيانات بنجاح');
  };
  const migrateSeptemberDataToAugust = () => {
    toast.success('تم التحقق من التواريخ بنجاح');
  };
  useEffect(() => {
    ['masarifi_licensed', 'masarifi_license_plan', 'masarifi_activation_code', 'masarifi_admin_codes'].forEach(key => {
      safeStorage.removeItem(key);
    });
  }, []);

  const achievements = useMemo<Achievement[]>(() => {
    try {
      const validExpenses = expenses.filter(
        (e) => Boolean(e) && typeof e.date === 'string' && /^20\d{2}-\d{2}-\d{2}/.test(e.date)
      );
      return evaluateAchievements({
        expenses: validExpenses,
        recurringExpenses: [],
        categories: [],
        accounts: [],
        budgets,
        dailyBudget,
        rollingBudgetEnabled,
        theme,
        currency,
        achievements: [],
        goals,
        income: [],
        notifications: [],
        hasCompletedOnboarding,
        userName,
        firstDayOfMonth,
        bestStreak: 0,
        offlineMode,
      });
    } catch {
      return ACHIEVEMENTS;
    }
  }, [expenses, goals, budgets, dailyBudget]);

  const bestStreak = useMemo(() => {
    return achievements.find(a => a.id === 'active_logger')?.progress || 0;
  }, [achievements]);

  const [user, setUser] = useState<{ email: string; displayName?: string; uid?: string } | null>(() => {
    const saved = safeStorage.getItem('masarifi_user_email');
    return saved ? { email: saved } : { email: 'hassan098999@gmail.com' };
  });
  const [isAuthReady] = useState(true);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [initialGoalId, setInitialGoalId] = useState<string | null>(null);
  const [initialModalType, setInitialModalType] = useState<'expense' | 'income' | 'transfer' | null>(null);
  const [initialModalTemplate, setInitialModalTemplate] = useState<QuickModalTemplate | null>(null);

  const login = (email?: string) => {
    const targetEmail = (email && email.trim()) || safeStorage.getItem('masarifi_user_email') || 'hassan098999@gmail.com';
    setUser({ email: targetEmail });
    safeStorage.setItem('masarifi_user_email', targetEmail);
    toast.success(`مرحباً بك، ${targetEmail}`);
  };

  const logout = () => {
    setUser(null);
    safeStorage.removeItem('masarifi_user_email');
    toast.success('تم تسجيل الخروج بنجاح');
  };


  // Wrapped actions
  const addExpense = async (exp: Omit<Expense, 'id'>): Promise<Expense> => {
    const newExp: Expense = {
      ...exp,
      id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: exp.createdAt || new Date().toISOString(),
    };

    const expenseCategory = categories.find(c => c.id === exp.categoryId);
    const qualifiesForRoundUp = shouldTriggerAutoRoundUp({
      setting: autoRoundUpSetting,
      amount: Number(exp.amount) || 0,
      isTransfer: exp.isTransfer,
      goalId: exp.goalId,
      categoryType: expenseCategory?.type,
      paymentMethod: exp.paymentMethod,
    });

    if (!qualifiesForRoundUp) {
      setExpenses(prev => [newExp, ...prev]);
      toast.success('تمت إضافة المصروف بنجاح');
      return newExp;
    }

    const roundUpAmount = calculateRoundUpAmount(
      Number(exp.amount) || 0,
      autoRoundUpSetting.multiplier || 1
    );
    if (roundUpAmount <= 0) {
      setExpenses(prev => [newExp, ...prev]);
      toast.success('تمت إضافة المصروف بنجاح');
      return newExp;
    }

    // Resolve target piggy bank goal (auto-create one if none exists yet)
    let targetGoal = resolveRoundUpTargetGoal(goals, autoRoundUpSetting.targetGoalId);
    let createdGoal: Goal | null = null;
    if (!targetGoal) {
      createdGoal = {
        id: `goal-${Date.now()}-piggy`,
        name: DEFAULT_PIGGY_GOAL_NAME,
        targetAmount: 500,
        currentAmount: roundUpAmount,
        deadline: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        isPhysicalPiggyBank: true,
        color: '#f59e0b',
        icon: 'Coins',
      };
      targetGoal = createdGoal;
      setGoals(prev => [...prev, createdGoal!]);
      updateAutoRoundUpSetting({
        ...autoRoundUpSetting,
        targetGoalId: createdGoal.id,
      });
    } else {
      const targetId = targetGoal.id;
      setGoals(prev =>
        prev.map(g =>
          g.id === targetId
            ? { ...g, currentAmount: Number(((Number(g.currentAmount) || 0) + roundUpAmount).toFixed(3)) }
            : g
        )
      );
    }

    const savingCategory =
      categories.find(c => c.type === 'saving') ||
      categories.find(c => c.name.includes('ادخار')) ||
      expenseCategory;

    const roundUpExpId = `exp-rup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const sourceLabel = exp.note?.trim() || expenseCategory?.name || 'مشتريات';
    const roundUpExp: Expense = {
      id: roundUpExpId,
      amount: roundUpAmount,
      categoryId: savingCategory?.id || exp.categoryId,
      accountId: exp.accountId,
      goalId: targetGoal.id,
      date: exp.date,
      note: `${ROUND_UP_TAG}: ${sourceLabel}`,
      paymentMethod: exp.paymentMethod,
      isTransfer: true,
      roundUpSourceExpenseId: newExp.id,
      createdAt: new Date(Date.now() + 1).toISOString(),
    };

    const shouldDeductAccount = autoRoundUpSetting.deductFromAccount !== false && Boolean(exp.accountId);
    if (shouldDeductAccount && exp.accountId) {
      const accId = exp.accountId;
      setAccounts(prev =>
        prev.map(a =>
          a.id === accId
            ? { ...a, balance: Number((a.balance - roundUpAmount).toFixed(3)) }
            : a
        )
      );
    }

    setExpenses(prev => [roundUpExp, newExp, ...prev]);

    const capturedGoalId = targetGoal.id;
    const capturedAccountId = shouldDeductAccount ? exp.accountId : undefined;
    showUndoToast(
      `تمت إضافة المصروف وإيداع ${formatCurrency(roundUpAmount, currency)} في «${targetGoal.name}»`,
      () => {
        setExpenses(prev => prev.filter(e => e.id !== roundUpExpId));
        setGoals(prev =>
          prev.map(g =>
            g.id === capturedGoalId
              ? { ...g, currentAmount: Number(Math.max(0, (Number(g.currentAmount) || 0) - roundUpAmount).toFixed(3)) }
              : g
          )
        );
        if (capturedAccountId) {
          setAccounts(prev =>
            prev.map(a =>
              a.id === capturedAccountId
                ? { ...a, balance: Number((a.balance + roundUpAmount).toFixed(3)) }
                : a
            )
          );
        }
        toast.success('تم التراجع عن إيداع الفكة التلقائية');
      }
    );
    return newExp;
  };

  const updateExpense = async (id: string, updates: Partial<Expense>) => {
    setExpenses(prev => prev.map(e => e.id === id ? { ...e, ...updates } : e));
    toast.success('تم تحديث المصروف بنجاح');
  };

  const deleteExpense = async (id: string) => {
    const deleted = expenses.find(e => e.id === id);
    const linkedRoundUps = expenses.filter(e => e.roundUpSourceExpenseId === id);
    const roundUpsToReverse: Expense[] = [];

    if (deleted && isAutoRoundUpExpense(deleted) && deleted.goalId) {
      roundUpsToReverse.push(deleted);
    }
    for (const r of linkedRoundUps) {
      if (r.goalId && !roundUpsToReverse.some(x => x.id === r.id)) {
        roundUpsToReverse.push(r);
      }
    }

    const idsToRemove = new Set<string>([id, ...linkedRoundUps.map(r => r.id)]);
    setExpenses(prev => prev.filter(e => !idsToRemove.has(e.id)));

    const shouldRefundAccount = autoRoundUpSetting.deductFromAccount !== false;
    if (roundUpsToReverse.length > 0) {
      setGoals(prev =>
        prev.map(g => {
          const delta = roundUpsToReverse
            .filter(r => r.goalId === g.id)
            .reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
          if (delta <= 0) return g;
          return {
            ...g,
            currentAmount: Number(Math.max(0, (Number(g.currentAmount) || 0) - delta).toFixed(3)),
          };
        })
      );
      if (shouldRefundAccount) {
        setAccounts(prev =>
          prev.map(a => {
            const delta = roundUpsToReverse
              .filter(r => r.accountId === a.id)
              .reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
            if (delta <= 0) return a;
            return { ...a, balance: Number((a.balance + delta).toFixed(3)) };
          })
        );
      }
    }

    if (deleted) {
      const removedEntries = [deleted, ...linkedRoundUps];
      const msg =
        linkedRoundUps.length > 0
          ? 'تم حذف المصروف واسترجاع الفكة التلقائية'
          : isAutoRoundUpExpense(deleted)
          ? 'تم حذف إيداع الفكة التلقائية وتحديث رصيد الحصالة'
          : 'تم حذف المصروف';
      showUndoToast(msg, () => {
        setExpenses(prev => {
          const existing = new Set(prev.map(e => e.id));
          const restored = removedEntries.filter(e => !existing.has(e.id));
          return restored.length > 0 ? [...restored, ...prev] : prev;
        });
        if (roundUpsToReverse.length > 0) {
          setGoals(prev =>
            prev.map(g => {
              const delta = roundUpsToReverse
                .filter(r => r.goalId === g.id)
                .reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
              if (delta <= 0) return g;
              return {
                ...g,
                currentAmount: Number(((Number(g.currentAmount) || 0) + delta).toFixed(3)),
              };
            })
          );
          if (shouldRefundAccount) {
            setAccounts(prev =>
              prev.map(a => {
                const delta = roundUpsToReverse
                  .filter(r => r.accountId === a.id)
                  .reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
                if (delta <= 0) return a;
                return { ...a, balance: Number((a.balance - delta).toFixed(3)) };
              })
            );
          }
        }
        toast.success('تمت استعادة العملية');
      });
    } else {
      toast.success('تم حذف المصروف');
    }
  };

  const addIncome = async (inc: Omit<Income, 'id' | 'createdAt'> & { createdAt?: string }): Promise<Income> => {
    const newInc: Income = {
      ...inc,
      id: `inc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: inc.createdAt || new Date().toISOString(),
    };
    setIncome(prev => [newInc, ...prev]);
    toast.success('تمت إضافة الدخل بنجاح');
    return newInc;
  };

  const updateIncome = async (id: string, updates: Partial<Income>) => {
    setIncome(prev => prev.map(i => i.id === id ? { ...i, ...updates } : i));
    toast.success('تم تحديث الدخل');
  };

  const deleteIncome = async (id: string) => {
    const deleted = income.find(i => i.id === id);
    setIncome(prev => prev.filter(i => i.id !== id));
    if (deleted) {
      showUndoToast('تم حذف الدخل', () => {
        setIncome(prev => (prev.some(i => i.id === deleted.id) ? prev : [deleted, ...prev]));
        toast.success('تمت استعادة الدخل');
      });
    } else {
      toast.success('تم حذف الدخل');
    }
  };

  const bulkUpdateExpenses = async (ids: string[], updates: Partial<Expense>) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    setExpenses(prev => prev.map(e => (idSet.has(e.id) ? { ...e, ...updates } : e)));
  };

  const bulkUpdateIncome = async (ids: string[], updates: Partial<Income>) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    setIncome(prev => prev.map(i => (idSet.has(i.id) ? { ...i, ...updates } : i)));
  };

  const bulkDeleteTransactions = async (expenseIds: string[], incomeIds: string[]) => {
    const expIdSet = new Set(expenseIds);
    const incIdSet = new Set(incomeIds);
    const removedExpenses = expenses.filter(e => expIdSet.has(e.id));
    const removedIncome = income.filter(i => incIdSet.has(i.id));
    const totalCount = removedExpenses.length + removedIncome.length;
    if (totalCount === 0) return;

    if (expIdSet.size > 0) {
      setExpenses(prev => prev.filter(e => !expIdSet.has(e.id)));
    }
    if (incIdSet.size > 0) {
      setIncome(prev => prev.filter(i => !incIdSet.has(i.id)));
    }

    showUndoToast(`تم حذف ${totalCount} عملية`, () => {
      if (removedExpenses.length > 0) {
        setExpenses(prev => {
          const existing = new Set(prev.map(e => e.id));
          const restored = removedExpenses.filter(e => !existing.has(e.id));
          return restored.length > 0 ? [...restored, ...prev] : prev;
        });
      }
      if (removedIncome.length > 0) {
        setIncome(prev => {
          const existing = new Set(prev.map(i => i.id));
          const restored = removedIncome.filter(i => !existing.has(i.id));
          return restored.length > 0 ? [...restored, ...prev] : prev;
        });
      }
      toast.success('تمت استعادة العمليات المحددة');
    });
  };

  const addRecurringExpense = async (exp: Omit<RecurringExpense, 'id'>) => {
    const newRec: RecurringExpense = { ...exp, id: 'rec-' + Date.now(), createdAt: new Date().toISOString() };
    setRecurringExpenses(prev => [newRec, ...prev]);
  };

  const updateRecurringExpense = async (id: string, updates: Partial<RecurringExpense>) => {
    setRecurringExpenses(prev => prev.map(r => r.id === id ? { ...r, ...updates } : r));
  };

  const deleteRecurringExpense = async (id: string) => {
    const deleted = recurringExpenses.find(r => r.id === id);
    setRecurringExpenses(prev => prev.filter(r => r.id !== id));
    if (deleted) {
      showUndoToast('تم حذف الالتزام الدوري', () => {
        setRecurringExpenses(prev => (prev.some(r => r.id === deleted.id) ? prev : [deleted, ...prev]));
        toast.success('تمت استعادة الالتزام');
      });
    } else {
      toast.success('تم حذف المصروف المتكرر');
    }
  };

  const payRecurringExpenseNow = async (id: string, accountId?: string) => {
    const target = recurringExpenses.find(r => r.id === id);
    if (!target) return;
    const chosenAccountId = accountId || target.accountId;
    const previousNextDate = target.nextDate;
    const today = new Date().toISOString().split('T')[0];
    const expId = `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newExp: Expense = {
      id: expId,
      amount: target.amount,
      categoryId: target.categoryId,
      subcategoryId: target.subcategoryId,
      accountId: chosenAccountId,
      date: today,
      note: target.note || 'سداد التزام متكرر',
      paymentMethod: target.paymentMethod || 'cash',
      createdAt: new Date().toISOString(),
    };
    setExpenses(prev => [newExp, ...prev]);
    if (chosenAccountId) {
      setAccounts(prev => prev.map(a => a.id === chosenAccountId ? { ...a, balance: Number((a.balance - target.amount).toFixed(3)) } : a));
    }
    const nextDate = advanceRecurringDate(target.interval, target.nextDate || today);
    setRecurringExpenses(prev => prev.map(r => r.id === id ? { ...r, nextDate } : r));
    const billLabel = target.note || 'الالتزام الدوري';
    showUndoToast(`تم سداد «${billLabel}» وتحديث الموعد القادم`, () => {
      setExpenses(prev => prev.filter(e => e.id !== expId));
      if (chosenAccountId) {
        setAccounts(prev => prev.map(a => a.id === chosenAccountId ? { ...a, balance: Number((a.balance + target.amount).toFixed(3)) } : a));
      }
      setRecurringExpenses(prev => prev.map(r => r.id === id ? { ...r, nextDate: previousNextDate } : r));
      toast.success('تم التراجع عن سداد الالتزام واسترجاع الرصيد');
    });
  };

  const addCategory = async (cat: Omit<Category, 'id'>, options?: { silent?: boolean }): Promise<Category> => {
    const uniqueSubcats: string[] = [];
    const seen = new Set<string>();
    for (const sub of cat.subcategories || []) {
      const trimmed = sub.trim();
      const norm = normalizeArabic(trimmed);
      if (trimmed && !seen.has(norm)) {
        seen.add(norm);
        uniqueSubcats.push(trimmed);
      }
    }

    const newCat: Category = {
      ...cat,
      name: cat.name.trim(),
      icon: resolveIconName(cat.icon),
      color: cat.color || '#10b981',
      type: cat.type || 'need',
      subcategories: uniqueSubcats,
      id: `cat-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    };

    setCategories(prev => {
      const nextOrder = typeof newCat.order === 'number' ? newCat.order : prev.length;
      return [...prev, { ...newCat, order: nextOrder }];
    });
    if (!options?.silent) {
      toast.success('تمت إضافة الفئة بنجاح');
    }
    return newCat;
  };

  const updateCategory = async (id: string, updates: Partial<Category>) => {
    const cleanUpdates: Partial<Category> = { ...updates };
    if (typeof cleanUpdates.name === 'string') {
      cleanUpdates.name = cleanUpdates.name.trim();
    }
    if (typeof cleanUpdates.icon === 'string') {
      cleanUpdates.icon = resolveIconName(cleanUpdates.icon);
    }
    if (Array.isArray(cleanUpdates.subcategories)) {
      const unique: string[] = [];
      const seen = new Set<string>();
      for (const sub of cleanUpdates.subcategories) {
        const trimmed = sub.trim();
        const norm = normalizeArabic(trimmed);
        if (trimmed && !seen.has(norm)) {
          seen.add(norm);
          unique.push(trimmed);
        }
      }
      cleanUpdates.subcategories = unique;
    }

    setCategories(prev =>
      prev.map(c => (c.id === id ? { ...c, ...cleanUpdates } : c))
    );
  };

  const deleteCategory = async (id: string, reassignToCategoryId?: string) => {
    setCategories(prev =>
      prev
        .filter(c => c.id !== id)
        .map((c, idx) => ({ ...c, order: idx }))
    );

    if (reassignToCategoryId && reassignToCategoryId !== id) {
      setExpenses(prev =>
        prev.map(e =>
          e.categoryId === id ? { ...e, categoryId: reassignToCategoryId, subcategoryId: undefined } : e
        )
      );
      setRecurringExpenses(prev =>
        prev.map(re =>
          re.categoryId === id ? { ...re, categoryId: reassignToCategoryId, subcategoryId: undefined } : re
        )
      );
    }
  };

  const reorderCategories = async (orderedCategories: Category[]) => {
    setCategories(orderedCategories.map((cat, idx) => ({ ...cat, order: idx })));
  };

  const renameSubcategory = async (categoryId: string, oldName: string, newName: string) => {
    const trimmedOld = oldName.trim();
    const trimmedNew = newName.trim();
    if (!trimmedOld || !trimmedNew || trimmedOld === trimmedNew) return;

    setCategories(prev =>
      prev.map(c => {
        if (c.id !== categoryId) return c;
        const current = c.subcategories || [];
        const normNew = normalizeArabic(trimmedNew);
        const renamed: string[] = [];
        const seen = new Set<string>();
        for (const sub of current) {
          const candidate = sub === trimmedOld ? trimmedNew : sub;
          const norm = normalizeArabic(candidate);
          if (!seen.has(norm)) {
            seen.add(norm);
            renamed.push(candidate);
          }
        }
        if (!seen.has(normNew)) {
          renamed.push(trimmedNew);
        }
        return { ...c, subcategories: renamed };
      })
    );

    setExpenses(prev =>
      prev.map(e =>
        e.categoryId === categoryId && e.subcategoryId === trimmedOld
          ? { ...e, subcategoryId: trimmedNew }
          : e
      )
    );

    setRecurringExpenses(prev =>
      prev.map(re =>
        re.categoryId === categoryId && re.subcategoryId === trimmedOld
          ? { ...re, subcategoryId: trimmedNew }
          : re
      )
    );
  };

  const applyTunisianFamilyTemplate = async () => {
    const mergeWithTemplate = (base: Category[]) => {
      let added = 0;
      let mergedSubs = 0;
      const next = [...base];
      const indexByNorm = new Map<string, number>();
      next.forEach((c, idx) => indexByNorm.set(normalizeCategoryName(c.name), idx));

      for (const tc of TUNISIAN_FAMILY_TEMPLATE_CATEGORIES) {
        const norm = normalizeCategoryName(tc.name);
        const existingIdx = indexByNorm.get(norm);
        if (existingIdx !== undefined) {
          const existing = next[existingIdx];
          const curSubs = existing.subcategories || [];
          const curNorm = new Set(curSubs.map(normalizeArabic));
          const missing = (tc.subcategories || []).filter(s => !curNorm.has(normalizeArabic(s)));
          if (missing.length > 0) {
            next[existingIdx] = { ...existing, subcategories: [...curSubs, ...missing] };
            mergedSubs += missing.length;
          }
        } else {
          const hasIdCollision = next.some(c => c.id === tc.id);
          const id = hasIdCollision ? `${tc.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` : tc.id;
          next.push({ ...tc, id, order: next.length });
          indexByNorm.set(norm, next.length - 1);
          added++;
        }
      }
      return { next, added, mergedSubs };
    };

    const preview = mergeWithTemplate(categories);
    if (preview.added > 0 || preview.mergedSubs > 0) {
      setCategories(prev => mergeWithTemplate(prev).next);
      toast.success(
        preview.added > 0 && preview.mergedSubs > 0
          ? `تمت إضافة ${preview.added} فئات ودمج ${preview.mergedSubs} تصنيفاً فرعياً`
          : preview.added > 0
          ? `تمت إضافة ${preview.added} فئات من قالب العائلة التونسية`
          : `تمت إضافة ${preview.mergedSubs} تصنيفاً فرعياً جديداً`
      );
    } else {
      toast.success('جميع فئات قالب العائلة التونسية مضافة ومحدّثة بالفعل');
    }
  };

  const addAccount = async (acc: Omit<Account, 'id'>) => {
    const newAcc: Account = { ...acc, id: 'acc-' + Date.now() };
    setAccounts(prev => [...prev, newAcc]);
    toast.success('تمت إضافة الحساب');
  };

  const updateAccount = async (id: string, updates: Partial<Account>) => {
    setAccounts(prev => prev.map(a => a.id === id ? { ...a, ...updates } : a));
  };

  const deleteAccount = async (id: string) => {
    setAccounts(prev => prev.filter(a => a.id !== id));
  };

  const transferAccount = async (fromId: string, toId: string, amount: number, _date?: string, _note?: string) => {
    if (!fromId || !toId || fromId === toId || !Number.isFinite(amount) || amount <= 0) {
      toast.error('يرجى التحقق من الحسابات والمبلغ');
      return;
    }
    setAccounts(prev => prev.map(a => {
      if (a.id === fromId) return { ...a, balance: Number((a.balance - amount).toFixed(3)) };
      if (a.id === toId) return { ...a, balance: Number((a.balance + amount).toFixed(3)) };
      return a;
    }));
    toast.success('تم التحويل بين الحسابات بنجاح');
  };

  const reconcileAccount = async (
    id: string,
    actualBalance: number,
    note?: string,
    options?: {
      date?: string;
      categoryId?: string;
      paymentMethod?: Expense['paymentMethod'];
      logAdjustment?: boolean;
    }
  ) => {
    const target = accounts.find(a => a.id === id);
    if (!target || !Number.isFinite(actualBalance)) return;

    const round3 = (n: number) => Math.round(n * 1000) / 1000;
    const prevBalance = round3(Number(target.balance || 0));
    const roundedActual = round3(actualBalance);
    const diff = round3(roundedActual - prevBalance);

    if (Math.abs(diff) < 0.0005) {
      toast.success('الرصيد مطابق تماماً، لا يوجد فرق للتسوية');
      return;
    }

    const logAdjustment = options?.logAdjustment !== false;
    const recordDate = options?.date && /^\d{4}-\d{2}-\d{2}$/.test(options.date)
      ? options.date
      : new Date().toISOString().split('T')[0];
    const cleanNote = note?.trim();
    const auditTrail = `(من ${prevBalance.toFixed(3)} إلى ${roundedActual.toFixed(3)})`;
    const inferPaymentMethod = (): Expense['paymentMethod'] => {
      if (options?.paymentMethod) return options.paymentMethod;
      const hint = `${target.name} ${target.icon || ''}`.toLowerCase();
      if (hint.includes('بطاقة') || hint.includes('card') || hint.includes('بنك') || hint.includes('building')) return 'card';
      if (hint.includes('تحويل') || hint.includes('d17') || hint.includes('smartphone')) return 'transfer';
      return 'cash';
    };

    setAccounts(prev => prev.map(a => (a.id === id ? { ...a, balance: roundedActual } : a)));

    if (!logAdjustment) {
      showUndoToast(`تم تعديل رصيد "${target.name}" إلى ${roundedActual.toFixed(3)} ${currency}`, () => {
        setAccounts(prev => prev.map(a => (a.id === id ? { ...a, balance: prevBalance } : a)));
        toast.success('تم التراجع عن تعديل الرصيد');
      });
      return;
    }

    if (diff > 0) {
      const incId = `inc-rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const adjustmentIncome: Income = {
        id: incId,
        source: `تسوية رصيد (${target.name})`,
        amount: diff,
        accountId: id,
        date: recordDate,
        createdAt: new Date().toISOString(),
        note: cleanNote
          ? `تسوية رصيد — ${cleanNote} ${auditTrail}`
          : `فارق زيادة — تسوية الرصيد الفعلي ${auditTrail}`,
      };
      setIncome(prev => [adjustmentIncome, ...prev]);

      showUndoToast(`تمت تسوية "${target.name}" وتسجيل دخل (+${diff.toFixed(3)} ${currency})`, () => {
        setAccounts(prev => prev.map(a => (a.id === id ? { ...a, balance: prevBalance } : a)));
        setIncome(prev => prev.filter(i => i.id !== incId));
        toast.success('تم التراجع عن تسوية الرصيد');
      });
    } else {
      const expId = `exp-rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const absDiff = Math.abs(diff);
      const selectedCat =
        (options?.categoryId && categories.find(c => c.id === options.categoryId)) ||
        categories.find(c => c.name.includes('أخرى') || c.name.includes('متفرقات')) ||
        categories.find(c => c.type !== 'saving') ||
        categories[0];

      const adjustmentExpense: Expense = {
        id: expId,
        amount: absDiff,
        categoryId: selectedCat?.id || 'other',
        accountId: id,
        date: recordDate,
        note: cleanNote
          ? `تسوية رصيد — ${cleanNote} ${auditTrail}`
          : `فارق نقص — تسوية الرصيد الفعلي (${target.name}) ${auditTrail}`,
        paymentMethod: inferPaymentMethod(),
        createdAt: new Date().toISOString(),
      };
      setExpenses(prev => [adjustmentExpense, ...prev]);

      showUndoToast(`تمت تسوية "${target.name}" وتسجيل مصروف (-${absDiff.toFixed(3)} ${currency})`, () => {
        setAccounts(prev => prev.map(a => (a.id === id ? { ...a, balance: prevBalance } : a)));
        setExpenses(prev => prev.filter(e => e.id !== expId));
        toast.success('تم التراجع عن تسوية الرصيد');
      });
    }
  };

  const splitExpense = async (
    expenseId: string,
    parts: { categoryId: string; amount: number; subcategoryId?: string; note?: string }[]
  ) => {
    const original = expenses.find(e => e.id === expenseId);
    if (!original || parts.length < 2) return;

    const validParts = parts
      .map(p => ({ ...p, amount: Number(Number(p.amount).toFixed(3)) }))
      .filter(p => p.categoryId && Number.isFinite(p.amount) && p.amount > 0);

    if (validParts.length < 2) {
      toast.error('يرجى إدخال جزأين صالحين على الأقل');
      return;
    }

    const totalSplit = Number(validParts.reduce((sum, p) => sum + p.amount, 0).toFixed(3));
    if (Math.abs(totalSplit - original.amount) > 0.002) {
      toast.error('يجب أن يساوي مجموع الأجزاء قيمة العملية الأصلية');
      return;
    }

    const nowTs = Date.now();
    const newExpenses: Expense[] = validParts.map((part, idx) => ({
      id: `exp-split-${nowTs}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      amount: part.amount,
      categoryId: part.categoryId,
      subcategoryId: part.subcategoryId || undefined,
      accountId: original.accountId,
      date: original.date,
      note: part.note?.trim() || (original.note ? `${original.note} (جزء ${idx + 1})` : `عملية مقسمة (جزء ${idx + 1})`),
      paymentMethod: original.paymentMethod,
      createdAt: new Date(nowTs + idx).toISOString(),
    }));
    const newIds = new Set(newExpenses.map(e => e.id));

    setExpenses(prev => [...newExpenses, ...prev.filter(e => e.id !== expenseId)]);

    showUndoToast(`تم تقسيم العملية إلى ${newExpenses.length} فئات`, () => {
      setExpenses(prev => {
        const cleaned = prev.filter(e => !newIds.has(e.id));
        return cleaned.some(e => e.id === original.id) ? cleaned : [original, ...cleaned];
      });
      toast.success('تمت استعادة العملية الأصلية قبل التقسيم');
    });
  };

  const addDebt = async (debt: Omit<Debt, 'id'>): Promise<Debt> => {
    const newDebt: Debt = { ...debt, id: 'debt-' + Date.now() };
    setDebts(prev => [newDebt, ...prev]);
    toast.success('تم تسجيل الدين بنجاح');
    return newDebt;
  };

  const restoreDebt = async (id: string, snapshot: Debt) => {
    setDebts(prev => prev.map(d => (d.id === id ? snapshot : d)));
  };

  const addDebtPayment = async (id: string, amount: number, note?: string, accountId?: string) => {
    const target = debts.find(d => d.id === id);
    if (!target) return;
    const currentRem = Number(target.remainingAmount ?? target.totalAmount ?? 0);
    const safePay = Math.min(currentRem, Math.max(0, Number(amount) || 0));
    if (safePay <= 0) return;

    const paymentId = `dp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const today = new Date().toISOString().split('T')[0];
    const nextRemaining = Number(Math.max(0, currentRem - safePay).toFixed(3));
    const nextSettled = nextRemaining <= 0.0005;
    const prevSnapshot = target;
    const chosenAccId = accountId || target.accountId;

    setDebts(prev =>
      prev.map(d =>
        d.id === id
          ? {
              ...d,
              remainingAmount: nextRemaining,
              isSettled: nextSettled,
              payments: [
                { id: paymentId, amount: safePay, date: today, note: note?.trim() || undefined },
                ...(d.payments || []),
              ],
            }
          : d
      )
    );

    if (chosenAccId) {
      const delta = target.direction === 'owed_to_me' ? safePay : -safePay;
      setAccounts(prev =>
        prev.map(a =>
          a.id === chosenAccId
            ? { ...a, balance: Number((a.balance + delta).toFixed(3)) }
            : a
        )
      );
    }

    const msg = nextSettled
      ? `تم سداد الدين بالكامل لـ «${target.personName}»`
      : `تم تسجيل دفعة ${formatCurrency(safePay, currency)} لـ «${target.personName}»`;

    showUndoToast(msg, () => {
      setDebts(prev => prev.map(d => (d.id === id ? prevSnapshot : d)));
      if (chosenAccId) {
        const undoDelta = target.direction === 'owed_to_me' ? -safePay : safePay;
        setAccounts(prev =>
          prev.map(a =>
            a.id === chosenAccId
              ? { ...a, balance: Number((a.balance + undoDelta).toFixed(3)) }
              : a
          )
        );
      }
      toast.success('تم التراجع عن الدفعة');
    });
  };

  const toggleDebtPaid = async (id: string) => {
    setDebts(prev =>
      prev.map(d => {
        if (d.id !== id) return d;
        const nextSettled = !d.isSettled;
        return {
          ...d,
          isSettled: nextSettled,
          remainingAmount: nextSettled
            ? 0
            : Number(d.totalAmount || d.remainingAmount || 0),
        };
      })
    );
    toast.success('تم تحديث حالة الدين');
  };

  const deleteDebt = async (id: string) => {
    const deleted = debts.find(d => d.id === id);
    setDebts(prev => prev.filter(d => d.id !== id));
    if (deleted) {
      showUndoToast(`تم حذف سجل دين «${deleted.personName}»`, () => {
        setDebts(prev => (prev.some(d => d.id === deleted.id) ? prev : [deleted, ...prev]));
        toast.success('تمت استعادة سجل الدين');
      });
    } else {
      toast.success('تم حذف الدين');
    }
  };

  const addGamaeya = async (gamaeya: Omit<Gamaeya, 'id' | 'status'> & { status?: 'active' | 'completed' }) => {
    const totalMembers = gamaeya.memberCount ?? gamaeya.monthsCount ?? 0;
    const baseDate = gamaeya.startDate ? new Date(`${gamaeya.startDate}-15`) : new Date();
    const safeBase = Number.isNaN(baseDate.getTime()) ? new Date() : baseDate;
    const payments: GamaeyaPayment[] = gamaeya.payments || Array.from({ length: totalMembers }, (_, idx) => {
      const monthDate = addMonths(safeBase, idx);
      return {
        monthIndex: idx + 1,
        date: `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, '0')}`,
        paid: false,
        payoutReceived: false,
      };
    });
    const newG: Gamaeya = {
      ...gamaeya,
      id: 'gam-' + Date.now(),
      status: gamaeya.status || 'active',
      createdAt: gamaeya.createdAt || new Date().toISOString(),
      payments,
      paidMonths: gamaeya.paidMonths || [],
    };
    setGamaeyaList(prev => [...prev, newG]);
    toast.success('تم إنشاء الجمعية بنجاح');
  };

  const payGamaeyaMonth = async (id: string, monthNum: number) => {
    setGamaeyaList(prev => prev.map(g => {
      if (g.id !== id) return g;
      const pm = g.paidMonths || [];
      const nowPaid = !pm.includes(monthNum);
      const paidMonths = nowPaid ? [...pm, monthNum] : pm.filter(m => m !== monthNum);
      const payments = (g.payments || []).map(p =>
        p.monthIndex === monthNum ? { ...p, paid: nowPaid } : p
      );
      const totalMembers = g.memberCount ?? g.monthsCount ?? payments.length;
      const allPaid = totalMembers > 0 && paidMonths.length >= totalMembers;
      return { ...g, paidMonths, payments, status: allPaid ? 'completed' : 'active' };
    }));
    toast.success('تم تحديث سداد شهر الجمعية');
  };

  const receiveGamaeyaPayout = async (gamaeyaId: string) => {
    const target = gamaeyaList.find(g => g.id === gamaeyaId);
    if (!target) return;
    const monthly = target.monthlyAmount ?? target.monthlyContribution ?? 0;
    const totalMembers = target.memberCount ?? target.monthsCount ?? 0;
    const payoutAmount = monthly * totalMembers;
    setGamaeyaList(prev => prev.map(g => {
      if (g.id !== gamaeyaId) return g;
      const payments = (g.payments || []).map(p =>
        p.monthIndex === g.payoutMonth ? { ...p, payoutReceived: true } : p
      );
      return { ...g, payments };
    }));
    if (payoutAmount > 0) {
      const today = new Date().toISOString().split('T')[0];
      setIncome(prev => [{
        id: 'inc-' + Date.now(),
        source: `قبض جمعية: ${target.name}`,
        amount: payoutAmount,
        accountId: target.accountId,
        date: today,
        createdAt: new Date().toISOString(),
      }, ...prev]);
      if (target.accountId) {
        setAccounts(prev => prev.map(a => a.id === target.accountId ? { ...a, balance: Number((a.balance + payoutAmount).toFixed(3)) } : a));
      }
    }
    toast.success('تم تسجيل قبض الجمعية بنجاح');
  };

  const deleteGamaeya = async (id: string) => {
    setGamaeyaList(prev => prev.filter(g => g.id !== id));
    toast.success('تم حذف الجمعية');
  };

  const addGoal = async (goal: Omit<Goal, 'id'>): Promise<Goal> => {
    const newG: Goal = { ...goal, id: `goal-${Date.now()}-${Math.random().toString(36).slice(2, 5)}` };
    setGoals(prev => [...prev, newG]);
    toast.success('تمت إضافة الهدف بنجاح');
    return newG;
  };

  const updateGoal = async (id: string, updates: Partial<Goal>) => {
    setGoals(prev => prev.map(g => g.id === id ? { ...g, ...updates } : g));
  };

  const deleteGoal = async (id: string) => {
    setGoals(prev => prev.filter(g => g.id !== id));
  };

  const setBudget = async (budget: Budget) => {
    setBudgets(prev => {
      const index = prev.findIndex(b => b.month === budget.month);
      if (index >= 0) {
        const copy = [...prev];
        copy[index] = budget;
        return copy;
      }
      return [...prev, budget];
    });
    toast.success('تم حفظ الميزانية');
  };

  const exportData = (format: 'json' | 'csv' = 'json') => {
    try {
      const dateStamp = new Date().toISOString().split('T')[0];
      if (format === 'csv') {
        const header = ['التاريخ', 'المبلغ', 'الفئة', 'الحساب', 'طريقة الدفع', 'ملاحظة'];
        const rows = expenses.map(e => {
          const catName = categories.find(c => c.id === e.categoryId)?.name || e.categoryId;
          const accName = accounts.find(a => a.id === e.accountId)?.name || e.accountId || '';
          return [e.date, e.amount, catName, accName, e.paymentMethod, e.note || '']
            .map(v => `"${String(v ?? '').replace(/"/g, '""')}"`)
            .join(',');
        });
        const csv = '\uFEFF' + [header.join(','), ...rows].join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `masarifi-expenses-${dateStamp}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        const payload = {
          expenses, income, categories, accounts, budgets, goals, debts,
          gamaeyaList, recurringExpenses, currency, dailyBudget,
          rollingBudgetEnabled, theme, accentColor, customAccentHex, darkTone, fontScale, density, userName, firstDayOfMonth,
          autoRoundUpSetting, activeChallenge,
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `masarifi-backup-${dateStamp}.json`;
        a.click();
        URL.revokeObjectURL(url);
      }
      recordBackupNow();
      toast.success('تم تصدير البيانات بنجاح');
    } catch {
      toast.error('تعذر تصدير البيانات');
    }
  };

  const importData = (jsonString: string, options?: { mode?: 'replace' | 'merge' }): boolean => {
    const mode = options?.mode === 'merge' ? 'merge' : 'replace';
    const mergeByKey = <T extends Record<string, any>>(current: T[], incoming: T[], keyField = 'id'): T[] => {
      const seen = new Set(current.map((item) => item?.[keyField]).filter(Boolean));
      const added = incoming.filter((item) => {
        const key = item?.[keyField];
        if (!key) return true;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      return [...current, ...added];
    };

    try {
      const parsed = JSON.parse(jsonString);
      if (!parsed || typeof parsed !== 'object') throw new Error('Invalid JSON');

      const incomingGamaeya = Array.isArray(parsed.gamaeyaList)
        ? parsed.gamaeyaList
        : Array.isArray(parsed.gamaeyas)
        ? parsed.gamaeyas
        : null;

      if (mode === 'merge') {
        if (Array.isArray(parsed.expenses)) setExpenses((prev) => mergeByKey(prev, parsed.expenses));
        if (Array.isArray(parsed.income)) setIncome((prev) => mergeByKey(prev, parsed.income));
        if (Array.isArray(parsed.categories) && parsed.categories.length > 0) {
          setCategories((prev) => mergeByKey(prev, parsed.categories));
        }
        if (Array.isArray(parsed.accounts) && parsed.accounts.length > 0) {
          setAccounts((prev) => mergeByKey(prev, parsed.accounts));
        }
        if (Array.isArray(parsed.budgets)) setBudgets((prev) => mergeByKey(prev, parsed.budgets, 'month'));
        if (Array.isArray(parsed.goals)) setGoals((prev) => mergeByKey(prev, parsed.goals));
        if (Array.isArray(parsed.debts)) setDebts((prev) => mergeByKey(prev, parsed.debts));
        if (incomingGamaeya) setGamaeyaList((prev) => mergeByKey(prev, incomingGamaeya));
        if (Array.isArray(parsed.recurringExpenses)) {
          setRecurringExpenses((prev) => mergeByKey(prev, parsed.recurringExpenses));
        }
        toast.success('تم دمج النسخة الاحتياطية مع بياناتك بنجاح');
        return true;
      }

      if (Array.isArray(parsed.expenses)) setExpenses(parsed.expenses);
      if (Array.isArray(parsed.income)) setIncome(parsed.income);
      if (Array.isArray(parsed.categories) && parsed.categories.length > 0) setCategories(parsed.categories);
      if (Array.isArray(parsed.accounts) && parsed.accounts.length > 0) setAccounts(parsed.accounts);
      if (Array.isArray(parsed.budgets)) setBudgets(parsed.budgets);
      if (Array.isArray(parsed.goals)) setGoals(parsed.goals);
      if (Array.isArray(parsed.debts)) setDebts(parsed.debts);
      if (incomingGamaeya) setGamaeyaList(incomingGamaeya);
      if (Array.isArray(parsed.recurringExpenses)) setRecurringExpenses(parsed.recurringExpenses);
      if (typeof parsed.currency === 'string' && parsed.currency) setCurrency(parsed.currency);
      if (typeof parsed.userName === 'string' && parsed.userName.trim()) setUserName(parsed.userName);
      if (typeof parsed.dailyBudget === 'number' && parsed.dailyBudget > 0) setDailyBudget(parsed.dailyBudget);
      if (typeof parsed.rollingBudgetEnabled === 'boolean') setRollingBudgetEnabled(parsed.rollingBudgetEnabled);
      if (parsed.theme === 'light' || parsed.theme === 'dark') setTheme(parsed.theme);
      if (isAccentPresetId(parsed.accentColor)) setAccentColor(parsed.accentColor);
      if (typeof parsed.customAccentHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.customAccentHex)) {
        setCustomAccentHexState(parsed.customAccentHex);
        safeStorage.setItem(THEME_STORAGE_KEYS.customHex, parsed.customAccentHex);
      }
      if (isDarkToneId(parsed.darkTone)) setDarkTone(parsed.darkTone);
      if (isFontScaleId(parsed.fontScale)) setFontScale(parsed.fontScale);
      if (isDensityId(parsed.density)) setDensity(parsed.density);
      toast.success('تم استيراد البيانات بنجاح');
      return true;
    } catch {
      toast.error('ملف النسخة الاحتياطية غير صالح');
      return false;
    }
  };

  const resetData = useCallback((options?: { silent?: boolean }) => {
    const zeroedAccounts = createDefaultAccounts(true);
    const freshCategories = createDefaultCategories();
    const freshRoundUp: AutoRoundUpSetting = { enabled: false, targetGoalId: '', multiplier: 1 };

    // Remove all app-owned financial/cache/alert keys while preserving account session & UI preferences
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || PRESERVED_STORAGE_KEYS.has(key)) continue;
        if (
          key.startsWith('masarifi_') ||
          key.startsWith('challenge_progress_') ||
          key === 'dashboard_active_tab'
        ) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach(key => safeStorage.removeItem(key));
    } catch {
      // Ignore storage enumeration issues
    }

    try {
      const sessionKeys: string[] = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        if (key && key.startsWith('masarifi_')) {
          sessionKeys.push(key);
        }
      }
      sessionKeys.forEach(key => sessionStorage.removeItem(key));
    } catch {
      // Ignore sessionStorage issues
    }

    // Persist the zeroed/empty baseline synchronously so even an immediate reload stays reset
    safeStorage.setItem(DATA_RESET_FLAG_KEY, 'true');
    safeStorage.setItem(STORAGE_KEYS.expenses, '[]');
    safeStorage.setItem(STORAGE_KEYS.income, '[]');
    safeStorage.setItem(STORAGE_KEYS.budgets, '[]');
    safeStorage.setItem(STORAGE_KEYS.debts, '[]');
    safeStorage.setItem(STORAGE_KEYS.gamaeyas, '[]');
    safeStorage.setItem(STORAGE_KEYS.recurring, '[]');
    safeStorage.setItem(STORAGE_KEYS.goals, '[]');
    safeStorage.setItem(STORAGE_KEYS.accounts, JSON.stringify(zeroedAccounts));
    safeStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(freshCategories));
    safeStorage.setItem(STORAGE_KEYS.currency, 'TND');

    setExpenses([]);
    setIncome([]);
    setBudgets([]);
    setDebts([]);
    setGamaeyaList([]);
    setRecurringExpenses([]);
    setAccounts(zeroedAccounts);
    setCategories(freshCategories);
    setGoals([]);
    setCurrency('TND');
    setDailyBudgetState(35);
    setRollingBudgetEnabledState(true);
    setAutoRoundUpSetting(freshRoundUp);
    setActiveChallenge(undefined);
    setNotifications([]);
    setAiInsights(null);
    setIsAddModalOpen(false);
    setEditingExpense(null);
    setInitialGoalId(null);
    setInitialModalType(null);
    setInitialModalTemplate(null);

    if (!options?.silent) {
      toast.success('تم تصفير جميع البيانات والأرصدة بنجاح');
    }
  }, []);

  const contextValue = useMemo(() => ({
    expenses,
    income,
    categories,
    accounts,
    budgets,
    goals,
    debts,
    gamaeyaList,
    gamaeyas: gamaeyaList,
    recurringExpenses,
    currency,
    setCurrency,
    hasCompletedOnboarding,
    completeOnboarding,
    theme,
    setTheme,
    accentColor,
    setAccentColor,
    customAccentHex,
    setCustomAccentHex,
    darkTone,
    setDarkTone,
    fontScale,
    setFontScale,
    density,
    setDensity,
    resetAppearance,
    userName,
    setUserName,
    achievements,
    bestStreak,
    autoRoundUpSetting,
    updateAutoRoundUpSetting,
    activeChallenge,
    updateActiveChallenge,
    offlineMode,
    toggleOfflineMode,
    isPinSet,
    isLocked,
    lockApp,
    autoLockMinutes,
    setAutoLockMinutes,
    lastBackupAt,
    recordBackupNow,
    hideBalances,
    toggleHideBalances,
    setAppPin,
    verifyAppPin,
    pinLockoutUntil,
    user,
    isAuthReady,
    setIsAddModalOpen,
    setEditingExpense,
    setInitialGoalId,
    setInitialModalType,
    setInitialModalTemplate,
    login,
    logout,
    addExpense,
    updateExpense,
    deleteExpense,
    bulkUpdateExpenses,
    bulkUpdateIncome,
    bulkDeleteTransactions,
    addIncome,
    updateIncome,
    deleteIncome,
    addRecurringExpense,
    updateRecurringExpense,
    deleteRecurringExpense,
    payRecurringExpenseNow,
    addCategory,
    updateCategory,
    deleteCategory,
    reorderCategories,
    renameSubcategory,
    addAccount,
    updateAccount,
    deleteAccount,
    transferAccount,
    reconcileAccount,
    splitExpense,
    addDebt,
    addDebtPayment,
    toggleDebtPaid,
    deleteDebt,
    restoreDebt,
    addGamaeya,
    payGamaeyaMonth,
    receiveGamaeyaPayout,
    deleteGamaeya,
    addGoal,
    updateGoal,
    deleteGoal,
    setBudget,
    dailyBudget,
    setDailyBudget,
    rollingBudgetEnabled,
    setRollingBudgetEnabled,
    firstDayOfMonth,
    notifications,
    removeNotification,
    aiInsights,
    updateAIInsights,
    exportData,
    importData,
    resetData,
    migrateAugustDataToSeptember,
    migrateSeptemberDataToAugust,
    applyTunisianFamilyTemplate
  }), [
    expenses, income, categories, accounts, budgets, goals, debts, gamaeyaList, recurringExpenses,
    currency, setCurrency, hasCompletedOnboarding, completeOnboarding,
    theme, setTheme, accentColor, setAccentColor, customAccentHex, setCustomAccentHex,
    darkTone, setDarkTone, fontScale, setFontScale, density, setDensity, resetAppearance,
    userName, setUserName, achievements, bestStreak, autoRoundUpSetting, updateAutoRoundUpSetting,
    activeChallenge, updateActiveChallenge, offlineMode, toggleOfflineMode,
    isPinSet, isLocked, lockApp, autoLockMinutes, setAutoLockMinutes, lastBackupAt, recordBackupNow, hideBalances, toggleHideBalances, setAppPin, verifyAppPin, pinLockoutUntil, user, isAuthReady,
    dailyBudget, setDailyBudget,
    rollingBudgetEnabled, setRollingBudgetEnabled, firstDayOfMonth, notifications, aiInsights, resetData
  ]);

  const addModalValue = useMemo<AddModalStateContextType>(() => ({
    isAddModalOpen,
    setIsAddModalOpen,
    editingExpense,
    setEditingExpense,
    initialGoalId,
    setInitialGoalId,
    initialModalType,
    setInitialModalType,
    initialModalTemplate,
    setInitialModalTemplate,
  }), [isAddModalOpen, editingExpense, initialGoalId, initialModalType, initialModalTemplate]);

  return (
    <AppContext.Provider value={contextValue}>
      <AddModalStateContext.Provider value={addModalValue}>
        {children}
      </AddModalStateContext.Provider>
    </AppContext.Provider>
  );
};

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppContext must be used within an AppProvider');
  }
  return context;
};

export const useAddModalState = () => {
  const context = useContext(AddModalStateContext);
  if (!context) {
    throw new Error('useAddModalState must be used within an AppProvider');
  }
  return context;
};
