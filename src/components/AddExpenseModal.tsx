import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useAppContext, QuickModalTemplate } from '../store/AppContext';
import { PaymentMethod, Expense, Category } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import {
  cn,
  hapticFeedback,
  getBudgetMonth,
  getBudgetRange,
  getWeekRange,
  safeParseISO,
  safeStorage,
} from '../utils';
import { getCategoryBudgetAlertSettings } from '../utils/budgetAlerts';
import { normalizeArabic } from '../constants/categoryCatalog';
import {
  AddExpenseSubView,
  CategoryBudgetInsight,
  LAST_USED_STORAGE_KEY,
  QuickExpenseTemplate,
  RAPID_MODE_STORAGE_KEY,
  SessionEntry,
  TransactionType,
  appendExpressionKey,
  buildFrequentPresets,
  buildNoteSuggestions,
  evaluateExpression,
  formatCleanNumber,
  hasMathOperator,
  incrementExpressionAmount,
  inferCategoryFromNote,
  loadPinnedTemplates,
  savePinnedTemplates,
  toLocalISODate,
} from './add-expense/utils';
import { AddExpenseTypeSelector } from './add-expense/AddExpenseTypeSelector';
import { CalculatorView } from './add-expense/CalculatorView';
import { CategorySelectionModal } from './add-expense/CategorySelectionModal';
import { AccountSelectionModal } from './add-expense/AccountSelectionModal';
import { DetailsModal } from './add-expense/DetailsModal';

interface AddExpenseModalProps {
  isOpen: boolean;
  isClosing?: boolean;
  onClose: () => void;
  editExpenseData?: Expense;
  initialGoalId?: string;
  initialType?: TransactionType;
  initialTemplate?: QuickModalTemplate;
}

const AddExpenseModal: React.FC<AddExpenseModalProps> = ({
  isOpen,
  isClosing = false,
  onClose,
  editExpenseData,
  initialGoalId,
  initialType,
  initialTemplate,
}) => {
  const {
    categories,
    accounts,
    expenses,
    income,
    goals,
    addExpense,
    addIncome,
    updateExpense,
    deleteExpense,
    deleteIncome,
    transferAccount,
    addCategory,
    currency,
    budgets,
    firstDayOfMonth,
    autoRoundUpSetting,
  } = useAppContext();

  const isRealEdit = Boolean(editExpenseData?.id);
  const openInTransferMode = Boolean(editExpenseData?.isTransfer && !editExpenseData?.id);

  const [type, setType] = useState<TransactionType>('expense');
  const [expression, setExpression] = useState('0');
  const [categoryId, setCategoryId] = useState('');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [date, setDate] = useState(() => toLocalISODate());
  const [source, setSource] = useState('');
  const [note, setNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [loading, setLoading] = useState(false);
  const [categorySearchQuery, setCategorySearchQuery] = useState('');
  const [goalId, setGoalId] = useState('');
  const [isAutoMatched, setIsAutoMatched] = useState(false);
  const [activeView, setActiveView] = useState<AddExpenseSubView>('main');

  // Rapid continuous entry mode preference (persisted)
  const [rapidMode, setRapidMode] = useState<boolean>(
    () => safeStorage.getItem(RAPID_MODE_STORAGE_KEY) === 'true'
  );

  // Pinned quick templates (persisted) & current-session log (reset on close)
  const [pinnedTemplates, setPinnedTemplates] = useState<QuickExpenseTemplate[]>(loadPinnedTemplates);
  const [sessionEntries, setSessionEntries] = useState<SessionEntry[]>([]);

  // Inline custom category creation state
  const [isAddingCustomCategory, setIsAddingCustomCategory] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState('#10b981');
  const [newCatIcon, setNewCatIcon] = useState('Circle');
  const [newCatType, setNewCatType] = useState<'need' | 'want' | 'saving'>('need');

  // Track open transition & manual category override
  const wasOpenRef = useRef(false);
  const lastEditIdRef = useRef<string | undefined>(undefined);
  const manualCategoryRef = useRef(false);
  const lastMarkerTsRef = useRef(0);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId),
    [categories, categoryId]
  );
  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === accountId),
    [accounts, accountId]
  );
  const selectedToAccount = useMemo(
    () => accounts.find((a) => a.id === toAccountId),
    [accounts, toAccountId]
  );

  const favoriteCategories = useMemo(() => {
    if (type !== 'expense' || !expenses || expenses.length === 0) return [];

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const recent = expenses.filter((exp) => !exp.isTransfer && safeParseISO(exp.date) >= thirtyDaysAgo);
    const target = recent.length > 0 ? recent : expenses.filter((exp) => !exp.isTransfer);

    const counts: Record<string, number> = {};
    for (const exp of target) {
      if (exp.categoryId) {
        counts[exp.categoryId] = (counts[exp.categoryId] || 0) + 1;
      }
    }

    return Object.keys(counts)
      .sort((a, b) => counts[b] - counts[a])
      .map((id) => categories.find((c) => c.id === id))
      .filter((c): c is Category => Boolean(c))
      .slice(0, 6);
  }, [expenses, categories, type]);

  const validPinnedTemplates = useMemo(() => {
    const validCatIds = new Set(categories.map((c) => c.id));
    return pinnedTemplates.filter((t) => validCatIds.has(t.categoryId));
  }, [pinnedTemplates, categories]);

  const frequentPresets = useMemo(
    () => buildFrequentPresets(expenses, categories, validPinnedTemplates, 6),
    [expenses, categories, validPinnedTemplates]
  );

  const noteSuggestions = useMemo(
    () => buildNoteSuggestions(expenses, categoryId, note, 6),
    [expenses, categoryId, note]
  );

  const currentCategoryBudgetInsight = useMemo<CategoryBudgetInsight | null>(() => {
    if (!isOpen || type !== 'expense' || !categoryId) return null;
    if (selectedCategory?.type === 'saving') return null;

    const targetDate = safeParseISO(date);
    const targetMonth = getBudgetMonth(targetDate, firstDayOfMonth || 1);
    const targetBudget = budgets?.find((b) => b.month === targetMonth) || null;
    const limit = Number(targetBudget?.categoryBudgets?.[categoryId]) || 0;
    if (limit <= 0) return null;

    const period: 'monthly' | 'weekly' =
      targetBudget?.categoryPeriods?.[categoryId] === 'weekly' ? 'weekly' : 'monthly';
    const { start, end } =
      period === 'weekly'
        ? getWeekRange(targetDate, 1)
        : getBudgetRange(targetMonth, firstDayOfMonth || 1);

    const spentThisMonth = (expenses || [])
      .filter((e) => {
        if (e.isTransfer || e.categoryId !== categoryId) return false;
        if (isRealEdit && editExpenseData && e.id === editExpenseData.id) return false;
        const d = safeParseISO(e.date);
        return d >= start && d <= end;
      })
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

    const evaluated = evaluateExpression(expression);
    const enteredAmount = Math.max(0, evaluated ?? 0);
    const spentAfter = spentThisMonth + enteredAmount;
    const remainingBefore = limit - spentThisMonth;
    const remainingAfter = limit - spentAfter;
    const percentageBefore = (spentThisMonth / limit) * 100;
    const percentageAfter = (spentAfter / limit) * 100;
    const alertSettings = getCategoryBudgetAlertSettings();
    const thresholdPercent = alertSettings.thresholdPercent || 80;

    const status: 'safe' | 'warning' | 'exceeded' =
      percentageAfter >= 100 ? 'exceeded' : percentageAfter >= thresholdPercent ? 'warning' : 'safe';
    const willCrossThreshold =
      status !== 'safe' &&
      enteredAmount > 0 &&
      percentageBefore < (status === 'exceeded' ? 100 : thresholdPercent);

    return {
      limit,
      spentThisMonth,
      spentAfter,
      remainingBefore,
      remainingAfter,
      enteredAmount,
      percentageAfter,
      thresholdPercent,
      status,
      willCrossThreshold,
      period,
    };
  }, [
    isOpen,
    type,
    categoryId,
    selectedCategory,
    date,
    firstDayOfMonth,
    budgets,
    expression,
    expenses,
    isRealEdit,
    editExpenseData,
  ]);

  // Initialize form ONLY when opening the modal (or switching the edited expense ID)
  useEffect(() => {
    if (!isOpen) {
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        lastEditIdRef.current = undefined;
        setSessionEntries([]);
        setActiveView('main');
        setCategorySearchQuery('');
        setIsAddingCustomCategory(false);
      }
      return;
    }

    const editId = editExpenseData?.id;
    const justOpened = !wasOpenRef.current;
    const editChanged = editId !== lastEditIdRef.current;
    if (!justOpened && !editChanged) return;

    wasOpenRef.current = true;
    lastEditIdRef.current = editId;
    setPinnedTemplates(loadPinnedTemplates());
    setActiveView('main');
    setCategorySearchQuery('');
    setIsAddingCustomCategory(false);
    setIsAutoMatched(false);

    if (isRealEdit && editExpenseData) {
      manualCategoryRef.current = true;
      setType('expense');
      setExpression(formatCleanNumber(editExpenseData.amount));
      setCategoryId(editExpenseData.categoryId || categories[0]?.id || '');
      setSubcategoryId(editExpenseData.subcategoryId || '');
      setAccountId(editExpenseData.accountId || accounts[0]?.id || '');
      setToAccountId(accounts.length > 1 ? accounts[1].id : '');
      setDate(editExpenseData.date || toLocalISODate());
      setNote(editExpenseData.note || '');
      setSource('');
      setPaymentMethod(editExpenseData.paymentMethod || 'cash');
      setGoalId('');
      return;
    }

    manualCategoryRef.current = false;

    let savedLastUsed: { accountId?: string; paymentMethod?: PaymentMethod; categoryId?: string } = {};
    try {
      const raw = safeStorage.getItem(LAST_USED_STORAGE_KEY);
      if (raw) savedLastUsed = JSON.parse(raw);
    } catch {
      // Ignore malformed cache
    }

    let sharedAmount = '';
    let sharedNote = '';
    try {
      const rawShared = safeStorage.getItem('masarifi_shared_intent');
      if (rawShared) {
        const parsed = JSON.parse(rawShared);
        if (parsed.amount) sharedAmount = formatCleanNumber(Number(parsed.amount));
        if (parsed.note) sharedNote = String(parsed.note);
        safeStorage.removeItem('masarifi_shared_intent');
      }
    } catch {
      // Ignore malformed shared intent
    }

    const validAccount = accounts.find((a) => a.id === savedLastUsed.accountId)?.id || accounts[0]?.id || '';
    const validToAccount =
      accounts.find((a) => a.id !== validAccount)?.id || accounts[1]?.id || accounts[0]?.id || '';
    const validCategory =
      categories.find((c) => c.id === savedLastUsed.categoryId)?.id || categories[0]?.id || '';

    if (initialTemplate) {
      const tplAccount =
        accounts.find((a) => a.id === initialTemplate.accountId)?.id || validAccount;
      const tplCategory =
        categories.find((c) => c.id === initialTemplate.categoryId)?.id || validCategory;
      manualCategoryRef.current = true;
      setType('expense');
      setExpression(initialTemplate.amount || '0');
      setCategoryId(tplCategory);
      setSubcategoryId(initialTemplate.subcategoryId || '');
      setIsAutoMatched(false);
      setAccountId(tplAccount);
      setToAccountId(validToAccount);
      setDate(toLocalISODate());
      setSource('');
      setNote(initialTemplate.note || '');
      setPaymentMethod(initialTemplate.paymentMethod || 'cash');
      setGoalId('');
      return;
    }

    const sharedMatch = sharedNote ? inferCategoryFromNote(sharedNote, categories, expenses) : null;

    setType(
      openInTransferMode
        ? 'transfer'
        : initialType || (initialGoalId ? 'income' : 'expense')
    );
    setExpression(sharedAmount || '0');
    setCategoryId(sharedMatch?.categoryId || validCategory);
    setSubcategoryId(sharedMatch?.subcategoryId || '');
    setIsAutoMatched(Boolean(sharedMatch));
    setAccountId(validAccount);
    setToAccountId(validToAccount);
    setDate(toLocalISODate());
    setSource('');
    setNote(sharedNote);
    setPaymentMethod(
      savedLastUsed.paymentMethod === 'card' || savedLastUsed.paymentMethod === 'transfer'
        ? savedLastUsed.paymentMethod
        : 'cash'
    );
    setGoalId(initialGoalId || '');
  }, [
    isOpen,
    editExpenseData,
    isRealEdit,
    openInTransferMode,
    initialGoalId,
    initialType,
    initialTemplate,
    categories,
    accounts,
    expenses,
  ]);

  // Lock body scroll while open
  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen]);

  // Smart auto-category matching when note changes (respects manual user selection)
  const handleNoteChange = useCallback(
    (nextNote: string) => {
      setNote(nextNote);
      if (type !== 'expense' || isRealEdit) return;
      if (!nextNote.trim()) {
        setIsAutoMatched(false);
        return;
      }
      if (manualCategoryRef.current) return;

      const match = inferCategoryFromNote(nextNote, categories, expenses);
      if (match && match.categoryId !== categoryId) {
        setCategoryId(match.categoryId);
        setSubcategoryId(match.subcategoryId || '');
        setIsAutoMatched(true);
      } else if (match && match.subcategoryId && match.subcategoryId !== subcategoryId) {
        setSubcategoryId(match.subcategoryId);
        setIsAutoMatched(true);
      }
    },
    [type, isRealEdit, categories, expenses, categoryId, subcategoryId]
  );

  const handleManualSelectCategory = useCallback((catId: string, sub?: string) => {
    manualCategoryRef.current = true;
    setIsAutoMatched(false);
    setCategoryId(catId);
    setSubcategoryId(sub || '');
  }, []);

  const handleToggleRapidMode = useCallback(() => {
    setRapidMode((prev) => {
      const next = !prev;
      safeStorage.setItem(RAPID_MODE_STORAGE_KEY, next ? 'true' : 'false');
      return next;
    });
  }, []);

  const handleSwapAccounts = useCallback(() => {
    setAccountId(toAccountId);
    setToAccountId(accountId);
  }, [accountId, toAccountId]);

  const handleKeyPress = useCallback((key: string) => {
    setExpression((prev) => appendExpressionKey(prev, key));
  }, []);

  const handleDelete = useCallback(() => {
    setExpression((prev) => (prev.length > 1 ? prev.slice(0, -1) : '0'));
  }, []);

  const handleClear = useCallback(() => {
    setExpression('0');
  }, []);

  const handleIncrementAmount = useCallback((delta: number) => {
    setExpression((prev) => incrementExpressionAmount(prev, delta));
  }, []);

  // Pinned template matching for current form state
  const matchingPinnedTemplate = useMemo(() => {
    if (type !== 'expense' || !categoryId) return null;
    const normNote = normalizeArabic(note);
    const normSub = normalizeArabic(subcategoryId);
    return (
      validPinnedTemplates.find(
        (t) =>
          t.categoryId === categoryId &&
          normalizeArabic(t.subcategoryId || '') === normSub &&
          normalizeArabic(t.note) === normNote
      ) || null
    );
  }, [type, categoryId, subcategoryId, note, validPinnedTemplates]);

  const handleTogglePinCurrent = useCallback(() => {
    if (matchingPinnedTemplate) {
      const updated = pinnedTemplates.filter((t) => t.id !== matchingPinnedTemplate.id);
      setPinnedTemplates(updated);
      savePinnedTemplates(updated);
      toast.success('تمت إزالة القالب من المفضلة');
      return;
    }

    const amount = evaluateExpression(expression);
    if (!selectedCategory || amount === null || amount <= 0) {
      toast.error('أدخل مبلغاً واختر فئة لتثبيت القالب');
      return;
    }

    const label = note.trim() || subcategoryId.trim() || selectedCategory.name;
    const newTemplate: QuickExpenseTemplate = {
      id: `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      amount,
      categoryId: selectedCategory.id,
      subcategoryId: subcategoryId || undefined,
      accountId: accountId || undefined,
      paymentMethod,
      note: note.trim(),
      isPinned: true,
    };

    const updated = [newTemplate, ...pinnedTemplates].slice(0, 12);
    setPinnedTemplates(updated);
    savePinnedTemplates(updated);
    toast.success(`تم تثبيت "${label}" كقالب سريع`);
  }, [matchingPinnedTemplate, pinnedTemplates, expression, selectedCategory, note, subcategoryId, accountId, paymentMethod]);

  const handleRemovePinnedTemplate = useCallback(
    (id: string) => {
      const updated = pinnedTemplates.filter((t) => t.id !== id);
      setPinnedTemplates(updated);
      savePinnedTemplates(updated);
    },
    [pinnedTemplates]
  );

  const handleApplyTemplate = useCallback(
    (tpl: QuickExpenseTemplate) => {
      manualCategoryRef.current = true;
      setIsAutoMatched(false);
      setType('expense');
      setExpression(formatCleanNumber(tpl.amount));
      setCategoryId(tpl.categoryId);
      setSubcategoryId(tpl.subcategoryId || '');
      if (tpl.accountId && accounts.some((a) => a.id === tpl.accountId)) {
        setAccountId(tpl.accountId);
      }
      setPaymentMethod(tpl.paymentMethod || 'cash');
      setNote(tpl.note || '');
    },
    [accounts]
  );

  const nextUniqueMarker = () => {
    const now = Date.now();
    const ts = now <= lastMarkerTsRef.current ? lastMarkerTsRef.current + 1 : now;
    lastMarkerTsRef.current = ts;
    return new Date(ts).toISOString();
  };

  const resetForNextEntry = useCallback(() => {
    setExpression('0');
    setNote('');
    setSubcategoryId('');
    setSource('');
    setIsAutoMatched(false);
    manualCategoryRef.current = false;
  }, []);

  const handleSubmit = useCallback(
    async (options?: { keepOpen?: boolean; templateOverride?: QuickExpenseTemplate }) => {
      if (loading) return;
      const keepOpen = Boolean(options?.keepOpen);
      const tpl = options?.templateOverride;

      const effectiveType: TransactionType = tpl ? 'expense' : type;
      const finalAmount = tpl ? tpl.amount : evaluateExpression(expression);

      if (finalAmount === null || finalAmount <= 0) {
        toast.error(
          finalAmount === null ? 'عملية حسابية غير صحيحة' : 'الرجاء إدخال مبلغ صحيح أكبر من الصفر'
        );
        return;
      }

      const effectiveAccountId =
        (tpl?.accountId && accounts.some((a) => a.id === tpl.accountId) ? tpl.accountId : accountId) ||
        accounts[0]?.id ||
        '';
      const effectiveCategoryId = tpl ? tpl.categoryId : categoryId;
      const effectiveSubcategoryId = tpl ? tpl.subcategoryId || '' : subcategoryId;
      const effectiveNote = tpl ? tpl.note : note.trim();
      const effectivePaymentMethod: PaymentMethod = tpl ? tpl.paymentMethod : paymentMethod;
      const effectiveDate = date || toLocalISODate();

      setLoading(true);
      try {
        if (effectiveType === 'transfer') {
          if (!effectiveAccountId || !toAccountId) {
            toast.error('الرجاء اختيار الحسابين');
            return;
          }
          if (effectiveAccountId === toAccountId) {
            toast.error('لا يمكن التحويل لنفس الحساب');
            return;
          }
          const fromAcc = accounts.find((a) => a.id === effectiveAccountId);
          if (fromAcc && fromAcc.balance < finalAmount) {
            toast.error('رصيد الحساب غير كافٍ');
            return;
          }

          await transferAccount(effectiveAccountId, toAccountId, finalAmount, effectiveDate, effectiveNote);
          hapticFeedback('success');

          if (keepOpen) {
            const toAcc = accounts.find((a) => a.id === toAccountId);
            const marker = nextUniqueMarker();
            setSessionEntries((prev) => [
              {
                id: marker,
                createdAtMarker: marker,
                type: 'transfer',
                amount: finalAmount,
                label: `تحويل إلى ${toAcc?.name || 'حساب'}`,
                color: '#6366f1',
                icon: 'ArrowRightLeft',
              },
              ...prev,
            ]);
            resetForNextEntry();
          } else {
            onClose();
          }
          return;
        }

        if (effectiveType === 'expense') {
          if (!effectiveAccountId || !effectiveCategoryId) {
            toast.error('الرجاء اختيار الفئة والحساب');
            return;
          }

          if (isRealEdit && editExpenseData && !tpl) {
            await updateExpense(editExpenseData.id, {
              amount: finalAmount,
              categoryId: effectiveCategoryId,
              subcategoryId: effectiveSubcategoryId || undefined,
              accountId: effectiveAccountId,
              date: effectiveDate,
              note: effectiveNote,
              paymentMethod: effectivePaymentMethod,
            });
            hapticFeedback('success');
            onClose();
            return;
          }

          const marker = nextUniqueMarker();
          safeStorage.setItem(
            LAST_USED_STORAGE_KEY,
            JSON.stringify({
              accountId: effectiveAccountId,
              paymentMethod: effectivePaymentMethod,
              categoryId: effectiveCategoryId,
            })
          );

          await addExpense({
            amount: finalAmount,
            categoryId: effectiveCategoryId,
            subcategoryId: effectiveSubcategoryId || undefined,
            accountId: effectiveAccountId,
            date: effectiveDate,
            note: effectiveNote,
            paymentMethod: effectivePaymentMethod,
            createdAt: marker,
          });
          hapticFeedback('success');

          if (keepOpen || tpl) {
            const cat = categories.find((c) => c.id === effectiveCategoryId);
            setSessionEntries((prev) => [
              {
                id: marker,
                createdAtMarker: marker,
                type: 'expense',
                amount: finalAmount,
                label: effectiveNote || effectiveSubcategoryId || cat?.name || 'مصروف',
                color: cat?.color || '#f43f5e',
                icon: cat?.icon || 'Circle',
              },
              ...prev,
            ]);
            if (!tpl) {
              resetForNextEntry();
            }
          } else {
            onClose();
          }
          return;
        }

        // Income
        const cleanSource = source.trim();
        if (!cleanSource) {
          toast.error('الرجاء اختيار أو كتابة مصدر الدخل');
          return;
        }

        const marker = nextUniqueMarker();
        await addIncome({
          source: cleanSource,
          amount: finalAmount,
          accountId: effectiveAccountId || 'cash',
          goalId: goalId || undefined,
          date: effectiveDate,
          note: effectiveNote,
          createdAt: marker,
        });
        hapticFeedback('success');

        if (keepOpen) {
          setSessionEntries((prev) => [
            {
              id: marker,
              createdAtMarker: marker,
              type: 'income',
              amount: finalAmount,
              label: cleanSource,
              color: '#10b981',
              icon: 'ArrowDownLeft',
            },
            ...prev,
          ]);
          resetForNextEntry();
        } else {
          onClose();
        }
      } catch (error) {
        console.error('Error saving transaction:', error);
        toast.error('حدث خطأ أثناء الحفظ');
        hapticFeedback('error');
      } finally {
        setLoading(false);
      }
    },
    [
      loading,
      type,
      expression,
      accounts,
      accountId,
      toAccountId,
      categoryId,
      subcategoryId,
      note,
      paymentMethod,
      date,
      source,
      goalId,
      isRealEdit,
      editExpenseData,
      categories,
      transferAccount,
      updateExpense,
      addExpense,
      addIncome,
      resetForNextEntry,
      onClose,
    ]
  );

  const handlePrimaryAction = useCallback(() => {
    if (hasMathOperator(expression)) {
      const result = evaluateExpression(expression);
      if (result === null) {
        toast.error('عملية حسابية غير صحيحة');
        return;
      }
      setExpression(formatCleanNumber(result));
      return;
    }
    handleSubmit({ keepOpen: false });
  }, [expression, handleSubmit]);

  const handleSaveAndContinue = useCallback(() => {
    if (hasMathOperator(expression)) {
      const result = evaluateExpression(expression);
      if (result === null) {
        toast.error('عملية حسابية غير صحيحة');
        return;
      }
      setExpression(formatCleanNumber(result));
      return;
    }
    handleSubmit({ keepOpen: true });
  }, [expression, handleSubmit]);

  const handleQuickLogTemplate = useCallback(
    (tpl: QuickExpenseTemplate) => {
      handleSubmit({ keepOpen: true, templateOverride: tpl });
    },
    [handleSubmit]
  );

  const handleUndoSessionEntry = useCallback(
    async (entry: SessionEntry) => {
      if (entry.type === 'expense') {
        const match = expenses.find((e) => e.createdAt === entry.createdAtMarker);
        if (match) {
          await deleteExpense(match.id);
        }
      } else if (entry.type === 'income') {
        const match = income.find((i) => i.createdAt === entry.createdAtMarker);
        if (match) {
          await deleteIncome(match.id);
        }
      }
      setSessionEntries((prev) => prev.filter((item) => item.id !== entry.id));
    },
    [expenses, income, deleteExpense, deleteIncome]
  );

  const handleCreateCustomCategory = async () => {
    if (!newCatName.trim()) return;
    hapticFeedback('success');
    try {
      const newCat = await addCategory(
        {
          name: newCatName.trim(),
          color: newCatColor,
          icon: newCatIcon,
          type: newCatType,
          subcategories: [],
        },
        { silent: true }
      );
      toast.success('تم إنشاء التصنيف بنجاح');
      if (newCat?.id) {
        handleManualSelectCategory(newCat.id);
      }
      setNewCatName('');
      setNewCatColor('#10b981');
      setNewCatIcon('Circle');
      setNewCatType('need');
      setIsAddingCustomCategory(false);
    } catch (err) {
      console.error(err);
      toast.error('حدث خطأ أثناء إنشاء التصنيف');
    }
  };

  // Global keyboard shortcuts when modal is open on main view
  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (activeView !== 'main') {
          setActiveView('main');
        } else {
          onClose();
        }
        return;
      }

      if (activeView !== 'main') return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      if (/^[0-9]$/.test(e.key) || ['+', '-', '*', '/', '.'].includes(e.key)) {
        e.preventDefault();
        handleKeyPress(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleDelete();
      } else if (e.key === 'Delete' || e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        handleClear();
      } else if (e.key === '=') {
        e.preventDefault();
        handlePrimaryAction();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (hasMathOperator(expression)) {
          handlePrimaryAction();
        } else if (rapidMode && !isRealEdit) {
          handleSaveAndContinue();
        } else {
          handlePrimaryAction();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isOpen,
    activeView,
    expression,
    rapidMode,
    isRealEdit,
    onClose,
    handleKeyPress,
    handleDelete,
    handleClear,
    handlePrimaryAction,
    handleSaveAndContinue,
  ]);

  if ((!isOpen && !isClosing) || typeof document === 'undefined') return null;

  return createPortal(
    <div
      key="add-expense-modal-root"
      dir="rtl"
      className={cn(
        'fixed inset-0 z-[150] flex items-end md:items-center justify-center p-0 md:p-6 overflow-hidden font-tajawal',
        isClosing && 'pointer-events-none'
      )}
    >
      {/* Backdrop */}
      <div
        onClick={() => {
          if (isClosing) return;
          hapticFeedback('light');
          onClose();
        }}
        className={cn(
          'absolute inset-0 bg-slate-950/60 dark:bg-slate-950/75 cursor-pointer',
          isClosing ? 'animate-modal-backdrop-exit' : 'animate-modal-backdrop-enter'
        )}
      />

      {/* Modal Sheet */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn(
          'relative z-10 w-full h-full md:h-[min(86vh,700px)] md:max-w-4xl lg:max-w-[920px] bg-white dark:bg-surface-dark-0 flex flex-col overflow-hidden md:rounded-3xl shadow-2xl border-0 md:border border-slate-200/80 dark:border-slate-800 min-h-0',
          isClosing ? 'animate-modal-exit' : 'animate-modal-enter'
        )}
      >
            <AddExpenseTypeSelector
              type={type}
              setType={(next) => {
                setType(next);
                setActiveView('main');
              }}
              isEditing={isRealEdit}
              sessionCount={sessionEntries.length}
              rapidMode={rapidMode}
              onToggleRapidMode={handleToggleRapidMode}
              onClose={onClose}
            />

            <CalculatorView
              type={type}
              isEditing={isRealEdit}
              loading={loading}
              rapidMode={rapidMode}
              expression={expression}
              currency={currency}
              selectedCategory={selectedCategory}
              selectedAccount={selectedAccount}
              selectedToAccount={selectedToAccount}
              subcategoryId={subcategoryId}
              setSubcategoryId={setSubcategoryId}
              onSelectCategory={(id) => handleManualSelectCategory(id)}
              setAccountId={setAccountId}
              onSwapAccounts={handleSwapAccounts}
              setPaymentMethod={setPaymentMethod}
              setActiveView={setActiveView}
              date={date}
              setDate={setDate}
              source={source}
              setSource={setSource}
              note={note}
              onNoteChange={handleNoteChange}
              isAutoMatched={isAutoMatched}
              goals={goals}
              goalId={goalId}
              setGoalId={setGoalId}
              currentCategoryBudgetInsight={currentCategoryBudgetInsight}
              paymentMethod={paymentMethod}
              onKeyPress={handleKeyPress}
              onDelete={handleDelete}
              onClear={handleClear}
              onIncrementAmount={handleIncrementAmount}
              onPrimaryAction={handlePrimaryAction}
              onSaveAndContinue={handleSaveAndContinue}
              categories={categories}
              accounts={accounts}
              favoriteCategories={favoriteCategories}
              pinnedTemplates={validPinnedTemplates}
              frequentPresets={frequentPresets}
              isCurrentPinned={Boolean(matchingPinnedTemplate)}
              onTogglePinCurrent={handleTogglePinCurrent}
              onApplyTemplate={handleApplyTemplate}
              onQuickLogTemplate={handleQuickLogTemplate}
              onRemovePinnedTemplate={handleRemovePinnedTemplate}
              noteSuggestions={noteSuggestions}
              sessionEntries={sessionEntries}
              onUndoSessionEntry={handleUndoSessionEntry}
              autoRoundUpSetting={autoRoundUpSetting}
            />

            {/* Sub-views */}
            <AnimatePresence>
              {activeView === 'category' && (
                <CategorySelectionModal
                  key="cat-subview"
                  type={type}
                  source={source}
                  setSource={setSource}
                  categoryId={categoryId}
                  onSelectCategory={handleManualSelectCategory}
                  setActiveView={setActiveView}
                  categorySearchQuery={categorySearchQuery}
                  setCategorySearchQuery={setCategorySearchQuery}
                  categories={categories}
                  favoriteCategories={favoriteCategories}
                  isAddingCustomCategory={isAddingCustomCategory}
                  setIsAddingCustomCategory={setIsAddingCustomCategory}
                  newCatName={newCatName}
                  setNewCatName={setNewCatName}
                  newCatColor={newCatColor}
                  setNewCatColor={setNewCatColor}
                  newCatIcon={newCatIcon}
                  setNewCatIcon={setNewCatIcon}
                  newCatType={newCatType}
                  setNewCatType={setNewCatType}
                  handleCreateCustomCategory={handleCreateCustomCategory}
                />
              )}

              {(activeView === 'account' || activeView === 'toAccount') && (
                <AccountSelectionModal
                  key="acc-subview"
                  activeView={activeView}
                  accounts={accounts}
                  accountId={accountId}
                  setAccountId={setAccountId}
                  toAccountId={toAccountId}
                  setToAccountId={setToAccountId}
                  currency={currency}
                  setActiveView={setActiveView}
                />
              )}

              {activeView === 'details' && (
                <DetailsModal
                  key="details-subview"
                  type={type}
                  date={date}
                  setDate={setDate}
                  goals={goals}
                  goalId={goalId}
                  setGoalId={setGoalId}
                  note={note}
                  setNote={handleNoteChange}
                  paymentMethod={paymentMethod}
                  setPaymentMethod={setPaymentMethod}
                  setActiveView={setActiveView}
                />
              )}
            </AnimatePresence>
        </div>
    </div>,
    document.body
  );
};

export default AddExpenseModal;
