import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import toast from 'react-hot-toast';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';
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
  AlertTriangle,
  Clock,
  Banknote,
  History,
} from 'lucide-react';
import { useAppContext } from '../../store/AppContext';
import { Debt, DebtDirection } from '../../types';
import { cn, formatCurrency, hapticFeedback } from '../../utils';

interface DebtsSectionProps {
  isAdding?: boolean;
  setIsAdding?: (open: boolean) => void;
}

function getDueMeta(debt: Debt): { label: string; severity: 'overdue' | 'soon' | 'normal' } | null {
  if (!debt.dueDate || debt.isSettled) return null;
  try {
    const due = parseISO(debt.dueDate);
    const diff = differenceInCalendarDays(due, new Date());
    if (diff < 0) return { label: `متأخر ${Math.abs(diff)} يوم`, severity: 'overdue' };
    if (diff === 0) return { label: 'يستحق اليوم', severity: 'overdue' };
    if (diff <= 7) return { label: `خلال ${diff} أيام`, severity: 'soon' };
    return { label: format(due, 'dd MMM yyyy', { locale: ar }), severity: 'normal' };
  } catch {
    return { label: debt.dueDate, severity: 'normal' };
  }
}

const DebtsSection: React.FC<DebtsSectionProps> = ({
  isAdding: controlledOpen,
  setIsAdding: setControlledOpen,
}) => {
  const {
    debts = [],
    accounts = [],
    addDebt,
    addDebtPayment,
    toggleDebtPaid,
    deleteDebt,
    currency,
  } = useAppContext();

  const [internalOpen, setInternalOpen] = useState(false);
  const isAdding = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setIsAdding = setControlledOpen || setInternalOpen;

  const [filter, setFilter] = useState<'all' | 'i_owe' | 'owed_to_me'>('all');
  const [personName, setPersonName] = useState('');
  const [direction, setDirection] = useState<DebtDirection>('i_owe');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');

  // Quick partial payment state
  const [payingDebtId, setPayingDebtId] = useState<string | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentAccountId, setPaymentAccountId] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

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

  const dueAlerts = useMemo(() => {
    const overdue: Debt[] = [];
    const soon: Debt[] = [];
    for (const d of debts) {
      const meta = getDueMeta(d);
      if (!meta) continue;
      if (meta.severity === 'overdue') overdue.push(d);
      else if (meta.severity === 'soon') soon.push(d);
    }
    return { overdue, soon };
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

  const openPartialPayment = (debt: Debt) => {
    if (payingDebtId === debt.id) {
      setPayingDebtId(null);
      return;
    }
    hapticFeedback('light');
    const rem = Number(debt.remainingAmount ?? debt.totalAmount ?? 0);
    setPayingDebtId(debt.id);
    setPaymentAmount(rem > 0 ? rem.toFixed(3).replace(/\.?0+$/, '') : '');
    setPaymentAccountId(debt.accountId || '');
    setPaymentNote('');
  };

  const handleRecordPayment = async (debt: Debt) => {
    const val = parseFloat(paymentAmount);
    if (isNaN(val) || val <= 0) {
      toast.error('أدخل مبلغ دفعة صحيح');
      return;
    }
    hapticFeedback('success');
    await addDebtPayment(debt.id, val, paymentNote, paymentAccountId || undefined);
    setPayingDebtId(null);
    setPaymentAmount('');
    setPaymentNote('');
  };

  const handleDelete = async (id: string) => {
    hapticFeedback('warning');
    await deleteDebt(id);
  };

  return (
    <div className="space-y-4 font-tajawal text-right" dir="rtl">
      {/* Due Date Alerts Banner */}
      {(dueAlerts.overdue.length > 0 || dueAlerts.soon.length > 0) && (
        <div
          className={cn(
            'rounded-2xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5',
            dueAlerts.overdue.length > 0
              ? 'bg-rose-50/90 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50'
              : 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/50'
          )}
        >
          <div className="flex items-start gap-2.5">
            {dueAlerts.overdue.length > 0 ? (
              <AlertTriangle size={18} className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            ) : (
              <Clock size={18} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            )}
            <div className="space-y-0.5">
              <p
                className={cn(
                  'text-xs font-black',
                  dueAlerts.overdue.length > 0
                    ? 'text-rose-700 dark:text-rose-300'
                    : 'text-amber-800 dark:text-amber-300'
                )}
              >
                {dueAlerts.overdue.length > 0
                  ? `لديك ${dueAlerts.overdue.length} ${dueAlerts.overdue.length === 1 ? 'دين مستحق أو متأخر' : 'ديون مستحقة أو متأخرة'}`
                  : `لديك ${dueAlerts.soon.length} ${dueAlerts.soon.length === 1 ? 'دين يستحق خلال 7 أيام' : 'ديون تستحق خلال 7 أيام'}`}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                {[...dueAlerts.overdue, ...dueAlerts.soon]
                  .slice(0, 3)
                  .map((d) => `${d.personName} (${formatCurrency(d.remainingAmount ?? d.totalAmount, currency)})`)
                  .join(' • ')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openPartialPayment(dueAlerts.overdue[0] || dueAlerts.soon[0])}
            className={cn(
              'px-3 py-1.5 rounded-xl text-xs font-black text-white shrink-0 cursor-pointer transition-colors',
              dueAlerts.overdue.length > 0
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-amber-600 hover:bg-amber-700'
            )}
          >
            سداد سريع
          </button>
        </div>
      )}

      {/* 3 Summary Tiles */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 px-0.5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-3xl p-4 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <ArrowUpRight size={19} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">ديون عليّ (غير مسددة)</p>
            <h3 className="text-lg font-black text-rose-600 dark:text-rose-400 font-mono tabular-nums mt-0.5 text-right" dir="ltr">
              {formatCurrency(stats.totalIOwe, currency)}
            </h3>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-3xl p-4 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <ArrowDownLeft size={19} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">مستحقات لي (غير محصّلة)</p>
            <h3 className="text-lg font-black text-emerald-600 dark:text-emerald-400 font-mono tabular-nums mt-0.5 text-right" dir="ltr">
              {formatCurrency(stats.totalOwedToMe, currency)}
            </h3>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-3xl p-4 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Scale size={19} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
              الصافي النشط ({stats.activeCount})
            </p>
            <h3
              className={cn(
                'text-lg font-black font-mono tabular-nums mt-0.5 text-right',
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
            <div className="bg-white dark:bg-slate-900 border border-primary-200/80 dark:border-primary-900/60 rounded-3xl p-4 sm:p-6 shadow-sm space-y-4">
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
                      ? 'bg-primary-600 text-white border-primary-600 shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  )}
                >
                  <ArrowDownLeft size={15} />
                  <span>مستحق لي</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300">اسم الشخص أو الجهة</label>
                  <input
                    type="text"
                    value={personName}
                    onChange={(e) => setPersonName(e.target.value)}
                    placeholder="مثال: أحمد"
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-primary-500"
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
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-black font-mono tabular-nums text-slate-900 dark:text-white outline-none focus:border-primary-500 text-left"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300">تاريخ الاستحقاق (اختياري)</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-primary-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300">ملاحظة (اختياري)</label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="سبب أو تفاصيل..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-primary-500"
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
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-black text-white bg-primary-600 hover:bg-primary-700 shadow-xs cursor-pointer"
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
      <div className="flex items-center justify-between gap-3 flex-wrap px-0.5">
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
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-black cursor-pointer"
          >
            <Plus size={15} />
            <span>إضافة دين</span>
          </button>
        )}
      </div>

      {/* Debts List */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/70 dark:border-slate-800 p-3.5 sm:p-5 shadow-xs">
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
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-black cursor-pointer"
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
              const total = Number(debt.totalAmount || 0);
              const remaining = debt.isSettled ? 0 : Number(debt.remainingAmount ?? total);
              const paidSoFar = Math.max(0, total - remaining);
              const paidPct = total > 0 ? Math.min(100, Math.round((paidSoFar / total) * 100)) : 0;
              const dueMeta = getDueMeta(debt);
              const isPaying = payingDebtId === debt.id;
              const isHistoryOpen = expandedHistoryId === debt.id;

              return (
                <div
                  key={debt.id}
                  className={cn(
                    'p-3.5 sm:p-4 rounded-2xl border transition-all space-y-2.5',
                    debt.isSettled
                      ? 'bg-slate-50/70 dark:bg-slate-900/40 border-slate-200/60 dark:border-slate-800/60 opacity-75'
                      : dueMeta?.severity === 'overdue'
                      ? 'bg-rose-50/40 dark:bg-rose-950/15 border-rose-200/80 dark:border-rose-900/50'
                      : 'bg-white dark:bg-slate-950/40 border-slate-200/80 dark:border-slate-800'
                  )}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => {
                          hapticFeedback('medium');
                          toggleDebtPaid(debt.id);
                        }}
                        aria-label={debt.isSettled ? 'إعادة فتح الدين' : 'تحديد كمسدد'}
                        className={cn(
                          'mt-0.5 p-1 rounded-full transition-colors cursor-pointer shrink-0',
                          debt.isSettled
                            ? 'text-primary-600 dark:text-primary-400'
                            : 'text-slate-300 dark:text-slate-600 hover:text-primary-500'
                        )}
                      >
                        {debt.isSettled ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                      </button>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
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
                            {debt.isSettled ? 'مسدد' : isOwedToMe ? 'مستحق لي' : 'دين عليّ'}
                          </span>
                          {dueMeta && (
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md',
                                dueMeta.severity === 'overdue'
                                  ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                                  : dueMeta.severity === 'soon'
                                  ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                              )}
                            >
                              <Calendar size={10} />
                              <span>{dueMeta.label}</span>
                            </span>
                          )}
                        </div>

                        {debt.note && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {debt.note}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="text-left shrink-0">
                      <span
                        className={cn(
                          'text-sm sm:text-base font-black font-mono tabular-nums block',
                          debt.isSettled
                            ? 'text-slate-400 dark:text-slate-500 line-through'
                            : isOwedToMe
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        )}
                        dir="ltr"
                      >
                        {formatCurrency(remaining, currency)}
                      </span>
                      {paidSoFar > 0 && !debt.isSettled && (
                        <span dir="ltr" className="text-[10px] font-mono text-slate-400 block">
                          من {formatCurrency(total, currency)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Progress bar if partially paid */}
                  {paidSoFar > 0 && !debt.isSettled && (
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={cn('h-full rounded-full', isOwedToMe ? 'bg-emerald-500' : 'bg-rose-500')}
                        style={{ width: `${paidPct}%` }}
                      />
                    </div>
                  )}

                  {/* Row Actions */}
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                    <div className="flex items-center gap-1.5">
                      {!debt.isSettled && (
                        <button
                          type="button"
                          onClick={() => openPartialPayment(debt)}
                          className={cn(
                            'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-black transition-colors cursor-pointer',
                            isPaying
                              ? 'bg-primary-600 text-white'
                              : 'bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 hover:bg-primary-100'
                          )}
                        >
                          <Banknote size={13} />
                          <span>تسجيل دفعة</span>
                        </button>
                      )}

                      {(debt.payments?.length || 0) > 0 && (
                        <button
                          type="button"
                          onClick={() => setExpandedHistoryId(isHistoryOpen ? null : debt.id)}
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-[11px] font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <History size={12} />
                          <span>{debt.payments.length} دفعات</span>
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDelete(debt.id)}
                      aria-label={`حذف دين ${debt.personName}`}
                      className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>

                  {/* Quick Partial Payment Inline Drawer */}
                  <AnimatePresence>
                    {isPaying && !debt.isSettled && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/70 space-y-2.5 mt-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {[
                              { label: '25%', val: Number((remaining * 0.25).toFixed(3)) },
                              { label: '50%', val: Number((remaining * 0.5).toFixed(3)) },
                              { label: 'المتبقي بالكامل', val: remaining },
                            ].map((chip) => (
                              <button
                                key={chip.label}
                                type="button"
                                onClick={() => setPaymentAmount(chip.val.toString())}
                                className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-black text-slate-700 dark:text-slate-200 hover:border-primary-400 cursor-pointer"
                              >
                                {chip.label}
                              </button>
                            ))}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              type="number"
                              step="0.001"
                              min="0.001"
                              max={remaining}
                              value={paymentAmount}
                              onChange={(e) => setPaymentAmount(e.target.value)}
                              placeholder={`المبلغ (${currency})`}
                              dir="ltr"
                              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-black font-mono text-left outline-none focus:border-primary-500"
                            />
                            <select
                              value={paymentAccountId}
                              onChange={(e) => setPaymentAccountId(e.target.value)}
                              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold outline-none focus:border-primary-500"
                            >
                              <option value="">بدون تعديل رصيد حساب</option>
                              {accounts.map((acc) => (
                                <option key={acc.id} value={acc.id}>
                                  {acc.name}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={paymentNote}
                              onChange={(e) => setPaymentNote(e.target.value)}
                              placeholder="ملاحظة (اختياري)"
                              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold outline-none focus:border-primary-500"
                            />
                          </div>

                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setPayingDebtId(null)}
                              className="px-3 py-1.5 rounded-xl text-[11px] font-bold text-slate-600 dark:text-slate-300 bg-slate-200/70 dark:bg-slate-800 cursor-pointer"
                            >
                              إلغاء
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRecordPayment(debt)}
                              className="px-4 py-1.5 rounded-xl text-[11px] font-black text-white bg-primary-600 hover:bg-primary-700 cursor-pointer"
                            >
                              تأكيد الدفعة
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Payment History */}
                  <AnimatePresence>
                    {isHistoryOpen && (debt.payments?.length || 0) > 0 && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="space-y-1.5 pt-2 border-t border-dashed border-slate-200 dark:border-slate-800">
                          {debt.payments.map((p) => (
                            <div
                              key={p.id}
                              className="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900"
                            >
                              <span className="text-slate-600 dark:text-slate-300 font-bold truncate">
                                {p.date} {p.note ? `• ${p.note}` : ''}
                              </span>
                              <span dir="ltr" className="font-mono font-black text-primary-600 dark:text-primary-400 shrink-0">
                                {formatCurrency(p.amount, currency)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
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
