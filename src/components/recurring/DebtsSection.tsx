import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import toast from 'react-hot-toast';
import { format, parseISO } from 'date-fns';
import { ar } from 'date-fns/locale';
import {
  HandCoins,
  Plus,
  X,
  CheckCircle2,
  Circle,
  Trash2,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  Scale,
} from 'lucide-react';
import { useAppContext } from '../../store/AppContext';
import { DebtDirection } from '../../types';
import { cn, formatCurrency, hapticFeedback } from '../../utils';

interface DebtsSectionProps {
  isAdding?: boolean;
  setIsAdding?: (open: boolean) => void;
}

const DebtsSection: React.FC<DebtsSectionProps> = ({ isAdding: controlledOpen, setIsAdding: setControlledOpen }) => {
  const { debts = [], addDebt, toggleDebtPaid, deleteDebt, currency } = useAppContext();

  const [internalOpen, setInternalOpen] = useState(false);
  const isAdding = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setIsAdding = setControlledOpen || setInternalOpen;

  const [filter, setFilter] = useState<'all' | 'i_owe' | 'owed_to_me'>('all');
  const [personName, setPersonName] = useState('');
  const [direction, setDirection] = useState<DebtDirection>('i_owe');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');

  const stats = useMemo(() => {
    let totalIOwe = 0;
    let totalOwedToMe = 0;
    let activeCount = 0;

    for (const d of debts) {
      if (d.isSettled) continue;
      activeCount += 1;
      const val = Number(d.remainingAmount ?? d.totalAmount ?? 0);
      if (d.direction === 'owed_to_me') totalOwedToMe += val;
      else totalIOwe += val;
    }

    return {
      totalIOwe,
      totalOwedToMe,
      net: totalOwedToMe - totalIOwe,
      activeCount,
    };
  }, [debts]);

  const filteredDebts = useMemo(() => {
    return [...debts]
      .filter((d) => filter === 'all' || d.direction === filter)
      .sort((a, b) => {
        if (a.isSettled !== b.isSettled) return a.isSettled ? 1 : -1;
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      });
  }, [debts, filter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = personName.trim();
    const numericAmount = Number(amount);

    if (!trimmedName) {
      hapticFeedback('error');
      toast.error('الرجاء إدخال اسم الشخص أو الجهة');
      return;
    }
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      hapticFeedback('error');
      toast.error('الرجاء إدخال مبلغ صحيح');
      return;
    }

    hapticFeedback('success');
    await addDebt({
      personName: trimmedName,
      direction,
      totalAmount: numericAmount,
      remainingAmount: numericAmount,
      dueDate: dueDate || undefined,
      note: note.trim() || undefined,
      isSettled: false,
      createdAt: new Date().toISOString(),
      payments: [],
    });

    setPersonName('');
    setAmount('');
    setDueDate('');
    setNote('');
    setIsAdding(false);
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`هل تريد حذف سجل الدين الخاص بـ «${name}»؟`)) return;
    hapticFeedback('warning');
    await deleteDebt(id);
  };

  const formatDueDate = (dateStr?: string) => {
    if (!dateStr) return null;
    try {
      return format(parseISO(dateStr), 'dd MMMM yyyy', { locale: ar });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="space-y-5 font-tajawal text-right" dir="rtl">
      {/* 3 Summary Tiles */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 px-1">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-3xl p-5 shadow-xs flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <ArrowUpRight size={20} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">ديون عليّ (غير مسددة)</p>
            <h3 className="text-xl font-black text-rose-600 dark:text-rose-400 font-mono tabular-nums mt-0.5 text-right" dir="ltr">
              {formatCurrency(stats.totalIOwe, currency)}
            </h3>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-3xl p-5 shadow-xs flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <ArrowDownLeft size={20} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">مستحقات لي (غير محصّلة)</p>
            <h3 className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono tabular-nums mt-0.5 text-right" dir="ltr">
              {formatCurrency(stats.totalOwedToMe, currency)}
            </h3>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-3xl p-5 shadow-xs flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Scale size={20} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
              الصافي النشط ({stats.activeCount})
            </p>
            <h3
              className={cn(
                'text-xl font-black font-mono tabular-nums mt-0.5 text-right',
                stats.net >= 0 ? 'text-slate-900 dark:text-white' : 'text-rose-600 dark:text-rose-400'
              )}
              dir="ltr"
            >
              {stats.net > 0 ? '+' : ''}
              {formatCurrency(stats.net, currency)}
            </h3>
          </div>
        </div>
      </div>

      {/* Collapsible Add Form */}
      <AnimatePresence>
        {isAdding && (
          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-900/60 rounded-3xl p-5 md:p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-black text-slate-900 dark:text-white">تسجيل دين جديد</h3>
                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
                  aria-label="إغلاق النموذج"
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDirection('i_owe')}
                  className={cn(
                    'py-2.5 px-3 rounded-xl text-xs font-black border transition-all cursor-pointer flex items-center justify-center gap-1.5',
                    direction === 'i_owe'
                      ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  )}
                >
                  <ArrowUpRight size={15} />
                  <span>دين عليّ</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDirection('owed_to_me')}
                  className={cn(
                    'py-2.5 px-3 rounded-xl text-xs font-black border transition-all cursor-pointer flex items-center justify-center gap-1.5',
                    direction === 'owed_to_me'
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  )}
                >
                  <ArrowDownLeft size={15} />
                  <span>مستحق لي</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300">اسم الشخص أو الجهة</label>
                  <input
                    type="text"
                    value={personName}
                    onChange={(e) => setPersonName(e.target.value)}
                    placeholder="مثال: أحمد"
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300">المبلغ ({currency})</label>
                  <input
                    type="number"
                    step="0.001"
                    min="0.001"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.000"
                    dir="ltr"
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-black font-mono tabular-nums text-slate-900 dark:text-white outline-none focus:border-emerald-500 text-left"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300">تاريخ الاستحقاق (اختياري)</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300">ملاحظة (اختياري)</label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="سبب أو تفاصيل..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 shadow-xs cursor-pointer"
                >
                  <Plus size={15} />
                  <span>حفظ الدين</span>
                </button>
              </div>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Filter Pills */}
      <div className="flex items-center justify-between gap-3 flex-wrap px-1">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70">
          {(
            [
              { id: 'all', label: `الكل (${debts.length})` },
              { id: 'i_owe', label: `عليّ (${debts.filter((d) => d.direction === 'i_owe').length})` },
              { id: 'owed_to_me', label: `لي (${debts.filter((d) => d.direction === 'owed_to_me').length})` },
            ] as const
          ).map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => {
                hapticFeedback('light');
                setFilter(pill.id);
              }}
              className={cn(
                'px-3.5 py-2 rounded-lg text-xs font-black transition-all cursor-pointer',
                filter === pill.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              )}
            >
              {pill.label}
            </button>
          ))}
        </div>

        {controlledOpen === undefined && (
          <button
            type="button"
            onClick={() => setIsAdding(!isAdding)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
          >
            <Plus size={15} />
            <span>إضافة دين</span>
          </button>
        )}
      </div>

      {/* Debts List */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/70 dark:border-slate-800 p-4 md:p-5 shadow-xs">
        {filteredDebts.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
              <HandCoins size={22} />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-black text-slate-800 dark:text-white">لا توجد ديون مسجلة</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                {filter === 'all'
                  ? 'أضف أي مبلغ مستحق لك أو عليك لمتابعة سداده بسهولة.'
                  : 'لا توجد سجلات مطابقة لهذا التصنيف.'}
              </p>
            </div>
            {filter === 'all' && !isAdding && (
              <button
                type="button"
                onClick={() => setIsAdding(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
              >
                <Plus size={14} />
                <span>تسجيل أول دين</span>
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredDebts.map((debt) => {
              const isOwedToMe = debt.direction === 'owed_to_me';
              const displayAmount = Number(debt.remainingAmount ?? debt.totalAmount ?? 0);
              const dueLabel = formatDueDate(debt.dueDate);

              return (
                <div
                  key={debt.id}
                  className={cn(
                    'p-4 rounded-2xl border flex items-center justify-between gap-3 transition-all',
                    debt.isSettled
                      ? 'bg-slate-50/70 dark:bg-slate-900/40 border-slate-200/60 dark:border-slate-800/60 opacity-70'
                      : 'bg-white dark:bg-slate-950/40 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  )}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => {
                        hapticFeedback('medium');
                        toggleDebtPaid(debt.id);
                      }}
                      aria-label={debt.isSettled ? 'إعادة فتح الدين' : 'تحديد كمسدد'}
                      title={debt.isSettled ? 'إعادة فتح' : 'تحديد كمسدد'}
                      className={cn(
                        'mt-0.5 p-1 rounded-full transition-colors cursor-pointer shrink-0',
                        debt.isSettled
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-300 dark:text-slate-600 hover:text-emerald-500'
                      )}
                    >
                      {debt.isSettled ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                    </button>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p
                          className={cn(
                            'text-sm font-black truncate',
                            debt.isSettled
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-white'
                          )}
                        >
                          {debt.personName}
                        </p>
                        <span
                          className={cn(
                            'text-[10px] font-black px-2 py-0.5 rounded-md',
                            debt.isSettled
                              ? 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                              : isOwedToMe
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                              : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                          )}
                        >
                          {debt.isSettled ? 'تم السداد' : isOwedToMe ? 'مستحق لي' : 'دين عليّ'}
                        </span>
                      </div>

                      {(debt.note || dueLabel) && (
                        <div className="flex items-center gap-3 flex-wrap text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {dueLabel && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar size={11} />
                              <span>{dueLabel}</span>
                            </span>
                          )}
                          {debt.note && <span className="truncate">{debt.note}</span>}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={cn(
                        'text-sm md:text-base font-black font-mono tabular-nums',
                        debt.isSettled
                          ? 'text-slate-400 dark:text-slate-500 line-through'
                          : isOwedToMe
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      )}
                      dir="ltr"
                    >
                      {formatCurrency(displayAmount, currency)}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleDelete(debt.id, debt.personName)}
                      aria-label={`حذف دين ${debt.personName}`}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default DebtsSection;
