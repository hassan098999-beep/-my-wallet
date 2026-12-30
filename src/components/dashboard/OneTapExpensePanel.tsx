import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Pin,
  Plus,
  RotateCcw,
  Sparkles,
  Zap,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAppContext } from '../../store/AppContext';
import { Category, PaymentMethod } from '../../types';
import { cn, formatCurrency, hapticFeedback, safeStorage } from '../../utils';
import { showUndoToast } from '../../utils/undoToast';
import { DynamicIcon } from '../DynamicIcon';
import {
  LAST_USED_STORAGE_KEY,
  QuickExpenseTemplate,
  buildFrequentPresets,
  getAccountVisual,
  getCurrencySymbol,
  loadPinnedTemplates,
  savePinnedTemplates,
  toLocalISODate,
} from '../add-expense/utils';

const PANEL_COLLAPSED_KEY = 'masarifi_onetap_panel_collapsed_v1';
const QUICK_AMOUNTS = [1, 2, 5, 10, 20] as const;

interface OneTapExpensePanelProps {
  hideBalances?: boolean;
}

const inferPaymentMethod = (accountType?: string, accountName?: string): PaymentMethod => {
  if (accountType === 'bank' || /بنك|bank|بطاق|card|edinar/i.test(accountName || '')) {
    return 'card';
  }
  return 'cash';
};

export const OneTapExpensePanel: React.FC<OneTapExpensePanelProps> = React.memo(
  ({ hideBalances = false }) => {
    const {
      expenses,
      categories,
      accounts,
      currency,
      addExpense,
      deleteExpense,
    } = useAppContext();

    const [isExpanded, setIsExpanded] = useState<boolean>(() => {
      return safeStorage.getItem(PANEL_COLLAPSED_KEY) !== 'true';
    });

    const [pinnedTemplates, setPinnedTemplates] = useState<QuickExpenseTemplate[]>(
      loadPinnedTemplates
    );

    const [showCustomForm, setShowCustomForm] = useState(false);
    const [amountText, setAmountText] = useState('');
    const [noteText, setNoteText] = useState('');
    const [pinOnSave, setPinOnSave] = useState(false);
    const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
    const [selectedAccountId, setSelectedAccountId] = useState<string>('');
    const [savingId, setSavingId] = useState<string | null>(null);
    const [justSavedId, setJustSavedId] = useState<string | null>(null);
    const [isCustomSaving, setIsCustomSaving] = useState(false);
    const amountInputRef = useRef<HTMLInputElement>(null);

    // Sync pinned templates across tabs/components
    useEffect(() => {
      const handleTemplatesChanged = (e: Event) => {
        const custom = e as CustomEvent<QuickExpenseTemplate[]>;
        if (Array.isArray(custom.detail)) {
          setPinnedTemplates(custom.detail);
        } else {
          setPinnedTemplates(loadPinnedTemplates());
        }
      };
      window.addEventListener('masarifi:quickTemplatesChanged', handleTemplatesChanged);
      return () => {
        window.removeEventListener('masarifi:quickTemplatesChanged', handleTemplatesChanged);
      };
    }, []);

    // Persist expand/collapse preference
    const toggleExpanded = () => {
      hapticFeedback('light');
      setIsExpanded((prev) => {
        const next = !prev;
        safeStorage.setItem(PANEL_COLLAPSED_KEY, next ? 'false' : 'true');
        return next;
      });
    };

    const categoryMap = useMemo(() => {
      const map = new Map<string, Category>();
      for (const c of categories) map.set(c.id, c);
      return map;
    }, [categories]);

    const expenseCategories = categories;

    // Initialize smart defaults (last used category & account)
    useEffect(() => {
      if (selectedCategoryId && categoryMap.has(selectedCategoryId)) return;
      let fallbackCatId = '';
      try {
        const raw = safeStorage.getItem(LAST_USED_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.categoryId && categoryMap.has(parsed.categoryId)) {
            fallbackCatId = parsed.categoryId;
          }
        }
      } catch {
        // ignore storage errors
      }
      if (!fallbackCatId && expenseCategories.length > 0) {
        fallbackCatId = expenseCategories[0].id;
      }
      if (fallbackCatId) setSelectedCategoryId(fallbackCatId);
    }, [selectedCategoryId, categoryMap, expenseCategories]);

    useEffect(() => {
      if (selectedAccountId && accounts.some((a) => a.id === selectedAccountId)) return;
      let fallbackAccId = '';
      try {
        const raw = safeStorage.getItem(LAST_USED_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.accountId && accounts.some((a) => a.id === parsed.accountId)) {
            fallbackAccId = parsed.accountId;
          }
        }
      } catch {
        // ignore storage errors
      }
      if (!fallbackAccId) {
        const cashAcc = accounts.find((a) => a.type === 'cash' || /كاش|نقد|cash/i.test(a.name));
        fallbackAccId = cashAcc?.id || accounts[0]?.id || '';
      }
      if (fallbackAccId) setSelectedAccountId(fallbackAccId);
    }, [selectedAccountId, accounts]);

    // Combine pinned templates + auto-suggested frequent real expenses (no duplicates)
    const oneTapPresets = useMemo(() => {
      const validPinned = pinnedTemplates.filter((t) => categoryMap.has(t.categoryId));
      const remainingSlots = Math.max(0, 8 - validPinned.length);
      const frequent =
        remainingSlots > 0
          ? buildFrequentPresets(expenses, categories, validPinned, remainingSlots)
          : [];
      return {
        pinned: validPinned,
        frequent,
        all: [...validPinned, ...frequent].slice(0, 8),
      };
    }, [pinnedTemplates, expenses, categories, categoryMap]);

    // Today's quick count & total
    const todayStr = toLocalISODate();
    const todayStats = useMemo(() => {
      let count = 0;
      let total = 0;
      for (const e of expenses) {
        if (e.isTransfer) continue;
        if ((e.date || '').slice(0, 10) === todayStr) {
          count += 1;
          total += Number(e.amount) || 0;
        }
      }
      return { count, total };
    }, [expenses, todayStr]);

    const activeAccount = useMemo(
      () => accounts.find((a) => a.id === selectedAccountId) || accounts[0],
      [accounts, selectedAccountId]
    );
    const activeAccountVisual = useMemo(
      () => getAccountVisual(activeAccount),
      [activeAccount]
    );

    const flashSaved = useCallback((id: string) => {
      setJustSavedId(id);
      window.setTimeout(() => {
        setJustSavedId((curr) => (curr === id ? null : curr));
      }, 1200);
    }, []);

    // ONE-TAP instant save for pinned or frequent presets
    const handleOneTapPreset = useCallback(
      async (tpl: QuickExpenseTemplate) => {
        if (savingId) return;
        const cat = categoryMap.get(tpl.categoryId);
        if (!cat) {
          toast.error('الفئة المرتبطة بهذا الاختصار غير موجودة');
          return;
        }

        const targetAcc =
          (tpl.accountId ? accounts.find((a) => a.id === tpl.accountId) : undefined) ||
          activeAccount ||
          accounts[0];

        if (!targetAcc) {
          toast.error('يرجى إضافة حساب مالي أولاً');
          return;
        }

        setSavingId(tpl.id);
        hapticFeedback('success');

        try {
          const cleanAmount = Number(Number(tpl.amount).toFixed(3));
          const created = await addExpense({
            amount: cleanAmount,
            categoryId: tpl.categoryId,
            subcategoryId: tpl.subcategoryId,
            accountId: targetAcc.id,
            date: toLocalISODate(),
            note: tpl.note || tpl.label || cat.name,
            paymentMethod:
              tpl.paymentMethod || inferPaymentMethod(targetAcc.type, targetAcc.name),
          });

          flashSaved(tpl.id);

          const label = tpl.label || cat.name;
          const amountLabel = hideBalances ? '•••' : formatCurrency(cleanAmount, currency);
          showUndoToast(`تم تسجيل «${label}» (${amountLabel})`, async () => {
            await deleteExpense(created.id);
            toast.success('تم التراجع وحذف المصروف');
          });
        } catch (err) {
          console.error('One-tap save error:', err);
          toast.error('تعذر حفظ المصروف حالياً');
        } finally {
          setSavingId(null);
        }
      },
      [savingId, categoryMap, accounts, activeAccount, addExpense, deleteExpense, currency, hideBalances, flashSaved]
    );

    // Cycle active account with a single tap
    const handleCycleAccount = () => {
      if (accounts.length <= 1) return;
      hapticFeedback('light');
      const idx = accounts.findIndex((a) => a.id === activeAccount?.id);
      const next = accounts[(idx + 1) % accounts.length];
      if (next) setSelectedAccountId(next.id);
    };

    const handleAddQuickAmount = (val: number) => {
      hapticFeedback('light');
      const current = Number(amountText.replace(',', '.'));
      const base = Number.isFinite(current) && current > 0 ? current : 0;
      const next = Number((base + val).toFixed(3));
      setAmountText(String(next));
      amountInputRef.current?.focus();
    };

    const handleCustomSave = async (e: React.FormEvent) => {
      e.preventDefault();
      if (isCustomSaving) return;

      const parsed = Number(amountText.replace(',', '.').trim());
      if (!Number.isFinite(parsed) || parsed <= 0) {
        toast.error('أدخل مبلغاً أكبر من صفر');
        amountInputRef.current?.focus();
        return;
      }

      const cat = categoryMap.get(selectedCategoryId) || expenseCategories[0];
      if (!cat) {
        toast.error('اختر فئة المصروف');
        return;
      }

      const targetAcc = activeAccount || accounts[0];
      if (!targetAcc) {
        toast.error('يرجى إضافة حساب مالي أولاً');
        return;
      }

      setIsCustomSaving(true);
      hapticFeedback('success');

      try {
        const cleanAmount = Number(parsed.toFixed(3));
        const cleanNote = noteText.trim();
        const pm = inferPaymentMethod(targetAcc.type, targetAcc.name);

        const created = await addExpense({
          amount: cleanAmount,
          categoryId: cat.id,
          accountId: targetAcc.id,
          date: toLocalISODate(),
          note: cleanNote || cat.name,
          paymentMethod: pm,
        });

        // Save last used preferences for even faster next entry
        try {
          safeStorage.setItem(
            LAST_USED_STORAGE_KEY,
            JSON.stringify({ categoryId: cat.id, accountId: targetAcc.id })
          );
        } catch {
          // ignore
        }

        // Optional pin as 1-tap shortcut right from Home!
        const didPin = pinOnSave;
        if (didPin) {
          const newTpl: QuickExpenseTemplate = {
            id: `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            label: cleanNote || cat.name,
            amount: cleanAmount,
            categoryId: cat.id,
            accountId: targetAcc.id,
            paymentMethod: pm,
            note: cleanNote || cat.name,
            isPinned: true,
          };
          const nextTemplates = [newTpl, ...pinnedTemplates].slice(0, 12);
          setPinnedTemplates(nextTemplates);
          savePinnedTemplates(nextTemplates);
          setPinOnSave(false);
        }

        const amountLabel = hideBalances ? '•••' : formatCurrency(cleanAmount, currency);
        showUndoToast(
          `تم تسجيل ${cat.name} (${amountLabel})${didPin ? ' وتثبيته كاختصار' : ''}`,
          async () => {
            await deleteExpense(created.id);
            toast.success('تم التراجع وحذف المصروف');
          }
        );

        setAmountText('');
        setNoteText('');
        flashSaved('custom-submit');
      } catch (err) {
        console.error('Quick custom expense error:', err);
        toast.error('تعذر حفظ المصروف');
      } finally {
        setIsCustomSaving(false);
      }
    };

    const parsedAmount = Number(amountText.replace(',', '.').trim());
    const canSaveCustom = Number.isFinite(parsedAmount) && parsedAmount > 0 && Boolean(selectedCategoryId);
    const currencySym = getCurrencySymbol(currency);

    return (
      <section
        aria-label="لوحة إدخال المصاريف اليومية بنقرة واحدة"
        dir="rtl"
        className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl sm:rounded-3xl shadow-2xs overflow-hidden"
      >
        {/* Compact Header */}
        <div className="px-4 py-3 flex items-center justify-between gap-2 bg-gradient-to-l from-amber-50/60 via-white to-white dark:from-amber-950/20 dark:via-slate-900 dark:to-slate-900">
          <button
            type="button"
            onClick={toggleExpanded}
            className="flex items-center gap-2.5 text-right cursor-pointer min-w-0 flex-1"
            aria-expanded={isExpanded}
          >
            <span className="w-8 h-8 rounded-xl bg-amber-500/12 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Zap size={16} strokeWidth={2.5} />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
                  تسجيل يومي بنقرة واحدة
                </h2>
                {todayStats.count > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-sans tabular-nums shrink-0">
                    اليوم: {todayStats.count}
                  </span>
                )}
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium truncate">
                {todayStats.count > 0
                  ? `إجمالي صرف اليوم: ${
                      hideBalances ? '•••' : formatCurrency(todayStats.total, currency)
                    } • مع إمكانية التراجع الفوري`
                  : 'اضغط على أي اختصار للحفظ الفوري مع زر تراجع'}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <Link
              to="/settings?tab=templates"
              className="px-2.5 py-1.5 rounded-lg text-[10px] font-black text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors"
            >
              إدارة
            </Link>
            <button
              type="button"
              onClick={toggleExpanded}
              aria-label={isExpanded ? 'طي اللوحة المصغرة' : 'فتح اللوحة المصغرة'}
              className="w-8 h-8 rounded-xl bg-slate-100/80 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center transition-colors cursor-pointer"
            >
              {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {isExpanded && (
            <motion.div
              key="onetap-body"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden border-t border-slate-100 dark:border-slate-800"
            >
              <div className="p-3.5 sm:p-4 space-y-3">
                {/* 1-Tap Presets Grid (Pinned + Frequent Real Expenses) */}
                {oneTapPresets.all.length > 0 ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                      {oneTapPresets.all.map((tpl) => {
                        const cat = categoryMap.get(tpl.categoryId);
                        const color = cat?.color || '#10b981';
                        const isSaving = savingId === tpl.id;
                        const isSaved = justSavedId === tpl.id;

                        return (
                          <motion.button
                            key={tpl.id}
                            type="button"
                            whileTap={{ scale: 0.96 }}
                            disabled={Boolean(savingId)}
                            onClick={() => handleOneTapPreset(tpl)}
                            className={cn(
                              'group relative flex items-center gap-2 p-2.5 rounded-2xl border text-right transition-all cursor-pointer disabled:opacity-60',
                              isSaved
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400 dark:border-emerald-600'
                                : 'bg-slate-50/70 dark:bg-slate-800/60 border-slate-200/70 dark:border-slate-700/70 hover:border-amber-300 dark:hover:border-amber-600/60 hover:bg-white dark:hover:bg-slate-800'
                            )}
                          >
                            <span
                              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105"
                              style={{
                                backgroundColor: isSaved ? '#10b98120' : `${color}1a`,
                                color: isSaved ? '#059669' : color,
                              }}
                            >
                              {isSaved ? (
                                <Check size={16} strokeWidth={3} />
                              ) : (
                                <DynamicIcon name={cat?.icon || 'Zap'} size={15} />
                              )}
                            </span>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1">
                                <span className="text-[11px] font-extrabold text-slate-800 dark:text-slate-100 truncate">
                                  {tpl.label || cat?.name || 'مصروف'}
                                </span>
                                {tpl.isPinned && (
                                  <Pin
                                    size={9}
                                    className="text-amber-500 shrink-0"
                                    aria-label="اختصار مثبّت"
                                  />
                                )}
                              </div>
                              <span
                                dir="ltr"
                                className="text-[11px] font-black font-mono tabular-nums text-rose-600 dark:text-rose-400 block text-right"
                              >
                                {isSaving
                                  ? '...'
                                  : isSaved
                                  ? 'تم ✓'
                                  : hideBalances
                                  ? '•••'
                                  : formatCurrency(tpl.amount, currency)}
                              </span>
                            </div>
                          </motion.button>
                        );
                      })}
                    </div>
                    {oneTapPresets.pinned.length === 0 && oneTapPresets.frequent.length > 0 && (
                      <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium flex items-center gap-1">
                        <Sparkles size={11} className="text-amber-500 shrink-0" />
                        <span>اقتراحات ذكية مبنية على مصاريفك المتكررة — نقرة واحدة للتسجيل</span>
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-dashed border-slate-200 dark:border-slate-700 text-center">
                    <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                      لا توجد اختصارات بعد — أضف أول مصروف سريع أدناه وثبّته ليظهر هنا بنقرة واحدة
                    </p>
                  </div>
                )}

                {/* Toggle / Divider for Fast Custom Mini-Entry */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  {!showCustomForm && oneTapPresets.all.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        hapticFeedback('light');
                        setShowCustomForm(true);
                        window.setTimeout(() => amountInputRef.current?.focus(), 120);
                      }}
                      className="w-full py-2 px-3 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/70 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70 text-xs font-extrabold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Plus size={14} strokeWidth={2.5} className="text-emerald-600 dark:text-emerald-400" />
                      <span>إدخال مبلغ مختلف بسرعة</span>
                    </button>
                  ) : (
                    <form onSubmit={handleCustomSave} className="space-y-2.5">
                      {/* Row 1: Amount Input + Account Pill + Save Button */}
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1 min-w-0">
                          <input
                            ref={amountInputRef}
                            type="text"
                            inputMode="decimal"
                            dir="ltr"
                            value={amountText}
                            onChange={(e) => {
                              const cleaned = e.target.value.replace(/[^0-9.,]/g, '');
                              setAmountText(cleaned);
                            }}
                            placeholder="0.000"
                            aria-label="المبلغ"
                            className="w-full h-11 pl-11 pr-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 outline-none text-sm font-black font-mono tabular-nums text-slate-900 dark:text-white"
                          />
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-black text-slate-400 pointer-events-none">
                            {currencySym}
                          </span>
                        </div>

                        {activeAccount && (
                          <button
                            type="button"
                            onClick={handleCycleAccount}
                            title={
                              accounts.length > 1
                                ? 'اضغط لتغيير الحساب'
                                : activeAccount.name
                            }
                            className="h-11 px-2.5 sm:px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                          >
                            <span
                              className="w-5 h-5 rounded-md flex items-center justify-center shrink-0"
                              style={{
                                backgroundColor: `${activeAccountVisual.color}1a`,
                                color: activeAccountVisual.color,
                              }}
                            >
                              <DynamicIcon name={activeAccountVisual.icon} size={12} />
                            </span>
                            <span className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200 max-w-[72px] truncate hidden sm:inline">
                              {activeAccount.name}
                            </span>
                          </button>
                        )}

                        <button
                          type="submit"
                          disabled={!canSaveCustom || isCustomSaving}
                          className={cn(
                            'h-11 px-4 rounded-xl text-xs font-black flex items-center gap-1.5 shrink-0 transition-all cursor-pointer active:scale-[0.97] disabled:opacity-45',
                            justSavedId === 'custom-submit'
                              ? 'bg-emerald-500 text-white'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs shadow-emerald-600/20'
                          )}
                        >
                          {justSavedId === 'custom-submit' ? (
                            <>
                              <Check size={15} strokeWidth={3} />
                              <span>حُفظ</span>
                            </>
                          ) : (
                            <>
                              <Plus size={15} strokeWidth={2.5} />
                              <span>حفظ</span>
                            </>
                          )}
                        </button>
                      </div>

                      {/* Row 2: Quick Amount Increment Chips */}
                      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                        {QUICK_AMOUNTS.map((val) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => handleAddQuickAmount(val)}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 dark:bg-slate-800 dark:hover:bg-emerald-950/40 text-slate-700 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-300 border border-transparent hover:border-emerald-300 dark:hover:border-emerald-700 text-[11px] font-black font-mono tabular-nums shrink-0 transition-colors cursor-pointer"
                          >
                            +{val}
                          </button>
                        ))}
                        {amountText && (
                          <button
                            type="button"
                            onClick={() => {
                              hapticFeedback('light');
                              setAmountText('');
                            }}
                            aria-label="مسح المبلغ"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer shrink-0"
                          >
                            <RotateCcw size={13} />
                          </button>
                        )}
                      </div>

                      {/* Row 3: Category Picker Chips */}
                      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                        {expenseCategories.map((cat) => {
                          const selected = cat.id === selectedCategoryId;
                          const color = cat.color || '#10b981';
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => {
                                hapticFeedback('light');
                                setSelectedCategoryId(cat.id);
                              }}
                              className={cn(
                                'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer',
                                selected
                                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-2xs'
                                  : 'bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 border-slate-200/70 dark:border-slate-700 hover:border-slate-300'
                              )}
                            >
                              <span
                                className="w-4 h-4 rounded-md flex items-center justify-center shrink-0"
                                style={{
                                  backgroundColor: selected ? 'rgba(255,255,255,0.18)' : `${color}1f`,
                                  color: selected ? 'currentColor' : color,
                                }}
                              >
                                <DynamicIcon name={cat.icon || 'Tag'} size={11} />
                              </span>
                              <span>{cat.name}</span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Row 4: Optional Note + Pin as 1-Tap Shortcut + Collapse Form */}
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={noteText}
                          onChange={(e) => setNoteText(e.target.value)}
                          placeholder="ملاحظة قصيرة (اختياري، مثل: قهوة الصباح)"
                          aria-label="ملاحظة المصروف"
                          className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 text-[11px] font-bold text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500"
                        />

                        <button
                          type="button"
                          onClick={() => {
                            hapticFeedback('light');
                            setPinOnSave((v) => !v);
                          }}
                          aria-pressed={pinOnSave}
                          title="تثبيت هذا المصروف كاختصار بنقرة واحدة"
                          className={cn(
                            'h-9 px-2.5 rounded-xl border text-[10px] font-black inline-flex items-center gap-1 shrink-0 transition-colors cursor-pointer',
                            pinOnSave
                              ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-400 dark:border-amber-600'
                              : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                          )}
                        >
                          <Pin size={12} />
                          <span className="hidden sm:inline">تثبيت</span>
                        </button>

                        {oneTapPresets.all.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setShowCustomForm(false)}
                            className="h-9 px-2.5 rounded-xl text-[10px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer shrink-0"
                          >
                            إخفاء
                          </button>
                        )}
                      </div>
                    </form>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    );
  }
);

OneTapExpensePanel.displayName = 'OneTapExpensePanel';

export default OneTapExpensePanel;
