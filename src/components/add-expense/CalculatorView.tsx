import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Sparkles,
  AlertTriangle,
  AlignLeft,
  Calendar,
  Pin,
  PinOff,
  ChevronDown,
  Search,
  ArrowLeftRight,
  Keyboard,
  X,
  Check,
  Plus,
  Loader2,
  Target,
  SlidersHorizontal,
  Coins,
} from 'lucide-react';
import { format, subDays } from 'date-fns';
import { ar } from 'date-fns/locale';
import { formatCurrency, cn, hapticFeedback, safeParseISO } from '../../utils';
import {
  calculateRoundUpAmount,
  resolveRoundUpTargetGoal,
  shouldTriggerAutoRoundUp,
} from '../../utils/roundUp';
import { DynamicIcon } from '../DynamicIcon';
import CalculatorKeypad from '../CalculatorKeypad';
import { PaymentMethod, Category, Account, Goal, AutoRoundUpSetting } from '../../types';
import { normalizeArabic } from '../../constants/categoryCatalog';
import {
  AddExpenseSubView,
  CategoryBudgetInsight,
  COMMON_INCOME_SOURCES,
  QUICK_AMOUNT_CHIPS,
  QuickExpenseTemplate,
  SessionEntry,
  TransactionType,
  evaluateExpression,
  formatExpressionDisplay,
  getAccountVisual,
  getCurrencySymbol,
  hasMathOperator,
  toLocalISODate,
} from './utils';
import { QuickTemplatesStrip } from './QuickTemplatesStrip';
import { SessionBatchStrip } from './SessionBatchStrip';

interface CalculatorViewProps {
  type: TransactionType;
  isEditing: boolean;
  loading: boolean;
  rapidMode: boolean;
  expression: string;
  currency: string;
  selectedCategory: Category | undefined;
  selectedAccount: Account | undefined;
  selectedToAccount: Account | undefined;
  subcategoryId: string;
  setSubcategoryId: (sub: string) => void;
  onSelectCategory: (catId: string) => void;
  setAccountId: (accId: string) => void;
  onSwapAccounts: () => void;
  setPaymentMethod: (pm: PaymentMethod) => void;
  setActiveView: (view: AddExpenseSubView) => void;
  date: string;
  setDate: (d: string) => void;
  source: string;
  setSource: (src: string) => void;
  note: string;
  onNoteChange: (note: string) => void;
  isAutoMatched: boolean;
  goals: Goal[];
  goalId: string;
  setGoalId: (id: string) => void;
  currentCategoryBudgetInsight: CategoryBudgetInsight | null;
  paymentMethod: PaymentMethod;
  onKeyPress: (key: string) => void;
  onDelete: () => void;
  onClear: () => void;
  onIncrementAmount: (delta: number) => void;
  onPrimaryAction: () => void;
  onSaveAndContinue: () => void;
  categories: Category[];
  accounts: Account[];
  favoriteCategories: Category[];
  pinnedTemplates: QuickExpenseTemplate[];
  frequentPresets: QuickExpenseTemplate[];
  isCurrentPinned: boolean;
  onTogglePinCurrent: () => void;
  onApplyTemplate: (template: QuickExpenseTemplate) => void;
  onQuickLogTemplate: (template: QuickExpenseTemplate) => void;
  onRemovePinnedTemplate: (id: string) => void;
  noteSuggestions: string[];
  sessionEntries: SessionEntry[];
  onUndoSessionEntry: (entry: SessionEntry) => void;
  autoRoundUpSetting?: AutoRoundUpSetting;
}

const PAYMENT_METHODS: Array<{ id: PaymentMethod; label: string; icon: string }> = [
  { id: 'cash', label: 'نقداً', icon: 'Banknote' },
  { id: 'card', label: 'بطاقة', icon: 'CreditCard' },
  { id: 'transfer', label: 'تحويل', icon: 'ArrowRightLeft' },
];

export const CalculatorView: React.FC<CalculatorViewProps> = ({
  type,
  isEditing,
  loading,
  rapidMode,
  expression,
  currency,
  selectedCategory,
  selectedAccount,
  selectedToAccount,
  subcategoryId,
  setSubcategoryId,
  onSelectCategory,
  setAccountId,
  onSwapAccounts,
  setPaymentMethod,
  setActiveView,
  date,
  setDate,
  source,
  setSource,
  note,
  onNoteChange,
  isAutoMatched,
  goals,
  goalId,
  setGoalId,
  currentCategoryBudgetInsight,
  paymentMethod,
  onKeyPress,
  onDelete,
  onClear,
  onIncrementAmount,
  onPrimaryAction,
  onSaveAndContinue,
  categories,
  accounts,
  favoriteCategories,
  pinnedTemplates,
  frequentPresets,
  isCurrentPinned,
  onTogglePinCurrent,
  onApplyTemplate,
  onQuickLogTemplate,
  onRemovePinnedTemplate,
  noteSuggestions,
  sessionEntries,
  onUndoSessionEntry,
  autoRoundUpSetting,
}) => {
  const [mobileKeypadHidden, setMobileKeypadHidden] = useState(true);
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
  const [categoryDropdownQuery, setCategoryDropdownQuery] = useState('');
  const categoryDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCategoryDropdownOpen(false);
    setCategoryDropdownQuery('');
  }, [type]);

  useEffect(() => {
    if (!categoryDropdownOpen) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (target && categoryDropdownRef.current && !categoryDropdownRef.current.contains(target)) {
        setCategoryDropdownOpen(false);
        setCategoryDropdownQuery('');
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setCategoryDropdownOpen(false);
        setCategoryDropdownQuery('');
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [categoryDropdownOpen]);

  const todayISO = toLocalISODate(new Date());
  const yesterdayISO = toLocalISODate(subDays(new Date(), 1));
  const isCustomDate = date !== todayISO && date !== yesterdayISO;

  const hasOp = hasMathOperator(expression);
  const evaluated = useMemo(() => evaluateExpression(expression), [expression]);
  const currencySymbol = getCurrencySymbol(currency);

  const canPinCurrent =
    type === 'expense' && !isEditing && Boolean(selectedCategory) && evaluated !== null && evaluated > 0;

  const autoRoundUpPreview = useMemo(() => {
    if (type !== 'expense' || isEditing || evaluated === null || evaluated <= 0) return null;
    const eligible = shouldTriggerAutoRoundUp({
      setting: autoRoundUpSetting,
      amount: evaluated,
      categoryType: selectedCategory?.type,
      paymentMethod,
    });
    if (!eligible) return null;
    const change = calculateRoundUpAmount(evaluated, autoRoundUpSetting?.multiplier || 1);
    if (change <= 0) return null;
    const targetGoal = resolveRoundUpTargetGoal(goals, autoRoundUpSetting?.targetGoalId);
    return {
      change,
      goalName: targetGoal?.name || 'حصالة الفكة',
    };
  }, [type, isEditing, evaluated, autoRoundUpSetting, selectedCategory?.type, paymentMethod, goals]);

  const favoriteCategoryIds = useMemo(
    () => new Set(favoriteCategories.map((c) => c.id)),
    [favoriteCategories]
  );

  // Ordered categories for dropdown: favorites first, then all remaining (deduplicated)
  const orderedCategories = useMemo(() => {
    const merged: Category[] = [];
    const seen = new Set<string>();
    for (const cat of [...favoriteCategories, ...categories]) {
      if (!seen.has(cat.id)) {
        seen.add(cat.id);
        merged.push(cat);
      }
    }
    return merged;
  }, [favoriteCategories, categories]);

  const quickCategoryChips = useMemo(
    () => orderedCategories.slice(0, 5),
    [orderedCategories]
  );

  const normalizedCategoryQuery = useMemo(
    () => normalizeArabic(categoryDropdownQuery.trim()),
    [categoryDropdownQuery]
  );

  const filteredCategories = useMemo(() => {
    if (!normalizedCategoryQuery) return orderedCategories;
    return orderedCategories.filter((cat) => {
      if (normalizeArabic(cat.name).includes(normalizedCategoryQuery)) return true;
      return (cat.subcategories || []).some((sub) =>
        normalizeArabic(sub).includes(normalizedCategoryQuery)
      );
    });
  }, [orderedCategories, normalizedCategoryQuery]);
  const visibleAccounts = accounts.slice(0, 3);
  const hasMoreAccounts = accounts.length > 3;

  const accentText =
    type === 'expense'
      ? 'text-rose-600 dark:text-rose-400'
      : type === 'income'
      ? 'text-emerald-600 dark:text-emerald-400'
      : 'text-indigo-600 dark:text-indigo-400';

  const accentRing =
    type === 'expense'
      ? 'border-rose-200/90 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20'
      : type === 'income'
      ? 'border-emerald-200/90 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20'
      : 'border-indigo-200/90 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20';

  const fromVisual = getAccountVisual(selectedAccount);
  const toVisual = getAccountVisual(selectedToAccount);
  const transferInsufficient =
    type === 'transfer' &&
    selectedAccount &&
    evaluated !== null &&
    evaluated > selectedAccount.balance;

  const renderAmountSection = (isCompactMobile: boolean) => (
    <div className={cn(isCompactMobile ? 'space-y-1.5' : 'space-y-2.5')}>
      {isCompactMobile ? (
        <div
          role="button"
          tabIndex={0}
          onClick={() => {
            hapticFeedback('light');
            setCategoryDropdownOpen(false);
            setCategoryDropdownQuery('');
            setMobileKeypadHidden((prev) => !prev);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setCategoryDropdownOpen(false);
              setCategoryDropdownQuery('');
              setMobileKeypadHidden((prev) => !prev);
            }
          }}
          className={cn(
            'relative rounded-2xl border px-3 py-2 flex items-center justify-between gap-2 transition-all cursor-pointer',
            accentRing,
            !mobileKeypadHidden && 'ring-2 ring-slate-900/10 dark:ring-white/15'
          )}
        >
          <div className="flex flex-col items-start min-w-0 shrink-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                {type === 'expense' ? 'المبلغ المصروف' : type === 'income' ? 'مبلغ الدخل' : 'مبلغ التحويل'}
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-white/80 dark:bg-slate-900/75 text-slate-500 dark:text-slate-400 border border-slate-200/70 dark:border-slate-800">
                {mobileKeypadHidden ? <Keyboard size={10} /> : null}
                <span>{currencySymbol}</span>
              </span>
            </div>
            {hasOp && evaluated !== null && (
              <span
                dir="ltr"
                className="mt-0.5 text-[11px] font-mono tabular-nums font-black text-slate-700 dark:text-slate-200"
              >
                = {formatCurrency(evaluated, currency)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 min-w-0">
            {expression !== '0' && (
              <button
                type="button"
                aria-label="مسح المبلغ"
                onClick={(e) => {
                  e.stopPropagation();
                  hapticFeedback('light');
                  onClear();
                }}
                className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-white/80 dark:hover:bg-slate-900/70 transition-colors cursor-pointer shrink-0"
              >
                <X size={14} />
              </button>
            )}
            <div
              dir="ltr"
              className="flex items-baseline justify-end gap-1 overflow-hidden font-mono tabular-nums font-black tracking-tight"
            >
              <span className={cn('opacity-75 shrink-0 text-lg', accentText)}>
                {type === 'expense' ? '−' : type === 'income' ? '+' : ''}
              </span>
              <span
                className={cn(
                  'truncate transition-all duration-150 leading-none',
                  expression === '0' ? 'text-slate-300 dark:text-slate-600' : 'text-slate-900 dark:text-white',
                  expression.length > 10 ? 'text-xl' : 'text-2xl'
                )}
              >
                {formatExpressionDisplay(expression)}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div
          className={cn(
            'relative rounded-2xl border transition-colors px-4 py-4 md:py-5',
            accentRing
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 shrink-0">
              {expression !== '0' && (
                <button
                  type="button"
                  aria-label="مسح المبلغ"
                  onClick={(e) => {
                    e.stopPropagation();
                    hapticFeedback('light');
                    onClear();
                  }}
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-white/80 dark:hover:bg-slate-900/70 transition-colors cursor-pointer"
                >
                  <X size={15} />
                </button>
              )}
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                {type === 'expense' ? 'المبلغ المصروف' : type === 'income' ? 'مبلغ الدخل' : 'مبلغ التحويل'}
              </span>
            </div>

            {hasOp && evaluated !== null ? (
              <span
                dir="ltr"
                className="text-xs font-mono tabular-nums font-black px-2 py-0.5 rounded-lg bg-white/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-slate-700/70"
              >
                = {formatCurrency(evaluated, currency)}
              </span>
            ) : (
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-white/75 dark:bg-slate-900/70 text-slate-500 dark:text-slate-400 border border-slate-200/60 dark:border-slate-800">
                {currencySymbol}
              </span>
            )}
          </div>

          <div
            dir="ltr"
            className="flex items-baseline justify-end gap-1.5 overflow-hidden font-mono tabular-nums font-black tracking-tight mt-2"
          >
            <span className={cn('opacity-75 shrink-0 text-2xl', accentText)}>
              {type === 'expense' ? '−' : type === 'income' ? '+' : ''}
            </span>
            <span
              className={cn(
                'truncate transition-all duration-150',
                expression === '0' ? 'text-slate-300 dark:text-slate-600' : 'text-slate-900 dark:text-white',
                expression.length > 10 ? 'text-3xl' : 'text-4xl lg:text-[42px]'
              )}
            >
              {formatExpressionDisplay(expression)}
            </span>
          </div>
        </div>
      )}

      {/* Quick Tunisian denomination increment chips */}
      <div dir="ltr" className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {QUICK_AMOUNT_CHIPS.map((val) => (
          <button
            key={val}
            type="button"
            onClick={() => {
              hapticFeedback('light');
              onIncrementAmount(val);
            }}
            className={cn(
              'flex-1 min-w-[48px] px-2 rounded-xl text-xs font-mono tabular-nums font-bold border transition-all cursor-pointer active:scale-95',
              isCompactMobile ? 'py-1' : 'py-1.5',
              'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-200',
              'hover:border-emerald-400/70 hover:text-emerald-700 dark:hover:text-emerald-300'
            )}
          >
            +{val}
          </button>
        ))}
      </div>

      {/* Live Auto Round-Up Preview */}
      {autoRoundUpPreview && (
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200/70 dark:border-amber-800/60 text-[11px]">
          <div className="flex items-center gap-1.5 min-w-0 text-amber-800 dark:text-amber-300 font-bold">
            <Coins size={13} className="shrink-0 text-amber-600 dark:text-amber-400" />
            <span className="truncate">ستُضاف تلقائياً إلى {autoRoundUpPreview.goalName}</span>
          </div>
          <span dir="ltr" className="font-mono font-black tabular-nums text-amber-700 dark:text-amber-300 shrink-0">
            +{formatCurrency(autoRoundUpPreview.change, currency)}
          </span>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col md:grid md:grid-cols-12 font-tajawal bg-white dark:bg-surface-dark-0">
      {/* Mobile sticky amount & quick-add chips right under tabs */}
      <div className="md:hidden px-3.5 py-2 border-b border-slate-100 dark:border-slate-800/80 bg-white dark:bg-surface-dark-0 shrink-0">
        {renderAmountSection(true)}
      </div>

      {/* PRIMARY FORM PANE (Right in RTL on desktop, scrollable middle on mobile) */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-3.5 py-3 md:p-5 md:col-span-7 space-y-3.5 md:space-y-4">
        {/* Session batch tray when logging multiple entries */}
        <AnimatePresence initial={false}>
          {sessionEntries.length > 0 && (
            <SessionBatchStrip
              entries={sessionEntries}
              currency={currency}
              onUndo={onUndoSessionEntry}
            />
          )}
        </AnimatePresence>

        {/* TYPE-SPECIFIC SELECTOR */}
        {type === 'expense' && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-black text-slate-800 dark:text-slate-100">الفئة</span>
                {isAutoMatched && selectedCategory && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60">
                    <Sparkles size={10} />
                    <span>تحديد ذكي</span>
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  hapticFeedback('light');
                  setActiveView('category');
                }}
                className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                عرض الكل ({categories.length})
              </button>
            </div>

            {/* Quick recent/favorite category chips above dropdown for 1-tap selection */}
            {quickCategoryChips.length > 0 && (
              <div
                aria-label="فئات سريعة"
                className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
              >
                {quickCategoryChips.map((cat) => {
                  const isSelected = selectedCategory?.id === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        hapticFeedback('light');
                        onSelectCategory(cat.id);
                        setCategoryDropdownOpen(false);
                        setCategoryDropdownQuery('');
                      }}
                      className={cn(
                        'inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-xl border text-[11px] font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer active:scale-95',
                        isSelected
                          ? 'bg-slate-900 dark:bg-white border-slate-900 dark:border-white text-white dark:text-slate-900 shadow-xs'
                          : 'bg-slate-50 dark:bg-slate-900/80 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-emerald-400/70'
                      )}
                    >
                      <span
                        className="w-5 h-5 rounded-md flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: cat.color || '#10b981' }}
                      >
                        <DynamicIcon name={cat.icon || 'Circle'} size={12} />
                      </span>
                      <span className="max-w-[90px] truncate">{cat.name}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div ref={categoryDropdownRef} className="relative">
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={categoryDropdownOpen}
                onClick={() => {
                  hapticFeedback('light');
                  const next = !categoryDropdownOpen;
                  setCategoryDropdownOpen(next);
                  if (next) {
                    setMobileKeypadHidden(true);
                    requestAnimationFrame(() => {
                      categoryDropdownRef.current?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'nearest',
                      });
                    });
                  } else {
                    setCategoryDropdownQuery('');
                  }
                }}
                className={cn(
                  'w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-2xl border transition-all cursor-pointer text-right',
                  categoryDropdownOpen
                    ? 'bg-white dark:bg-slate-900 border-emerald-500 ring-2 ring-emerald-500/15 shadow-xs'
                    : 'bg-slate-50/90 dark:bg-slate-900/80 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  {selectedCategory ? (
                    <>
                      <span
                        className="w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0 shadow-xs"
                        style={{ backgroundColor: selectedCategory.color || '#10b981' }}
                      >
                        <DynamicIcon name={selectedCategory.icon || 'Circle'} size={16} />
                      </span>
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {selectedCategory.name}
                        </span>
                        {subcategoryId && (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 truncate max-w-[120px] shrink-0">
                            {subcategoryId}
                          </span>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="w-8 h-8 rounded-xl flex items-center justify-center bg-slate-200/70 dark:bg-slate-800 text-slate-400 shrink-0">
                        <Search size={15} />
                      </span>
                      <span className="text-sm font-bold text-slate-400 dark:text-slate-500 truncate">
                        اختر الفئة...
                      </span>
                    </>
                  )}
                </div>
                <ChevronDown
                  size={18}
                  className={cn(
                    'text-slate-400 dark:text-slate-500 shrink-0 transition-transform duration-200',
                    categoryDropdownOpen && 'rotate-180 text-emerald-600 dark:text-emerald-400'
                  )}
                />
              </button>

              <AnimatePresence>
                {categoryDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.99 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.99 }}
                    transition={{ duration: 0.16, ease: 'easeOut' }}
                    className="relative md:absolute md:top-full md:left-0 md:right-0 mt-1.5 z-40 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/90 shadow-lg md:shadow-xl shadow-slate-900/10 dark:shadow-black/40 overflow-hidden"
                  >
                    {categories.length > 5 && (
                      <div className="p-2 border-b border-slate-100 dark:border-slate-800">
                        <div className="relative flex items-center">
                          <Search
                            size={15}
                            className="absolute right-3 text-slate-400 pointer-events-none"
                          />
                          <input
                            type="text"
                            value={categoryDropdownQuery}
                            onChange={(e) => setCategoryDropdownQuery(e.target.value)}
                            onFocus={() => setMobileKeypadHidden(true)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                e.stopPropagation();
                                const first = filteredCategories[0];
                                if (first) {
                                  hapticFeedback('light');
                                  const matchedSub = normalizedCategoryQuery
                                    ? (first.subcategories || []).find((s) =>
                                        normalizeArabic(s).includes(normalizedCategoryQuery)
                                      )
                                    : undefined;
                                  onSelectCategory(first.id);
                                  if (matchedSub) setSubcategoryId(matchedSub);
                                  setCategoryDropdownOpen(false);
                                  setCategoryDropdownQuery('');
                                }
                              }
                            }}
                            placeholder="ابحث عن فئة أو تصنيف فرعي..."
                            className="w-full pr-9 pl-8 py-2 rounded-xl text-xs font-bold bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                          />
                          {categoryDropdownQuery && (
                            <button
                              type="button"
                              aria-label="مسح البحث"
                              onClick={() => setCategoryDropdownQuery('')}
                              className="absolute left-2 p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                            >
                              <X size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    <div
                      role="listbox"
                      aria-label="قائمة الفئات"
                      className="max-h-[42dvh] md:max-h-64 overflow-y-auto custom-scrollbar p-1.5 space-y-0.5"
                    >
                      {filteredCategories.length === 0 ? (
                        <div className="py-6 px-3 text-center text-xs font-bold text-slate-400 dark:text-slate-500">
                          لا توجد فئة مطابقة لبحثك
                        </div>
                      ) : (
                        filteredCategories.map((cat) => {
                          const isSelected = selectedCategory?.id === cat.id;
                          const isFavorite = favoriteCategoryIds.has(cat.id);
                          const subCount = cat.subcategories?.length || 0;
                          const matchedSub =
                            normalizedCategoryQuery &&
                            !normalizeArabic(cat.name).includes(normalizedCategoryQuery)
                              ? (cat.subcategories || []).find((s) =>
                                  normalizeArabic(s).includes(normalizedCategoryQuery)
                                )
                              : undefined;

                          return (
                            <button
                              key={cat.id}
                              type="button"
                              role="option"
                              aria-selected={isSelected}
                              onClick={() => {
                                hapticFeedback('light');
                                onSelectCategory(cat.id);
                                if (matchedSub) {
                                  setSubcategoryId(matchedSub);
                                }
                                setCategoryDropdownOpen(false);
                                setCategoryDropdownQuery('');
                              }}
                              className={cn(
                                'w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl transition-colors cursor-pointer text-right',
                                isSelected
                                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-100'
                                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200'
                              )}
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <span
                                  className="w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0"
                                  style={{ backgroundColor: cat.color || '#10b981' }}
                                >
                                  <DynamicIcon name={cat.icon || 'Circle'} size={15} />
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-xs font-bold truncate">{cat.name}</span>
                                    {isFavorite && !normalizedCategoryQuery && (
                                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 shrink-0">
                                        شائعة
                                      </span>
                                    )}
                                  </div>
                                  {matchedSub ? (
                                    <span className="block text-[10px] font-bold text-emerald-600 dark:text-emerald-400 truncate">
                                      فرعي: {matchedSub}
                                    </span>
                                  ) : subCount > 0 ? (
                                    <span className="block text-[10px] font-medium text-slate-400 dark:text-slate-500">
                                      {subCount} {subCount === 1 ? 'تصنيف فرعي' : 'تصنيفات فرعية'}
                                    </span>
                                  ) : null}
                                </div>
                              </div>
                              {isSelected && (
                                <Check
                                  size={16}
                                  className="text-emerald-600 dark:text-emerald-400 shrink-0"
                                />
                              )}
                            </button>
                          );
                        })
                      )}
                    </div>

                    <div className="p-1.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/90">
                      <button
                        type="button"
                        onClick={() => {
                          hapticFeedback('light');
                          setCategoryDropdownOpen(false);
                          setCategoryDropdownQuery('');
                          setActiveView('category');
                        }}
                        className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors cursor-pointer"
                      >
                        <Plus size={14} />
                        <span>إنشاء فئة جديدة أو إدارة الكل</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Inline Subcategories */}
            <AnimatePresence initial={false}>
              {selectedCategory?.subcategories && selectedCategory.subcategories.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
                    {selectedCategory.subcategories.map((sub) => {
                      const isSubSelected = subcategoryId === sub;
                      return (
                        <button
                          key={sub}
                          type="button"
                          onClick={() => {
                            hapticFeedback('light');
                            setSubcategoryId(isSubSelected ? '' : sub);
                          }}
                          className={cn(
                            'px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap border transition-all shrink-0 cursor-pointer',
                            isSubSelected
                              ? 'bg-rose-600 border-rose-600 text-white shadow-xs'
                              : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-rose-300 dark:hover:border-rose-700'
                          )}
                        >
                          {sub}
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        )}

        {/* Pinned templates & smart frequent presets (kept below category so picker stays front & center) */}
        {type === 'expense' && !isEditing && (
          <QuickTemplatesStrip
            pinnedTemplates={pinnedTemplates}
            frequentPresets={frequentPresets}
            categories={categories}
            currency={currency}
            loading={loading}
            onApply={onApplyTemplate}
            onQuickLog={onQuickLogTemplate}
            onRemovePinned={onRemovePinnedTemplate}
          />
        )}

        {type === 'income' && (
          <section className="space-y-3">
            <span className="text-xs font-black text-slate-800 dark:text-slate-100 block px-0.5">
              مصدر الدخل
            </span>
            <div className="grid grid-cols-3 gap-2">
              {COMMON_INCOME_SOURCES.map((src) => {
                const isSelected = source === src.name;
                return (
                  <button
                    key={src.id}
                    type="button"
                    onClick={() => {
                      hapticFeedback('light');
                      setSource(src.name);
                    }}
                    className={cn(
                      'flex items-center justify-center gap-2 py-2.5 px-2 rounded-xl border text-xs font-bold transition-all cursor-pointer',
                      isSelected
                        ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                        : 'bg-slate-50 dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-emerald-400/60'
                    )}
                  >
                    <DynamicIcon name={src.icon} size={14} />
                    <span className="truncate">{src.name}</span>
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              value={source}
              onFocus={() => setMobileKeypadHidden(true)}
              onChange={(e) => setSource(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (!hasOp && rapidMode && !isEditing) {
                    onSaveAndContinue();
                  } else {
                    onPrimaryAction();
                  }
                }
              }}
              placeholder="أو اكتب مصدر دخل مخصص..."
              className="input-field py-2.5 text-xs sm:text-sm"
            />
            {goals.length > 0 && (
              <div className="flex items-center gap-2">
                <Target size={15} className="text-emerald-500 shrink-0" />
                <select
                  value={goalId}
                  onChange={(e) => setGoalId(e.target.value)}
                  className="input-field py-2 text-xs cursor-pointer"
                >
                  <option value="">بدون ربط بهدف ادخار</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </section>
        )}

        {type === 'transfer' && (
          <section className="space-y-2.5">
            <span className="text-xs font-black text-slate-800 dark:text-slate-100 block px-0.5">
              مسار التحويل
            </span>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  hapticFeedback('light');
                  setActiveView('account');
                }}
                className="flex flex-col items-start gap-1.5 p-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 hover:border-indigo-400 transition-colors text-right cursor-pointer min-w-0"
              >
                <span className="text-[10px] font-bold text-slate-400">من حساب</span>
                <div className="flex items-center gap-2 w-full min-w-0">
                  <span
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: fromVisual.color }}
                  >
                    <DynamicIcon name={fromVisual.icon} size={14} />
                  </span>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                    {selectedAccount?.name || 'اختر'}
                  </span>
                </div>
                {selectedAccount && (
                  <span dir="ltr" className="text-[11px] font-mono tabular-nums font-bold text-slate-500 dark:text-slate-400">
                    {formatCurrency(selectedAccount.balance, currency)}
                  </span>
                )}
              </button>

              <button
                type="button"
                aria-label="تبديل الحسابين"
                onClick={() => {
                  hapticFeedback('light');
                  onSwapAccounts();
                }}
                className="w-9 h-9 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200/70 dark:border-indigo-800/60 flex items-center justify-center hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeftRight size={15} />
              </button>

              <button
                type="button"
                onClick={() => {
                  hapticFeedback('light');
                  setActiveView('toAccount');
                }}
                className="flex flex-col items-start gap-1.5 p-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 hover:border-indigo-400 transition-colors text-right cursor-pointer min-w-0"
              >
                <span className="text-[10px] font-bold text-slate-400">إلى حساب</span>
                <div className="flex items-center gap-2 w-full min-w-0">
                  <span
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: toVisual.color }}
                  >
                    <DynamicIcon name={toVisual.icon} size={14} />
                  </span>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                    {selectedToAccount?.name || 'اختر'}
                  </span>
                </div>
                {selectedToAccount && (
                  <span dir="ltr" className="text-[11px] font-mono tabular-nums font-bold text-slate-500 dark:text-slate-400">
                    {formatCurrency(selectedToAccount.balance, currency)}
                  </span>
                )}
              </button>
            </div>
            {transferInsufficient && (
              <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1.5 px-1">
                <AlertTriangle size={13} />
                <span>المبلغ أكبر من الرصيد المتاح في الحساب المرسل</span>
              </p>
            )}
          </section>
        )}

        {/* Real-time Category Budget Insight */}
        {type === 'expense' && currentCategoryBudgetInsight && (() => {
          const insight = currentCategoryBudgetInsight;
          const pct = Math.round(insight.percentageAfter);
          const barWidth = Math.min(100, Math.max(0, pct));
          const isExceeded = insight.status === 'exceeded';
          const isWarning = insight.status === 'warning';

          return (
            <div
              className={cn(
                'px-3.5 py-2.5 rounded-xl border space-y-1.5 text-[11px] font-bold',
                isExceeded
                  ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/35 dark:border-rose-800/60 dark:text-rose-300'
                  : isWarning
                  ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/35 dark:border-amber-800/60 dark:text-amber-300'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200/70 dark:bg-emerald-950/25 dark:border-emerald-800/50 dark:text-emerald-300'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 truncate">
                  {isExceeded || isWarning ? (
                    <AlertTriangle size={13} className="shrink-0" />
                  ) : (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                  )}
                  <span className="truncate">
                    {isExceeded
                      ? `تجاوز سقف ${selectedCategory?.name} (${pct}%)`
                      : isWarning
                      ? `اقتربت من سقف ${selectedCategory?.name} (${pct}%)`
                      : `المتبقي من ميزانية ${selectedCategory?.name} (${pct}%)`}
                  </span>
                </span>
                <span dir="ltr" className="font-mono tabular-nums font-black shrink-0">
                  {insight.remainingAfter < 0
                    ? `-${formatCurrency(Math.abs(insight.remainingAfter), currency)}`
                    : formatCurrency(insight.remainingAfter, currency)}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                <div
                  className={cn(
                    'h-full rounded-full transition-all duration-200',
                    isExceeded ? 'bg-rose-500' : isWarning ? 'bg-amber-500' : 'bg-emerald-500'
                  )}
                  style={{ width: `${barWidth}%` }}
                />
              </div>
            </div>
          );
        })()}

        {/* Inline Note + Pin as quick template */}
        <section className="space-y-2">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <AlignLeft
                size={15}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                type="text"
                value={note}
                onFocus={() => setMobileKeypadHidden(true)}
                onChange={(e) => onNoteChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (!hasOp && rapidMode && !isEditing) {
                      onSaveAndContinue();
                    } else {
                      onPrimaryAction();
                    }
                  }
                }}
                placeholder={
                  type === 'expense'
                    ? 'ملاحظة (مثال: قهوة، خبز، بنزين...)'
                    : 'ملاحظة اختيارية...'
                }
                className="input-field pr-9 pl-8 py-2.5 text-xs sm:text-sm"
              />
              {note && (
                <button
                  type="button"
                  aria-label="مسح الملاحظة"
                  onClick={() => onNoteChange('')}
                  className="absolute left-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {type === 'expense' && !isEditing && (
              <button
                type="button"
                disabled={!canPinCurrent && !isCurrentPinned}
                onClick={() => {
                  hapticFeedback('light');
                  onTogglePinCurrent();
                }}
                title={isCurrentPinned ? 'إزالة من القوالب السريعة' : 'تثبيت كقالب سريع للتكرار'}
                aria-label={isCurrentPinned ? 'إزالة من القوالب السريعة' : 'تثبيت كقالب سريع'}
                className={cn(
                  'h-[42px] px-3 rounded-xl border inline-flex items-center gap-1.5 text-xs font-bold transition-all shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed',
                  isCurrentPinned
                    ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300'
                    : 'bg-slate-50 dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-amber-300 hover:text-amber-600'
                )}
              >
                {isCurrentPinned ? <PinOff size={15} /> : <Pin size={15} />}
                <span className="hidden sm:inline">{isCurrentPinned ? 'مثبّت' : 'تثبيت'}</span>
              </button>
            )}
          </div>

          {/* Smart recent note suggestions for the selected category */}
          {type === 'expense' && noteSuggestions.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {noteSuggestions.slice(0, 5).map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => {
                    hapticFeedback('light');
                    onNoteChange(suggestion);
                  }}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-100/90 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-emerald-950/50 dark:hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Account Selection (for expense & income) */}
        {type !== 'transfer' && (
          <section className="space-y-2">
            <span className="text-xs font-black text-slate-800 dark:text-slate-100 block px-0.5">
              الحساب
            </span>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {visibleAccounts.map((acc) => {
                const isSelected = selectedAccount?.id === acc.id;
                const visual = getAccountVisual(acc);
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      hapticFeedback('light');
                      setAccountId(acc.id);
                    }}
                    className={cn(
                      'flex items-center gap-2 py-2 px-3 rounded-xl border transition-all shrink-0 cursor-pointer text-right',
                      isSelected
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/35 border-emerald-400 dark:border-emerald-700'
                        : 'bg-slate-50 dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    )}
                  >
                    <span
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: visual.color }}
                    >
                      <DynamicIcon name={visual.icon} size={14} />
                    </span>
                    <span className="flex flex-col leading-tight max-w-[130px]">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                        {acc.name}
                      </span>
                      <span
                        dir="ltr"
                        className="text-[10px] font-mono tabular-nums font-bold text-slate-500 dark:text-slate-400 text-right"
                      >
                        {formatCurrency(acc.balance, currency)}
                      </span>
                    </span>
                  </button>
                );
              })}

              {hasMoreAccounts && (
                <button
                  type="button"
                  onClick={() => {
                    hapticFeedback('light');
                    setActiveView('account');
                  }}
                  className="py-2.5 px-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-500 dark:text-slate-400 hover:border-emerald-400 hover:text-emerald-600 transition-colors shrink-0 cursor-pointer"
                >
                  +{accounts.length - visibleAccounts.length}
                </button>
              )}
            </div>
          </section>
        )}

        {/* Quick Date & Payment Method compact row */}
        <section className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5 pb-1">
          {/* Date quick pills */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                hapticFeedback('light');
                setDate(todayISO);
              }}
              className={cn(
                'px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer',
                date === todayISO
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                  : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-800 hover:border-slate-300'
              )}
            >
              اليوم
            </button>
            <button
              type="button"
              onClick={() => {
                hapticFeedback('light');
                setDate(yesterdayISO);
              }}
              className={cn(
                'px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer',
                date === yesterdayISO
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                  : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-800 hover:border-slate-300'
              )}
            >
              أمس
            </button>
            <label
              className={cn(
                'relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer overflow-hidden',
                isCustomDate
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                  : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-800 hover:border-slate-300'
              )}
            >
              <Calendar size={13} />
              <span>{isCustomDate ? format(safeParseISO(date), 'd MMM', { locale: ar }) : 'تاريخ'}</span>
              <input
                type="date"
                aria-label="اختر تاريخاً مخصصاً"
                value={date}
                onChange={(e) => {
                  if (e.target.value) setDate(e.target.value);
                }}
                className="absolute inset-0 opacity-0 cursor-pointer"
              />
            </label>
          </div>

          {/* Payment method selector (expense only) */}
          {type === 'expense' ? (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100/90 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800">
              {PAYMENT_METHODS.map((pm) => {
                const isSelected = paymentMethod === pm.id;
                return (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => {
                      hapticFeedback('light');
                      setPaymentMethod(pm.id);
                    }}
                    className={cn(
                      'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer',
                      isSelected
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    )}
                  >
                    <DynamicIcon name={pm.icon} size={12} />
                    <span>{pm.label}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                hapticFeedback('light');
                setActiveView('details');
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 cursor-pointer"
            >
              <SlidersHorizontal size={13} />
              <span>تفاصيل</span>
            </button>
          )}
        </section>
      </div>

      {/* DESKTOP AMOUNT + KEYPAD PANE (Left in RTL) */}
      <aside className="hidden md:flex md:col-span-5 flex-col justify-between gap-4 p-5 bg-slate-50/80 dark:bg-slate-950/40 border-r border-slate-200/80 dark:border-slate-800/80 min-h-0 overflow-y-auto custom-scrollbar">
        {renderAmountSection(false)}

        <div className="space-y-3 mt-auto">
          {rapidMode && !isEditing && (
            <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/35 border border-emerald-200/70 dark:border-emerald-800/50 rounded-xl px-3 py-1.5 text-center">
              وضع الإدخال المتتالي مفعّل — سيبقى التاريخ والحساب والفئة جاهزة بعد الحفظ
            </p>
          )}
          <CalculatorKeypad
            onPress={onKeyPress}
            onDelete={onDelete}
            onClear={onClear}
            onCalculate={onPrimaryAction}
            onSaveAndContinue={isEditing ? undefined : onSaveAndContinue}
            hasOperator={hasOp}
            accent={type}
            loading={loading}
            isEditing={isEditing}
            rapidMode={rapidMode}
          />
        </div>
      </aside>

      {/* MOBILE STICKY BOTTOM KEYPAD / COMPACT SAVE BAR */}
      <div className="md:hidden shrink-0 bg-slate-50/95 dark:bg-slate-950/90 border-t border-slate-200/80 dark:border-slate-800 px-3 pt-1.5 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
        {mobileKeypadHidden ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                hapticFeedback('light');
                setCategoryDropdownOpen(false);
                setCategoryDropdownQuery('');
                setMobileKeypadHidden(false);
              }}
              aria-label="إظهار لوحة الأرقام"
              className="h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 text-xs font-bold shrink-0 cursor-pointer active:scale-95 transition-transform"
            >
              <Keyboard size={16} />
              <span>الأرقام</span>
            </button>

            {!isEditing && !hasOp && (
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  hapticFeedback('medium');
                  onSaveAndContinue();
                }}
                className="flex-1 h-11 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 active:scale-[0.98] transition-transform"
              >
                <Plus size={15} strokeWidth={2.75} />
                <span className="truncate">حفظ وإضافة</span>
              </button>
            )}

            <button
              type="button"
              disabled={loading}
              onClick={() => {
                hapticFeedback('medium');
                onPrimaryAction();
              }}
              className={cn(
                'flex-1 h-11 px-3 rounded-xl text-white font-black text-sm flex items-center justify-center gap-1.5 shadow-md cursor-pointer disabled:opacity-60 active:scale-[0.98] transition-all',
                type === 'expense'
                  ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/20'
                  : type === 'income'
                  ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20'
                  : 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-600/20'
              )}
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} strokeWidth={2.75} />}
              <span>{hasOp ? 'احسب النتيجة' : isEditing ? 'حفظ التعديلات' : 'حفظ'}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => {
                  hapticFeedback('light');
                  setMobileKeypadHidden(true);
                }}
                aria-label="إخفاء لوحة الأرقام"
                className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-[10px] font-bold text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <ChevronDown size={13} />
                <span>إخفاء لوحة الأرقام</span>
              </button>
            </div>
            <CalculatorKeypad
              compact
              onPress={onKeyPress}
              onDelete={onDelete}
              onClear={onClear}
              onCalculate={onPrimaryAction}
              onSaveAndContinue={isEditing ? undefined : onSaveAndContinue}
              hasOperator={hasOp}
              accent={type}
              loading={loading}
              isEditing={isEditing}
              rapidMode={rapidMode}
            />
          </div>
        )}
      </div>
    </div>
  );
};
