import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Tag, Wallet, Trash, Download, X, Check } from 'lucide-react';
import { Account, Category } from '../../types';
import { cn, formatCurrency, hapticFeedback } from '../../utils';
import { DynamicIcon } from '../DynamicIcon';

interface BulkActionsBarProps {
  isVisible: boolean;
  selectedCount: number;
  selectedExpensesCount: number;
  selectedTotalAmount: number;
  currency: string;
  categories: Category[];
  accounts: Account[];
  onClearSelection: () => void;
  onChangeCategory: (categoryId: string) => void;
  onChangeAccount: (accountId: string) => void;
  onExportSelected: () => void;
  onDeleteSelected: () => void;
}

type ActivePicker = 'category' | 'account' | null;

export const BulkActionsBar: React.FC<BulkActionsBarProps> = ({
  isVisible,
  selectedCount,
  selectedExpensesCount,
  selectedTotalAmount,
  currency,
  categories,
  accounts,
  onClearSelection,
  onChangeCategory,
  onChangeAccount,
  onExportSelected,
  onDeleteSelected,
}) => {
  const [activePicker, setActivePicker] = useState<ActivePicker>(null);

  useEffect(() => {
    if (!isVisible) setActivePicker(null);
  }, [isVisible]);

  const togglePicker = (picker: ActivePicker) => {
    hapticFeedback('light');
    setActivePicker((prev) => (prev === picker ? null : picker));
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, y: 40, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 40, scale: 0.96 }}
          transition={{ duration: 0.18 }}
          dir="rtl"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-xl font-tajawal"
        >
          {/* Inline Picker Popover */}
          <AnimatePresence>
            {activePicker && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.98 }}
                transition={{ duration: 0.15 }}
                className="mb-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl p-3 max-h-60 overflow-y-auto"
              >
                <div className="flex items-center justify-between mb-2 px-1">
                  <span className="text-xs font-black text-slate-900 dark:text-white">
                    {activePicker === 'category'
                      ? `نقل ${selectedExpensesCount} مصروف إلى فئة:`
                      : `نقل ${selectedCount} عملية إلى حساب:`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActivePicker(null)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                    aria-label="إغلاق القائمة"
                  >
                    <X size={16} />
                  </button>
                </div>

                {activePicker === 'category' ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {categories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          hapticFeedback('medium');
                          onChangeCategory(cat.id);
                          setActivePicker(null);
                        }}
                        className="flex items-center gap-2 p-2 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-emerald-400 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30 text-right transition-all cursor-pointer"
                      >
                        <span
                          className="w-6 h-6 rounded-lg flex items-center justify-center text-white shrink-0"
                          style={{ backgroundColor: cat.color || '#64748b' }}
                        >
                          <DynamicIcon name={cat.icon || 'Tag'} size={13} />
                        </span>
                        <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate">
                          {cat.name}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {accounts.map((acc) => (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => {
                          hapticFeedback('medium');
                          onChangeAccount(acc.id);
                          setActivePicker(null);
                        }}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-blue-400 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 text-right transition-all cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-white shrink-0"
                            style={{ backgroundColor: acc.color || '#3b82f6' }}
                          >
                            <Wallet size={14} />
                          </span>
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                            {acc.name}
                          </span>
                        </div>
                        <span
                          dir="ltr"
                          className="text-[11px] font-mono tabular-nums font-bold text-slate-500 dark:text-slate-400 shrink-0"
                        >
                          {formatCurrency(acc.balance, currency)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Main Floating Bar */}
          <div className="bg-slate-900/95 text-white shadow-2xl border border-slate-700/80 backdrop-blur-xl rounded-2xl p-2.5 sm:px-3.5 sm:py-3 space-y-2 sm:space-y-0 sm:flex sm:items-center sm:justify-between gap-2">
            <div className="flex items-center justify-between sm:justify-start gap-2.5 px-1">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-emerald-500 text-white">
                  <Check size={14} />
                </span>
                <div className="leading-tight">
                  <p className="text-xs font-black">
                    <span dir="ltr" className="font-mono tabular-nums text-emerald-400">{selectedCount}</span> محدد
                  </p>
                  <p dir="ltr" className="text-[10px] font-mono tabular-nums text-slate-400 text-right">
                    {formatCurrency(selectedTotalAmount, currency)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  hapticFeedback('light');
                  onClearSelection();
                }}
                className="sm:hidden px-2 py-1 rounded-lg text-[11px] font-bold text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                إلغاء
              </button>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-1.5 flex-wrap">
              <button
                type="button"
                disabled={selectedExpensesCount === 0}
                onClick={() => togglePicker('category')}
                title={selectedExpensesCount === 0 ? 'اختر مصاريف لتغيير الفئة' : 'تغيير الفئة'}
                className={cn(
                  'px-2.5 py-2 rounded-xl text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed',
                  activePicker === 'category'
                    ? 'bg-emerald-500 text-white'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                )}
              >
                <Tag size={13} />
                <span>الفئة</span>
              </button>

              <button
                type="button"
                disabled={accounts.length === 0}
                onClick={() => togglePicker('account')}
                className={cn(
                  'px-2.5 py-2 rounded-xl text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed',
                  activePicker === 'account'
                    ? 'bg-blue-500 text-white'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                )}
              >
                <Wallet size={13} />
                <span>الحساب</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  hapticFeedback('light');
                  onExportSelected();
                }}
                className="px-2.5 py-2 rounded-xl text-[11px] font-bold bg-slate-800 hover:bg-slate-700 text-slate-100 transition-all flex items-center gap-1 cursor-pointer"
              >
                <Download size={13} />
                <span>CSV</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  hapticFeedback('medium');
                  onDeleteSelected();
                }}
                className="px-2.5 py-2 rounded-xl text-[11px] font-bold bg-rose-500 hover:bg-rose-600 text-white shadow-sm shadow-rose-500/20 transition-all flex items-center gap-1 cursor-pointer"
              >
                <Trash size={13} />
                <span>حذف</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  hapticFeedback('light');
                  onClearSelection();
                }}
                className="hidden sm:inline-flex p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="إلغاء التحديد"
              >
                <X size={15} />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
