import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, ArrowLeftRight, AlertTriangle, ArrowDown, Check } from 'lucide-react';
import { Category } from '../../types';
import { formatCurrency, hapticFeedback, cn } from '../../utils';

interface BudgetRebalanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: Category[];
  categoryBudgets: Record<string, number>;
  categorySpentMap: Record<string, number>;
  currency: string;
  onApplyRebalance: (fromCatId: string, toCatId: string, amount: number) => void;
}

const roundAmount = (val: number) => Math.max(0, Math.round(val * 1000) / 1000);

export const BudgetRebalanceModal: React.FC<BudgetRebalanceModalProps> = ({
  isOpen,
  onClose,
  categories,
  categoryBudgets,
  categorySpentMap,
  currency,
  onApplyRebalance,
}) => {
  const donorCategories = useMemo(() => {
    return categories
      .filter((c) => (categoryBudgets[c.id] || 0) > 0)
      .map((c) => {
        const limit = categoryBudgets[c.id] || 0;
        const spent = categorySpentMap[c.id] || 0;
        const remaining = roundAmount(limit - spent);
        return { category: c, limit, spent, remaining };
      })
      .sort((a, b) => b.remaining - a.remaining);
  }, [categories, categoryBudgets, categorySpentMap]);

  const [fromCatId, setFromCatId] = useState<string>('');
  const [toCatId, setToCatId] = useState<string>('');
  const [amountInput, setAmountInput] = useState<string>('');

  const receiverOptions = useMemo(() => {
    return categories
      .filter((c) => c.id !== fromCatId)
      .map((c) => {
        const limit = categoryBudgets[c.id] || 0;
        const spent = categorySpentMap[c.id] || 0;
        const deficit = spent > limit ? roundAmount(spent - limit) : 0;
        return { category: c, limit, spent, deficit };
      })
      .sort((a, b) => b.deficit - a.deficit || a.category.name.localeCompare(b.category.name, 'ar'));
  }, [categories, fromCatId, categoryBudgets, categorySpentMap]);

  useEffect(() => {
    if (!isOpen) return;
    const defaultFrom = donorCategories[0]?.category.id || '';
    setFromCatId(defaultFrom);

    const overBudget = categories
      .filter((c) => c.id !== defaultFrom)
      .map((c) => ({
        id: c.id,
        deficit: (categorySpentMap[c.id] || 0) - (categoryBudgets[c.id] || 0),
      }))
      .sort((a, b) => b.deficit - a.deficit);

    setToCatId(overBudget[0]?.id || '');
    setAmountInput('');
  }, [isOpen, donorCategories, categories, categoryBudgets, categorySpentMap]);

  useEffect(() => {
    if (!isOpen) return;
    if (toCatId === fromCatId) {
      setToCatId(receiverOptions[0]?.category.id || '');
    }
  }, [fromCatId, toCatId, receiverOptions, isOpen]);

  const fromInfo = useMemo(() => {
    const cat = categories.find((c) => c.id === fromCatId);
    if (!cat) return null;
    const limit = categoryBudgets[cat.id] || 0;
    const spent = categorySpentMap[cat.id] || 0;
    const remaining = Math.max(0, roundAmount(limit - spent));
    return { category: cat, limit, spent, remaining };
  }, [categories, fromCatId, categoryBudgets, categorySpentMap]);

  const toInfo = useMemo(() => {
    const cat = categories.find((c) => c.id === toCatId);
    if (!cat) return null;
    const limit = categoryBudgets[cat.id] || 0;
    const spent = categorySpentMap[cat.id] || 0;
    const deficit = spent > limit ? roundAmount(spent - limit) : 0;
    return { category: cat, limit, spent, deficit };
  }, [categories, toCatId, categoryBudgets, categorySpentMap]);

  const parsedAmount = parseFloat(amountInput);
  const amount = Number.isFinite(parsedAmount) ? roundAmount(parsedAmount) : 0;

  const canSubmit =
    !!fromInfo &&
    !!toInfo &&
    fromInfo.category.id !== toInfo.category.id &&
    amount > 0 &&
    amount <= fromInfo.limit;

  const exceedsUnspent = !!fromInfo && amount > fromInfo.remaining && amount <= fromInfo.limit;
  const exceedsLimit = !!fromInfo && amount > fromInfo.limit;

  const fromAfterLimit = fromInfo ? roundAmount(fromInfo.limit - amount) : 0;
  const toAfterLimit = toInfo ? roundAmount(toInfo.limit + amount) : 0;

  const applyQuickAmount = (value: number) => {
    hapticFeedback('light');
    const rounded = roundAmount(value);
    setAmountInput(rounded > 0 ? rounded.toString() : '');
  };

  const handleSwap = () => {
    if (!toInfo || (categoryBudgets[toInfo.category.id] || 0) <= 0) return;
    hapticFeedback('light');
    const prevFrom = fromCatId;
    setFromCatId(toCatId);
    setToCatId(prevFrom);
    setAmountInput('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || !fromInfo || !toInfo) return;
    onApplyRebalance(fromInfo.category.id, toInfo.category.id, amount);
    onClose();
  };

  const coverDeficitAmount =
    fromInfo && toInfo && toInfo.deficit > 0 && fromInfo.remaining > 0
      ? Math.min(toInfo.deficit, fromInfo.remaining)
      : 0;

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 font-tajawal"
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-label="إعادة توزيع الميزانية بين الفئات"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 28, scale: 0.98 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className="relative w-full sm:max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <ArrowLeftRight size={19} />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                    إعادة توزيع الميزانية
                  </h3>
                  <p className="text-[11px] text-slate-400 font-semibold">
                    انقل المبلغ المتبقي من فئة إلى أخرى دون تغيير إجمالي الشهر
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            {donorCategories.length === 0 || categories.length < 2 ? (
              <div className="p-6 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
                  <AlertTriangle size={22} />
                </div>
                <p className="text-sm font-black text-slate-900 dark:text-white">
                  لا توجد فئات مخصصة بسقف بعد
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  خصص ميزانية لفئة واحدة على الأقل أولاً حتى تتمكن من نقل المبالغ المتبقية بين الأقسام.
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-2 px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-black cursor-pointer"
                >
                  حسناً
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
                {/* Source Category */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="rebalance-from-select"
                      className="text-xs font-black text-slate-700 dark:text-slate-200"
                    >
                      من فئة (المصدر)
                    </label>
                    {fromInfo && (
                      <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 font-mono tabular-nums" dir="ltr">
                        متبقي: {formatCurrency(fromInfo.remaining, currency)}
                      </span>
                    )}
                  </div>
                  <select
                    id="rebalance-from-select"
                    value={fromCatId}
                    onChange={(e) => {
                      setFromCatId(e.target.value);
                      setAmountInput('');
                    }}
                    className="w-full px-3.5 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    {donorCategories.map(({ category, remaining, limit }) => (
                      <option key={category.id} value={category.id}>
                        {category.name} — متبقي {formatCurrency(Math.max(0, remaining), currency)} (من {formatCurrency(limit, currency)})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Swap Divider */}
                <div className="flex items-center justify-center -my-1">
                  <button
                    type="button"
                    onClick={handleSwap}
                    disabled={!toInfo || (categoryBudgets[toInfo.category.id] || 0) <= 0}
                    title="تبديل الفئتين"
                    className={cn(
                      'inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-bold transition-all',
                      toInfo && (categoryBudgets[toInfo.category.id] || 0) > 0
                        ? 'bg-slate-100 hover:bg-emerald-50 dark:bg-slate-800 dark:hover:bg-emerald-950/50 border-slate-200 dark:border-slate-700 text-slate-600 hover:text-emerald-600 dark:text-slate-300 cursor-pointer'
                        : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200/60 dark:border-slate-800 text-slate-400 cursor-not-allowed'
                    )}
                  >
                    <ArrowDown size={12} />
                    <span>نقل إلى</span>
                  </button>
                </div>

                {/* Destination Category */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="rebalance-to-select"
                      className="text-xs font-black text-slate-700 dark:text-slate-200"
                    >
                      إلى فئة (المستقبلة)
                    </label>
                    {toInfo && toInfo.deficit > 0 && (
                      <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 font-mono tabular-nums" dir="ltr">
                        عجز: {formatCurrency(toInfo.deficit, currency)}
                      </span>
                    )}
                  </div>
                  <select
                    id="rebalance-to-select"
                    value={toCatId}
                    onChange={(e) => setToCatId(e.target.value)}
                    className="w-full px-3.5 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    {receiverOptions.map(({ category, limit, deficit }) => (
                      <option key={category.id} value={category.id}>
                        {category.name} — السقف {formatCurrency(limit, currency)}
                        {deficit > 0 ? ` (تجاوز ${formatCurrency(deficit, currency)})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Amount Input & Quick Chips */}
                <div className="space-y-2.5 pt-1">
                  <label
                    htmlFor="rebalance-amount-input"
                    className="block text-xs font-black text-slate-700 dark:text-slate-200"
                  >
                    المبلغ المراد نقله ({currency})
                  </label>
                  <input
                    id="rebalance-amount-input"
                    type="number"
                    step="any"
                    min="0"
                    dir="ltr"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    placeholder="0.000"
                    className="w-full px-4 py-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 focus:border-emerald-500 focus:outline-none text-lg font-black text-slate-900 dark:text-white font-mono tabular-nums text-center"
                  />

                  {fromInfo && (
                    <div className="flex flex-wrap gap-1.5">
                      {fromInfo.remaining > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => applyQuickAmount(fromInfo.remaining * 0.25)}
                            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-emerald-50 dark:bg-slate-800 dark:hover:bg-emerald-950/50 text-slate-700 hover:text-emerald-700 dark:text-slate-200 dark:hover:text-emerald-300 border border-slate-200/70 dark:border-slate-700 text-[11px] font-bold transition-colors cursor-pointer"
                          >
                            25%
                          </button>
                          <button
                            type="button"
                            onClick={() => applyQuickAmount(fromInfo.remaining * 0.5)}
                            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-emerald-50 dark:bg-slate-800 dark:hover:bg-emerald-950/50 text-slate-700 hover:text-emerald-700 dark:text-slate-200 dark:hover:text-emerald-300 border border-slate-200/70 dark:border-slate-700 text-[11px] font-bold transition-colors cursor-pointer"
                          >
                            50%
                          </button>
                          <button
                            type="button"
                            onClick={() => applyQuickAmount(fromInfo.remaining)}
                            className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60 text-[11px] font-black transition-colors cursor-pointer"
                          >
                            كل المتبقي ({formatCurrency(fromInfo.remaining, currency)})
                          </button>
                        </>
                      )}
                      {coverDeficitAmount > 0 && (
                        <button
                          type="button"
                          onClick={() => applyQuickAmount(coverDeficitAmount)}
                          className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 dark:hover:bg-rose-950/80 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800/60 text-[11px] font-black transition-colors cursor-pointer"
                        >
                          تغطية العجز ({formatCurrency(coverDeficitAmount, currency)})
                        </button>
                      )}
                    </div>
                  )}

                  {exceedsLimit && fromInfo && (
                    <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                      <AlertTriangle size={12} />
                      <span>المبلغ أكبر من السقف المخصص للفئة المصدر ({formatCurrency(fromInfo.limit, currency)})</span>
                    </p>
                  )}

                  {exceedsUnspent && (
                    <p className="text-[11px] font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1">
                      <AlertTriangle size={12} />
                      <span>تنبيه: يتجاوز هذا المبلغ الفائض غير المصروف، ما سيخفض سقف المصدر دون المصروف الفعلي.</span>
                    </p>
                  )}
                </div>

                {/* Live Before/After Preview */}
                {fromInfo && toInfo && amount > 0 && !exceedsLimit && (
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 space-y-2.5">
                    <span className="text-[11px] font-black text-slate-500 dark:text-slate-400 block">
                      معاينة التغيير الفوري
                    </span>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 space-y-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: fromInfo.category.color }}
                          />
                          <span className="text-[11px] font-black text-slate-800 dark:text-slate-200 truncate">
                            {fromInfo.category.name}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono tabular-nums" dir="ltr">
                          {formatCurrency(fromInfo.limit, currency)} ←
                        </div>
                        <div className="text-xs font-black text-rose-600 dark:text-rose-400 font-mono tabular-nums" dir="ltr">
                          {formatCurrency(fromAfterLimit, currency)}
                        </div>
                      </div>

                      <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 space-y-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: toInfo.category.color }}
                          />
                          <span className="text-[11px] font-black text-slate-800 dark:text-slate-200 truncate">
                            {toInfo.category.name}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono tabular-nums" dir="ltr">
                          {formatCurrency(toInfo.limit, currency)} ←
                        </div>
                        <div className="text-xs font-black text-emerald-600 dark:text-emerald-400 font-mono tabular-nums" dir="ltr">
                          {formatCurrency(toAfterLimit, currency)}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Actions */}
                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="submit"
                    disabled={!canSubmit}
                    className={cn(
                      'flex-1 py-3.5 rounded-2xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-all',
                      canSubmit
                        ? 'bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] text-white shadow-md shadow-emerald-600/20 cursor-pointer'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                    )}
                  >
                    <Check size={16} />
                    <span>تطبيق النقل وحفظ</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs sm:text-sm font-bold transition-colors cursor-pointer"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default BudgetRebalanceModal;
