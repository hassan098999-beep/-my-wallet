import React, { useState, useMemo, useEffect } from 'react';
import { motion } from 'motion/react';
import { Check, RotateCcw, Calendar, Tag, FileText, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { Account, Category, PaymentMethod } from '../../types';
import { cn, formatCurrency, hapticFeedback } from '../../utils';

interface ReconcileAccountDrawerProps {
  account: Account;
  categories: Category[];
  currency: string;
  onConfirm: (
    accountId: string,
    actualBalance: number,
    note: string,
    options: {
      date: string;
      categoryId?: string;
      paymentMethod?: PaymentMethod;
      logAdjustment: boolean;
    }
  ) => Promise<void>;
  onCancel: () => void;
}

const DEFICIT_REASONS = ['فارق جرد', 'مصروف غير مسجل', 'عمولة بنكية', 'فكة مفقودة'];
const SURPLUS_REASONS = ['فارق جرد', 'استرجاع مبلغ', 'دخل غير مسجل', 'فائدة بنكية'];
const DELTA_STEPS = [-10, -5, -1, 1, 5, 10];

const round3 = (n: number) => Math.round(n * 1000) / 1000;

export const ReconcileAccountDrawer: React.FC<ReconcileAccountDrawerProps> = ({
  account,
  categories,
  currency,
  onConfirm,
  onCancel,
}) => {
  const defaultExpenseCategory = useMemo(() => {
    return (
      categories.find((c) => c.name.includes('أخرى') || c.name.includes('متفرقات')) ||
      categories.find((c) => c.type !== 'saving') ||
      categories[0]
    );
  }, [categories]);

  const [actualInput, setActualInput] = useState<string>(() => round3(account.balance).toString());
  const [note, setNote] = useState('');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(() => defaultExpenseCategory?.id || '');
  const [logAdjustment, setLogAdjustment] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!selectedCategoryId && defaultExpenseCategory?.id) {
      setSelectedCategoryId(defaultExpenseCategory.id);
    }
  }, [defaultExpenseCategory, selectedCategoryId]);

  const parsedActual = parseFloat(actualInput);
  const hasValidActual = Number.isFinite(parsedActual);
  const actualBalance = hasValidActual ? round3(parsedActual) : round3(account.balance);
  const diff = hasValidActual ? round3(actualBalance - account.balance) : 0;
  const isMatched = hasValidActual && Math.abs(diff) < 0.0005;
  const isSurplus = diff > 0;
  const isDeficit = diff < 0;

  const reasonChips = isSurplus ? SURPLUS_REASONS : DEFICIT_REASONS;

  const applyDelta = (delta: number) => {
    hapticFeedback('light');
    const base = hasValidActual ? parsedActual : account.balance;
    setActualInput(round3(base + delta).toString());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasValidActual || isSubmitting) return;
    setIsSubmitting(true);
    try {
      hapticFeedback('success');
      await onConfirm(account.id, actualBalance, note, {
        date: selectedDate,
        categoryId: isDeficit ? selectedCategoryId : undefined,
        logAdjustment,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.form
      onSubmit={handleSubmit}
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden"
    >
      <div className="pt-3 mt-1 border-t border-slate-100 dark:border-slate-800 space-y-3 text-right">
        {/* Comparison Summary Strip */}
        <div className="grid grid-cols-3 gap-2 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
          <div className="text-center">
            <span className="text-[10px] font-bold text-slate-400 block">المسجل</span>
            <span className="text-xs font-black font-mono tabular-nums text-slate-700 dark:text-slate-200" dir="ltr">
              {formatCurrency(account.balance, currency)}
            </span>
          </div>
          <div className="text-center border-x border-slate-200/70 dark:border-slate-700/70 px-1">
            <span className="text-[10px] font-bold text-slate-400 block">الفعلي</span>
            <span className="text-xs font-black font-mono tabular-nums text-slate-900 dark:text-white" dir="ltr">
              {hasValidActual ? formatCurrency(actualBalance, currency) : '—'}
            </span>
          </div>
          <div className="text-center">
            <span className="text-[10px] font-bold text-slate-400 block">الفرق</span>
            <span
              dir="ltr"
              className={cn(
                'inline-flex items-center justify-center gap-0.5 text-xs font-black font-mono tabular-nums',
                isMatched
                  ? 'text-slate-500'
                  : isSurplus
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              )}
            >
              {isSurplus && <ArrowUpRight size={11} />}
              {isDeficit && <ArrowDownRight size={11} />}
              {isMatched ? '0.000' : formatCurrency(Math.abs(diff), currency)}
            </span>
          </div>
        </div>

        {/* Actual Balance Input + Quick Helpers */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-[11px] font-black text-slate-700 dark:text-slate-200">
              الرصيد الفعلي الموجود حالياً ({currency})
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  hapticFeedback('light');
                  setActualInput('0');
                }}
                className="px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-[10px] font-bold cursor-pointer"
              >
                تصفير 0
              </button>
              <button
                type="button"
                onClick={() => {
                  hapticFeedback('light');
                  setActualInput(round3(account.balance).toString());
                }}
                className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-[10px] font-bold cursor-pointer"
              >
                <RotateCcw size={10} />
                <span>المسجل</span>
              </button>
            </div>
          </div>

          <input
            type="number"
            step="0.001"
            dir="ltr"
            value={actualInput}
            onChange={(e) => setActualInput(e.target.value)}
            placeholder="0.000"
            className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-base font-black font-mono tabular-nums text-center text-slate-900 dark:text-white outline-none focus:border-emerald-500 transition-colors"
          />

          {/* Stepper Chips */}
          <div className="flex flex-wrap gap-1 justify-center">
            {DELTA_STEPS.map((step) => (
              <button
                key={step}
                type="button"
                onClick={() => applyDelta(step)}
                dir="ltr"
                className={cn(
                  'px-2.5 py-1 rounded-lg text-[10px] font-black font-mono border transition-colors cursor-pointer active:scale-95',
                  step > 0
                    ? 'bg-emerald-50/70 hover:bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/60'
                    : 'bg-rose-50/70 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200/70 dark:border-rose-800/60'
                )}
              >
                {step > 0 ? `+${step}` : step}
              </button>
            ))}
          </div>
        </div>

        {/* Adjustment Logging Toggle */}
        {!isMatched && (
          <>
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
              <div className="min-w-0">
                <span className="text-[11px] font-black text-slate-800 dark:text-slate-200 block">
                  تسجيل الفرق في سجل العمليات
                </span>
                <span className="text-[10px] text-slate-400 font-semibold block">
                  {logAdjustment
                    ? isSurplus
                      ? 'سيُسجّل كدخل تسوية لتطابق التقارير'
                      : 'سيُسجّل كمصروف تسوية لتطابق التقارير'
                    : 'سيُحدّث رصيد الحساب فقط دون عملية'}
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={logAdjustment}
                aria-label="تسجيل الفرق في سجل العمليات"
                onClick={() => {
                  hapticFeedback('light');
                  setLogAdjustment((prev) => !prev);
                }}
                className={cn(
                  'relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer shrink-0',
                  logAdjustment ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
                )}
              >
                <span
                  className={cn(
                    'inline-block h-4.5 w-4.5 rounded-full bg-white shadow-xs transition-transform',
                    logAdjustment ? '-translate-x-5.5' : '-translate-x-1'
                  )}
                />
              </button>
            </div>

            {logAdjustment && (
              <div className="space-y-2.5">
                {/* Quick Reason Chips */}
                <div className="flex flex-wrap gap-1.5">
                  {reasonChips.map((chip) => {
                    const active = note === chip;
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => {
                          hapticFeedback('light');
                          setNote(active ? '' : chip);
                        }}
                        className={cn(
                          'px-2.5 py-1 rounded-xl text-[10px] font-black border transition-colors cursor-pointer',
                          active
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-slate-700'
                        )}
                      >
                        {chip}
                      </button>
                    );
                  })}
                </div>

                {/* Date & Category (Deficit) */}
                <div className={cn('grid gap-2', isDeficit ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1')}>
                  <div className="relative">
                    <Calendar
                      size={13}
                      className="text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    />
                    <input
                      type="date"
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      className="w-full pr-8 pl-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-bold font-mono outline-none focus:border-emerald-500"
                    />
                  </div>

                  {isDeficit && (
                    <div className="relative">
                      <Tag
                        size={13}
                        className="text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      />
                      <select
                        value={selectedCategoryId}
                        onChange={(e) => setSelectedCategoryId(e.target.value)}
                        className="w-full pr-8 pl-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-bold outline-none focus:border-emerald-500"
                      >
                        {categories
                          .filter((c) => c.type !== 'saving')
                          .map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.name}
                            </option>
                          ))}
                      </select>
                    </div>
                  )}
                </div>

                {/* Optional Note */}
                <div className="relative">
                  <FileText
                    size={13}
                    className="text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  />
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="سبب التسوية أو ملاحظة إضافية (اختياري)..."
                    className="w-full pr-8 pl-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            )}
          </>
        )}

        {/* Submit / Cancel Buttons */}
        <div className="flex items-center gap-2 pt-0.5">
          <button
            type="submit"
            disabled={!hasValidActual || isSubmitting}
            className={cn(
              'flex-1 py-2.5 px-3 rounded-xl text-xs font-black inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-40',
              isMatched
                ? 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                : isSurplus
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs'
                : 'bg-rose-600 hover:bg-rose-500 text-white shadow-xs'
            )}
          >
            <Check size={14} />
            <span>
              {isMatched
                ? 'الرصيد مطابق تماماً'
                : logAdjustment
                ? isSurplus
                  ? `اعتماد وتسجيل دخل (+${formatCurrency(diff, currency)})`
                  : `اعتماد وتسجيل مصروف (-${formatCurrency(Math.abs(diff), currency)})`
                : 'تحديث الرصيد فقط'}
            </span>
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold cursor-pointer"
          >
            إلغاء
          </button>
        </div>
      </div>
    </motion.form>
  );
};

export default ReconcileAccountDrawer;
