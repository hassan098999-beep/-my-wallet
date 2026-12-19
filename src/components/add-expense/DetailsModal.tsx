import React from 'react';
import { motion } from 'motion/react';
import { ChevronRight, Calendar, Target, AlignLeft, Layers } from 'lucide-react';
import { cn, hapticFeedback } from '../../utils';
import { PaymentMethod, Goal } from '../../types';
import { AddExpenseSubView, TransactionType } from './utils';

interface DetailsModalProps {
  type: TransactionType;
  date: string;
  setDate: (d: string) => void;
  goals: Goal[];
  goalId: string;
  setGoalId: (id: string) => void;
  note: string;
  setNote: (n: string) => void;
  paymentMethod: PaymentMethod;
  setPaymentMethod: (pm: PaymentMethod) => void;
  setActiveView: (view: AddExpenseSubView) => void;
}

export const DetailsModal: React.FC<DetailsModalProps> = ({
  type,
  date,
  setDate,
  goals,
  goalId,
  setGoalId,
  note,
  setNote,
  paymentMethod,
  setPaymentMethod,
  setActiveView,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, x: -24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -24 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className="absolute inset-0 bg-white dark:bg-surface-dark-0 z-20 flex flex-col font-tajawal"
    >
      <div className="flex items-center gap-2 px-4 py-3.5 border-b border-slate-200/80 dark:border-slate-800 shrink-0 pt-[calc(0.875rem+env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={() => {
            hapticFeedback('light');
            setActiveView('main');
          }}
          aria-label="العودة"
          className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <ChevronRight size={22} />
        </button>
        <h2 className="text-base md:text-lg font-black text-slate-900 dark:text-white">
          تفاصيل إضافية
        </h2>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-5 max-w-lg mx-auto w-full pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <Calendar size={15} /> التاريخ
          </label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="input-field font-mono tabular-nums"
          />
        </div>

        {type === 'income' && goals && goals.length > 0 && (
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <Target size={15} className="text-emerald-500" /> ربط بهدف ادخار (اختياري)
            </label>
            <select
              value={goalId}
              onChange={(e) => setGoalId(e.target.value)}
              className="input-field cursor-pointer"
            >
              <option value="">بدون ربط بهدف</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <AlignLeft size={15} /> ملاحظة
          </label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="أضف تفاصيل أو ملاحظة للعملية..."
            className="input-field min-h-[110px] resize-none"
          />
        </div>

        {type === 'expense' && (
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <Layers size={15} /> طريقة الدفع
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['cash', 'card', 'transfer'] as PaymentMethod[]).map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => {
                    hapticFeedback('light');
                    setPaymentMethod(method);
                  }}
                  className={cn(
                    'py-2.5 rounded-xl text-xs font-bold transition-all border cursor-pointer',
                    paymentMethod === method
                      ? 'bg-rose-600 border-rose-600 text-white shadow-sm'
                      : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                  )}
                >
                  {method === 'cash' ? 'نقداً' : method === 'card' ? 'بطاقة' : 'تحويل'}
                </button>
              ))}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            hapticFeedback('light');
            setActiveView('main');
          }}
          className="w-full py-3 rounded-xl font-black text-white bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-700 transition-colors text-sm cursor-pointer"
        >
          حفظ والعودة
        </button>
      </div>
    </motion.div>
  );
};
