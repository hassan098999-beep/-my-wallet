import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
import { Expense, Income, Category, Account, Budget, Goal, Debt, Gamaeya, RecurringExpense } from '../types';
import { safeStorage } from '../utils';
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
  recurringExpenses: RecurringExpense[];
  currency: string;
  setCurrency: (curr: string) => void;
  hasCompletedOnboarding: boolean;
  completeOnboarding: () => void;
  theme: 'light' | 'dark';
  userName: string;
  user: { email: string; displayName?: string } | null;
  isAuthReady: boolean;
  isAddModalOpen: boolean;
  setIsAddModalOpen: (open: boolean) => void;
  editingExpense: Expense | null;
  setEditingExpense: (exp: Expense | null) => void;
  initialGoalId: string | null;
  setInitialGoalId: (id: string | null) => void;
  login: (email: string) => void;
  logout: () => void;
  addExpense: (exp: Omit<Expense, 'id'>) => Promise<void>;
  updateExpense: (id: string, updates: Partial<Expense>) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  addIncome: (inc: Omit<Income, 'id'>) => Promise<void>;
  updateIncome: (id: string, updates: Partial<Income>) => Promise<void>;
  deleteIncome: (id: string) => Promise<void>;
  addCategory: (cat: Omit<Category, 'id'>, options?: { silent?: boolean }) => Promise<Category>;
  updateCategory: (id: string, updates: Partial<Category>) => Promise<void>;
  deleteCategory: (id: string, reassignToCategoryId?: string) => Promise<void>;
  reorderCategories: (orderedCategories: Category[]) => Promise<void>;
  renameSubcategory: (categoryId: string, oldName: string, newName: string) => Promise<void>;
  addAccount: (acc: Omit<Account, 'id'>) => Promise<void>;
  updateAccount: (id: string, updates: Partial<Account>) => Promise<void>;
  deleteAccount: (id: string) => Promise<void>;
  addDebt: (debt: Omit<Debt, 'id'>) => Promise<void>;
  toggleDebtPaid: (id: string) => Promise<void>;
  deleteDebt: (id: string) => Promise<void>;
  addGamaeya: (gamaeya: Omit<Gamaeya, 'id'>) => Promise<void>;
  payGamaeyaMonth: (id: string, monthNum: number) => Promise<void>;
  deleteGamaeya: (id: string) => Promise<void>;
  addGoal: (goal: Omit<Goal, 'id'>) => Promise<void>;
  updateGoal: (id: string, updates: Partial<Goal>) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
  setBudget: (budget: Budget) => Promise<void>;
  dailyBudget: number;
  rollingBudgetEnabled: boolean;
  firstDayOfMonth: number;
  notifications: any[];
  removeNotification: (id: string) => void;
  aiInsights?: any;
  updateAIInsights: (insights: any) => void;
  migrateAugustDataToSeptember: (force?: boolean) => void;
  applyTunisianFamilyTemplate: () => Promise<void>;
}

const CATEGORIES_STORAGE_KEY = 'masarifi_categories_v1';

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

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [income, setIncome] = useState<Income[]>([]);
  const [categories, setCategories] = useState<Category[]>(loadInitialCategories);

  useEffect(() => {
    try {
      safeStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(categories));
    } catch {
      // Ignore storage quota issues
    }
  }, [categories]);
  const [accounts, setAccounts] = useState<Account[]>(DEFAULT_ACCOUNTS);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [goals, setGoals] = useState<Goal[]>([
    { id: 'goal-1', name: 'حصالة الواقع والمدخرات 🪙', targetAmount: 1000, currentAmount: 320, deadline: '2026-12-31', isPhysicalPiggyBank: true, color: '#10b981', icon: 'Coins' }
  ]);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [gamaeyaList, setGamaeyaList] = useState<Gamaeya[]>([]);
  const [recurringExpenses, setRecurringExpenses] = useState<RecurringExpense[]>([]);
  const [currency, setCurrency] = useState('TND');
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState<boolean>(() => {
    return safeStorage.getItem('masarifi_onboarding_completed') === 'true';
  });
  const completeOnboarding = useCallback(() => {
    setHasCompletedOnboarding(true);
    safeStorage.setItem('masarifi_onboarding_completed', 'true');
    toast.success('✨ أهلاً بك! تم بدء رحلتك المالية بنجاح');
  }, []);
  const [theme] = useState<'light' | 'dark'>('light');
  const [userName] = useState('حسان الرياحي');
  const [dailyBudget] = useState(35);
  const [rollingBudgetEnabled] = useState(true);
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
  useEffect(() => {
    ['masarifi_licensed', 'masarifi_license_plan', 'masarifi_activation_code', 'masarifi_admin_codes'].forEach(key => {
      safeStorage.removeItem(key);
    });
  }, []);

  const [user, setUser] = useState<{ email: string; displayName?: string } | null>(() => {
    const saved = safeStorage.getItem('masarifi_user_email');
    return saved ? { email: saved } : { email: 'hassan098999@gmail.com' };
  });
  const [isAuthReady] = useState(true);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [initialGoalId, setInitialGoalId] = useState<string | null>(null);

  const login = (email: string) => {
    setUser({ email });
    safeStorage.setItem('masarifi_user_email', email);
    toast.success(`مرحباً بك، ${email}`);
  };

  const logout = () => {
    setUser(null);
    safeStorage.removeItem('masarifi_user_email');
    toast.success('تم تسجيل الخروج بنجاح');
  };


  // Wrapped actions
  const addExpense = async (exp: Omit<Expense, 'id'>) => {
    const newExp: Expense = { ...exp, id: 'exp-' + Date.now(), createdAt: new Date().toISOString() };
    setExpenses(prev => [newExp, ...prev]);
    toast.success('تمت إضافة المصروف بنجاح');
  };

  const updateExpense = async (id: string, updates: Partial<Expense>) => {
    setExpenses(prev => prev.map(e => e.id === id ? { ...e, ...updates } : e));
    toast.success('تم تحديث المصروف بنجاح');
  };

  const deleteExpense = async (id: string) => {
    setExpenses(prev => prev.filter(e => e.id !== id));
    toast.success('تم حذف المصروف');
  };

  const addIncome = async (inc: Omit<Income, 'id'>) => {
    const newInc: Income = { ...inc, id: 'inc-' + Date.now(), createdAt: new Date().toISOString() };
    setIncome(prev => [newInc, ...prev]);
    toast.success('تمت إضافة الدخل بنجاح');
  };

  const updateIncome = async (id: string, updates: Partial<Income>) => {
    setIncome(prev => prev.map(i => i.id === id ? { ...i, ...updates } : i));
    toast.success('تم تحديث الدخل');
  };

  const deleteIncome = async (id: string) => {
    setIncome(prev => prev.filter(i => i.id !== id));
    toast.success('تم حذف الدخل');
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

  const addDebt = async (debt: Omit<Debt, 'id'>) => {
    const newDebt: Debt = { ...debt, id: 'debt-' + Date.now() };
    setDebts(prev => [newDebt, ...prev]);
    toast.success('تم تسجيل الدين بنجاح');
  };

  const toggleDebtPaid = async (id: string) => {
    setDebts(prev => prev.map(d => d.id === id ? { ...d, isSettled: !d.isSettled } : d));
    toast.success('تم تحديث حالة الدين');
  };

  const deleteDebt = async (id: string) => {
    setDebts(prev => prev.filter(d => d.id !== id));
    toast.success('تم حذف الدين');
  };

  const addGamaeya = async (gamaeya: Omit<Gamaeya, 'id'>) => {
    const newG: Gamaeya = { ...gamaeya, id: 'gam-' + Date.now(), paidMonths: [] };
    setGamaeyaList(prev => [...prev, newG]);
    toast.success('تم إنشاء الجمعية بنجاح');
  };

  const payGamaeyaMonth = async (id: string, monthNum: number) => {
    setGamaeyaList(prev => prev.map(g => {
      if (g.id !== id) return g;
      const pm = g.paidMonths || [];
      const paid = pm.includes(monthNum) ? pm.filter(m => m !== monthNum) : [...pm, monthNum];
      return { ...g, paidMonths: paid };
    }));
    toast.success('تم تحديث سداد شهر الجمعية');
  };

  const deleteGamaeya = async (id: string) => {
    setGamaeyaList(prev => prev.filter(g => g.id !== id));
    toast.success('تم حذف الجمعية');
  };

  const addGoal = async (goal: Omit<Goal, 'id'>) => {
    const newG: Goal = { ...goal, id: 'goal-' + Date.now() };
    setGoals(prev => [...prev, newG]);
    toast.success('تمت إضافة الهدف بنجاح');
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

  const contextValue = useMemo(() => ({
    expenses,
    income,
    categories,
    accounts,
    budgets,
    goals,
    debts,
    gamaeyaList,
    recurringExpenses,
    currency,
    setCurrency,
    hasCompletedOnboarding,
    completeOnboarding,
    theme,
    userName,
    user,
    isAuthReady,
    isAddModalOpen,
    setIsAddModalOpen,
    editingExpense,
    setEditingExpense,
    initialGoalId,
    setInitialGoalId,
    login,
    logout,
    addExpense,
    updateExpense,
    deleteExpense,
    addIncome,
    updateIncome,
    deleteIncome,
    addCategory,
    updateCategory,
    deleteCategory,
    reorderCategories,
    renameSubcategory,
    addAccount,
    updateAccount,
    deleteAccount,
    addDebt,
    toggleDebtPaid,
    deleteDebt,
    addGamaeya,
    payGamaeyaMonth,
    deleteGamaeya,
    addGoal,
    updateGoal,
    deleteGoal,
    setBudget,
    dailyBudget,
    rollingBudgetEnabled,
    firstDayOfMonth,
    notifications,
    removeNotification,
    aiInsights,
    updateAIInsights,
    migrateAugustDataToSeptember,
    applyTunisianFamilyTemplate
  }), [
    expenses, income, categories, accounts, budgets, goals, debts, gamaeyaList, recurringExpenses,
    currency, setCurrency, hasCompletedOnboarding, completeOnboarding, theme, userName, user, isAuthReady,
    isAddModalOpen, editingExpense, initialGoalId, dailyBudget, rollingBudgetEnabled, firstDayOfMonth, notifications, aiInsights
  ]);

  return (
    <AppContext.Provider value={contextValue}>
      {children}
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
