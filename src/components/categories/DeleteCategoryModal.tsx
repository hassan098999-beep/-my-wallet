import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, Trash2, X, ArrowLeftRight } from 'lucide-react';
import { Category } from '../../types';
import { DynamicIcon } from '../DynamicIcon';

interface DeleteCategoryModalProps {
  isOpen: boolean;
  category: Category | null;
  remainingCategories: Category[];
  linkedExpenseCount: number;
  linkedRecurringCount: number;
  onClose: () => void;
  onConfirm: (categoryId: string, reassignToCategoryId?: string) => void;
}

export const DeleteCategoryModal: React.FC<DeleteCategoryModalProps> = ({
  isOpen,
  category,
  remainingCategories,
  linkedExpenseCount,
  linkedRecurringCount,
  onClose,
  onConfirm,
}) => {
  const [reassignId, setReassignId] = useState<string>('');
  const totalLinked = linkedExpenseCount + linkedRecurringCount;
  const isLastCategory = remainingCategories.length === 0;

  useEffect(() => {
    if (isOpen) {
      setReassignId(remainingCategories[0]?.id || '');
    }
  }, [isOpen, remainingCategories]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && category && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 font-tajawal"
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-category-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="relative z-10 w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xl p-6 space-y-5 text-right"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 border border-rose-200/60 dark:border-rose-800/50">
                  <AlertTriangle size={20} />
                </div>
                <div>
                  <h3 id="delete-category-title" className="text-base font-black text-slate-900 dark:text-white">
                    {isLastCategory ? 'لا يمكن حذف آخر فئة' : 'تأكيد حذف الفئة'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                    {isLastCategory
                      ? 'يجب أن يحتوي التطبيق على فئة مصاريف واحدة على الأقل.'
                      : 'تحقق من العمليات المرتبطة قبل المتابعة.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm"
                style={{ backgroundColor: category.color }}
              >
                <DynamicIcon name={category.icon || 'Circle'} size={18} animate={false} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-black text-slate-900 dark:text-white truncate">
                  {category.name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  {(category.subcategories?.length || 0) > 0
                    ? `${category.subcategories!.length} تصنيف فرعي`
                    : 'بدون تصنيفات فرعية'}
                </p>
              </div>
            </div>

            {!isLastCategory && totalLinked > 0 && (
              <div className="p-4 rounded-2xl bg-amber-50/80 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-800/50 space-y-3">
                <div className="flex items-start gap-2 text-xs font-bold text-amber-800 dark:text-amber-300 leading-relaxed">
                  <ArrowLeftRight size={15} className="shrink-0 mt-0.5" />
                  <span>
                    توجد{' '}
                    {linkedExpenseCount > 0 && `${linkedExpenseCount} عملية مصروف`}
                    {linkedExpenseCount > 0 && linkedRecurringCount > 0 && ' و'}
                    {linkedRecurringCount > 0 && `${linkedRecurringCount} التزام متكرر`} مرتبطة بهذه الفئة.
                    اختر الفئة البديلة لنقلها بأمان:
                  </span>
                </div>
                <select
                  value={reassignId}
                  onChange={(e) => setReassignId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-bold outline-none focus:ring-2 focus:ring-amber-500/30"
                >
                  {remainingCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {!isLastCategory && totalLinked === 0 && (
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 leading-relaxed">
                لا توجد أي مصاريف مرتبطة بهذه الفئة حالياً. سيتم حذفها مع تصنيفاتها الفرعية نهائياً.
              </p>
            )}

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-black transition-colors cursor-pointer"
              >
                {isLastCategory ? 'حسناً' : 'إلغاء'}
              </button>
              {!isLastCategory && (
                <button
                  type="button"
                  onClick={() => {
                    onConfirm(category.id, totalLinked > 0 ? reassignId : undefined);
                    onClose();
                  }}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black shadow-md shadow-rose-600/20 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Trash2 size={15} />
                  <span>{totalLinked > 0 ? 'نقل وحذف الفئة' : 'حذف الفئة'}</span>
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
