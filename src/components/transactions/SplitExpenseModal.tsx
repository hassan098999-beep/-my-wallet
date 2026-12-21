import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Split, Plus, Trash2, Check, Equal, AlertTriangle } from 'lucide-react';
import { Category, Expense } from '../../types';
import { cn, formatCurrency, hapticFeedback } from '../../utils';

interface SplitPartRow {
  id: string;
  categoryId: string;
  amount: string;
  note: string;
}

interface SplitExpenseModalProps {
  expense: Expense | null;
  isOpen: boolean;
  onClose: () => void;
  categories: Category[];
  currency: string;
  onConfirmSplit: (
    expenseId: string,
    parts: { categoryId: string; amount: number; note?: string }[]
  ) => void;
}

const r3 = (n: number) => Math.round(n * 1000) / 1000;

export const SplitExpenseModal: React.FC<SplitExpenseModalProps> = ({
  expense,
  isOpen,
  onClose,
  categories,
  currency,
  onConfirmSplit,
}) => {
  const [rows, setRows] = useState<SplitPartRow[]>([]);

  useEffect(() => {
    if (!isOpen || !expense) return;
    const altCategory =
      categories.find((c) => c.id !== expense.categoryId && c.type !== 'saving') ||
      categories.find((c) => c.id !== expense.categoryId) ||
      categories[0];
    const half = r3(expense.amount / 2);
    const secondHalf = r3(expense.amount - half);

    setRows([
      {
        id: 'row-1',
        categoryId: expense.categoryId,
        amount: half.toString(),
        note: '',
      },
      {
        id: 'row-2',
        categoryId: altCategory?.id || expense.categoryId,
        amount: secondHalf.toString(),
        note: '',
      },
    ]);
  }, [isOpen, expense, categories]);

  const totalAssigned = useMemo(() => {
    return r3(
      rows.reduce((sum, r) => {
        const num = parseFloat(r.amount);
        return sum + (Number.isFinite(num) && num > 0 ? num : 0);
      }, 0)
    );
  }, [rows]);

  const remaining = useMemo(() => {
    if (!expense) return 0;
    return r3(expense.amount - totalAssigned);
  }, [expense, totalAssigned]);

  const isBalanced = Math.abs(remaining) <= 0.002;
  const allValid =
    rows.length >= 2 &&
    isBalanced &&
    rows.every((r) => {
      const n = parseFloat(r.amount);
      return Boolean(r.categoryId) && Number.isFinite(n) && n > 0;
    });

  const handleEqualSplit = () => {
    if (!expense || rows.length < 2) return;
    hapticFeedback('light');
    const base = Math.floor((expense.amount / rows.length) * 1000) / 1000;
    const remainder = r3(expense.amount - base * rows.length);
    setRows((prev) =>
      prev.map((row, idx) => ({
        ...row,
        amount: r3(idx === prev.length - 1 ? base + remainder : base).toString(),
      }))
    );
  };

  const handleFillRemaining = (rowId: string) => {
    if (!expense) return;
    hapticFeedback('light');
    setRows((prev) => {
      const otherSum = prev.reduce((sum, r) => {
        if (r.id === rowId) return sum;
        const n = parseFloat(r.amount);
        return sum + (Number.isFinite(n) && n > 0 ? n : 0);
      }, 0);
      const fillVal = Math.max(0, r3(expense.amount - otherSum));
      return prev.map((r) => (r.id === rowId ? { ...r, amount: fillVal.toString() } : r));
    });
  };

  const handleAddRow = () => {
    if (rows.length >= 8) return;
    hapticFeedback('light');
    const usedIds = new Set(rows.map((r) => r.categoryId));
    const nextCat = categories.find((c) => !usedIds.has(c.id)) || categories[0];
    setRows((prev) => [
      ...prev,
      {
        id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        categoryId: nextCat?.id || '',
        amount: remaining > 0 ? remaining.toString() : '',
        note: '',
      },
    ]);
  };

  const handleRemoveRow = (rowId: string) => {
    if (rows.length <= 2) return;
    hapticFeedback('light');
    setRows((prev) => prev.filter((r) => r.id !== rowId));
  };

  const handleUpdateRow = (rowId: string, patch: Partial<SplitPartRow>) => {
    setRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, ...patch } : r)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expense || !allValid) return;
    hapticFeedback('success');
    onConfirmSplit(
      expense.id,
      rows.map((r) => ({
        categoryId: r.categoryId,
        amount: r3(parseFloat(r.amount)),
        note: r.note.trim() || undefined,
      }))
    );
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && expense && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 font-tajawal"
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-label="تقسيم المصروف على عدة فئات"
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
                <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <Split size={19} />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                    تقسيم العملية على فئات
                  </h3>
                  <p className="text-[11px] text-slate-400 font-semibold">
                    المبلغ الأصلي:{' '}
                    <span className="font-mono tabular-nums font-black text-slate-700 dark:text-slate-200" dir="ltr">
                      {formatCurrency(expense.amount, currency)}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-500 flex items-center justify-center cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
              {/* Balance Status Banner */}
              <div
                className={cn(
                  'flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl border text-xs font-black',
                  isBalanced
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300'
                    : remaining > 0
                    ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/70 text-amber-700 dark:text-amber-300'
                    : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300'
                )}
              >
                <span className="flex items-center gap-1.5">
                  {isBalanced ? <Check size={14} /> : <AlertTriangle size={14} />}
                  <span>
                    {isBalanced
                      ? 'التوزيع مطابق تماماً للمبلغ الأصلي'
                      : remaining > 0
                      ? 'المتبقي للتوزيع'
                      : 'تجاوز المبلغ الأصلي'}
                  </span>
                </span>
                <span className="font-mono tabular-nums" dir="ltr">
                  {formatCurrency(Math.abs(remaining), currency)}
                </span>
              </div>

              {/* Quick Equal Split Helper */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  أجزاء التقسيم ({rows.length})
                </span>
                <button
                  type="button"
                  onClick={handleEqualSplit}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-indigo-50 dark:bg-slate-800 dark:hover:bg-indigo-950/50 text-slate-700 hover:text-indigo-600 dark:text-slate-200 text-[11px] font-bold transition-colors cursor-pointer"
                >
                  <Equal size={13} />
                  <span>تقسيم بالتساوي</span>
                </button>
              </div>

              {/* Rows */}
              <div className="space-y-2.5">
                {rows.map((row, idx) => (
                  <div
                    key={row.id}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-black text-slate-500 flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>

                      <select
                        value={row.categoryId}
                        onChange={(e) => handleUpdateRow(row.id, { categoryId: e.target.value })}
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                      >
                        {categories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.name}
                          </option>
                        ))}
                      </select>

                      <input
                        type="number"
                        step="0.001"
                        min="0"
                        dir="ltr"
                        value={row.amount}
                        onChange={(e) => handleUpdateRow(row.id, { amount: e.target.value })}
                        placeholder="0.000"
                        className="w-24 sm:w-28 px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-black font-mono tabular-nums text-center outline-none focus:border-indigo-500"
                      />

                      {rows.length > 2 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(row.id)}
                          aria-label="حذف هذا الجزء"
                          className="p-1.5 rounded-xl text-rose-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer shrink-0"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={row.note}
                        onChange={(e) => handleUpdateRow(row.id, { note: e.target.value })}
                        placeholder="ملاحظة لهذا الجزء (اختياري)..."
                        className="flex-1 px-3 py-1.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-700/70 text-[11px] font-semibold outline-none focus:border-indigo-500"
                      />
                      {!isBalanced && (
                        <button
                          type="button"
                          onClick={() => handleFillRemaining(row.id)}
                          className="px-2 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-300 text-[10px] font-black cursor-pointer shrink-0"
                        >
                          أكمل الباقي
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {rows.length < 8 && (
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="w-full py-2.5 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-600 text-slate-600 dark:text-slate-300 hover:text-indigo-600 text-xs font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Plus size={15} />
                  <span>إضافة فئة أخرى للتقسيم</span>
                </button>
              )}

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="submit"
                  disabled={!allValid}
                  className={cn(
                    'flex-1 py-3.5 rounded-2xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-all',
                    allValid
                      ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-600/20 cursor-pointer'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                  )}
                >
                  <Split size={16} />
                  <span>اعتماد التقسيم ({rows.length} فئات)</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs sm:text-sm font-bold cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default SplitExpenseModal;
