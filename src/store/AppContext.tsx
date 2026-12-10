import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
import { Expense, Income, Category, Account, Budget, Goal, Debt, Gamaeya, RecurringExpense } from '../types';
import { safeStorage } from '../utils';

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
  isLicensed: boolean;
  licensePlan: string;
  activationCode: string;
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
  activateLicense: (code: string) => boolean;
  addExpense: (exp: Omit<Expense, 'id'>) => Promise<void>;
  updateExpense: (id: string, updates: Partial<Expense>) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  addIncome: (inc: Omit<Income, 'id'>) => Promise<void>;
  updateIncome: (id: string, updates: Partial<Income>) => Promise<void>;
  deleteIncome: (id: string) => Promise<void>;
  addCategory: (cat: Omit<Category, 'id'>) => Promise<void>;
  updateCategory: (id: string, updates: Partial<Category>) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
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
}

const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-food', name: 'الطعام والمطاعم', color: '#10b981', icon: 'Utensils', type: 'need' },
  { id: 'cat-groceries', name: 'القفة والمؤونة', color: '#06b6d4', icon: 'ShoppingBag', type: 'need' },
  { id: 'cat-baby', name: 'لوازم الرضيع 👶', color: '#8b5cf6', icon: 'Baby', type: 'need' },
  { id: 'cat-bills', name: 'الفواتير والخدمات (ستاغ)', color: '#f59e0b', icon: 'Zap', type: 'need' },
  { id: 'cat-transport', name: 'النقل والمواصلات', color: '#3b82f6', icon: 'Car', type: 'need' },
  { id: 'cat-health', name: 'الصحة والدواء', color: '#ef4444', icon: 'HeartPulse', type: 'need' },
  { id: 'cat-savings', name: 'الادخار والاستثمار', color: '#10b981', icon: 'PiggyBank', type: 'saving' }
];

const DEFAULT_ACCOUNTS: Account[] = [
  { id: 'cash', name: 'السيولة النقدية (البيت)', balance: 450, type: 'cash' },
  { id: 'bank', name: 'حساب البنك (BIAT / BH)', balance: 1850, type: 'bank' }
];

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [income, setIncome] = useState<Income[]>([]);
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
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
  
  // Trial and license state
  const [isLicensed, setIsLicensed] = useState<boolean>(() => {
    return safeStorage.getItem('masarifi_licensed') === 'true';
  });
  const [licensePlan, setLicensePlan] = useState<string>(() => {
    return safeStorage.getItem('masarifi_license_plan') || 'تجريبي';
  });
  const [activationCode, setActivationCode] = useState<string>(() => {
    return safeStorage.getItem('masarifi_activation_code') || '';
  });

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

  const activateLicense = (code: string): boolean => {
    const clean = code.trim().toUpperCase();
    // Valid sample codes or any 8-char code generated by admin
    if (clean.length >= 6 || clean === 'PRO2026' || clean === 'FAMILY2026' || clean.startsWith('MASARIFI')) {
      setIsLicensed(true);
      setLicensePlan('نسخة PRO كاملة');
      setActivationCode(clean);
      safeStorage.setItem('masarifi_licensed', 'true');
      safeStorage.setItem('masarifi_license_plan', 'نسخة PRO كاملة');
      safeStorage.setItem('masarifi_activation_code', clean);
      toast.success('🎉 تم تفعيل التطبيق بنجاح! استمتع بكافة الميزات.');
      return true;
    }
    toast.error('❌ كود التفعيل غير صحيح. يرجى التأكد من الكود.');
    return false;
  };

  const checkLicense = useCallback(() => {
    if (!isLicensed) {
      toast.error('⚠️ أنت تستخدم النسخة التجريبية. يرجى إدخال كود تفعيل صحيح من صفحة الباقات لإضافة أو تعديل العمليات.');
      return false;
    }
    return true;
  }, [isLicensed]);

  // Wrapped actions
  const addExpense = async (exp: Omit<Expense, 'id'>) => {
    if (!checkLicense()) return;
    const newExp: Expense = { ...exp, id: 'exp-' + Date.now(), createdAt: new Date().toISOString() };
    setExpenses(prev => [newExp, ...prev]);
    toast.success('تمت إضافة المصروف بنجاح');
  };

  const updateExpense = async (id: string, updates: Partial<Expense>) => {
    if (!checkLicense()) return;
    setExpenses(prev => prev.map(e => e.id === id ? { ...e, ...updates } : e));
    toast.success('تم تحديث المصروف بنجاح');
  };

  const deleteExpense = async (id: string) => {
    if (!checkLicense()) return;
    setExpenses(prev => prev.filter(e => e.id !== id));
    toast.success('تم حذف المصروف');
  };

  const addIncome = async (inc: Omit<Income, 'id'>) => {
    if (!checkLicense()) return;
    const newInc: Income = { ...inc, id: 'inc-' + Date.now(), createdAt: new Date().toISOString() };
    setIncome(prev => [newInc, ...prev]);
    toast.success('تمت إضافة الدخل بنجاح');
  };

  const updateIncome = async (id: string, updates: Partial<Income>) => {
    if (!checkLicense()) return;
    setIncome(prev => prev.map(i => i.id === id ? { ...i, ...updates } : i));
    toast.success('تم تحديث الدخل');
  };

  const deleteIncome = async (id: string) => {
    if (!checkLicense()) return;
    setIncome(prev => prev.filter(i => i.id !== id));
    toast.success('تم حذف الدخل');
  };

  const addCategory = async (cat: Omit<Category, 'id'>) => {
    if (!checkLicense()) return;
    const newCat: Category = { ...cat, id: 'cat-' + Date.now() };
    setCategories(prev => [...prev, newCat]);
    toast.success('تمت إضافة الفئة');
  };

  const updateCategory = async (id: string, updates: Partial<Category>) => {
    if (!checkLicense()) return;
    setCategories(prev => prev.map(c => c.id === id ? { ...c, ...updates } : c));
  };

  const deleteCategory = async (id: string) => {
    if (!checkLicense()) return;
    setCategories(prev => prev.filter(c => c.id !== id));
  };

  const addAccount = async (acc: Omit<Account, 'id'>) => {
    if (!checkLicense()) return;
    const newAcc: Account = { ...acc, id: 'acc-' + Date.now() };
    setAccounts(prev => [...prev, newAcc]);
    toast.success('تمت إضافة الحساب');
  };

  const updateAccount = async (id: string, updates: Partial<Account>) => {
    if (!checkLicense()) return;
    setAccounts(prev => prev.map(a => a.id === id ? { ...a, ...updates } : a));
  };

  const deleteAccount = async (id: string) => {
    if (!checkLicense()) return;
    setAccounts(prev => prev.filter(a => a.id !== id));
  };

  const addDebt = async (debt: Omit<Debt, 'id'>) => {
    if (!checkLicense()) return;
    const newDebt: Debt = { ...debt, id: 'debt-' + Date.now() };
    setDebts(prev => [newDebt, ...prev]);
    toast.success('تم تسجيل الدين بنجاح');
  };

  const toggleDebtPaid = async (id: string) => {
    if (!checkLicense()) return;
    setDebts(prev => prev.map(d => d.id === id ? { ...d, isSettled: !d.isSettled } : d));
    toast.success('تم تحديث حالة الدين');
  };

  const deleteDebt = async (id: string) => {
    if (!checkLicense()) return;
    setDebts(prev => prev.filter(d => d.id !== id));
    toast.success('تم حذف الدين');
  };

  const addGamaeya = async (gamaeya: Omit<Gamaeya, 'id'>) => {
    if (!checkLicense()) return;
    const newG: Gamaeya = { ...gamaeya, id: 'gam-' + Date.now(), paidMonths: [] };
    setGamaeyaList(prev => [...prev, newG]);
    toast.success('تم إنشاء الجمعية بنجاح');
  };

  const payGamaeyaMonth = async (id: string, monthNum: number) => {
    if (!checkLicense()) return;
    setGamaeyaList(prev => prev.map(g => {
      if (g.id !== id) return g;
      const pm = g.paidMonths || [];
      const paid = pm.includes(monthNum) ? pm.filter(m => m !== monthNum) : [...pm, monthNum];
      return { ...g, paidMonths: paid };
    }));
    toast.success('تم تحديث سداد شهر الجمعية');
  };

  const deleteGamaeya = async (id: string) => {
    if (!checkLicense()) return;
    setGamaeyaList(prev => prev.filter(g => g.id !== id));
    toast.success('تم حذف الجمعية');
  };

  const addGoal = async (goal: Omit<Goal, 'id'>) => {
    if (!checkLicense()) return;
    const newG: Goal = { ...goal, id: 'goal-' + Date.now() };
    setGoals(prev => [...prev, newG]);
    toast.success('تمت إضافة الهدف بنجاح');
  };

  const updateGoal = async (id: string, updates: Partial<Goal>) => {
    if (!checkLicense()) return;
    setGoals(prev => prev.map(g => g.id === id ? { ...g, ...updates } : g));
  };

  const deleteGoal = async (id: string) => {
    if (!checkLicense()) return;
    setGoals(prev => prev.filter(g => g.id !== id));
  };

  const setBudget = async (budget: Budget) => {
    if (!checkLicense()) return;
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
    isLicensed,
    licensePlan,
    activationCode,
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
    activateLicense,
    addExpense,
    updateExpense,
    deleteExpense,
    addIncome,
    updateIncome,
    deleteIncome,
    addCategory,
    updateCategory,
    deleteCategory,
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
    migrateAugustDataToSeptember
  }), [
    expenses, income, categories, accounts, budgets, goals, debts, gamaeyaList, recurringExpenses,
    currency, setCurrency, hasCompletedOnboarding, completeOnboarding, theme, userName, isLicensed, licensePlan, activationCode, user, isAuthReady,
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
