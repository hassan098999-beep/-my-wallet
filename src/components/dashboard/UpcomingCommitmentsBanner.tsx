import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, Zap, CheckCircle2, Wallet, Loader2 } from 'lucide-react';
import { parseISO, isValid, format, differenceInCalendarDays } from 'date-fns';
import { ar } from 'date-fns/locale';
import { Link } from 'react-router-dom';
import { useAppContext } from '../../store/AppContext';
import { formatCurrency, cn, hapticFeedback } from '../../utils';
import toast from 'react-hot-toast';

export const UpcomingCommitmentsBanner: React.FC = () => {
  const { recurringExpenses, categories, currency, accounts, payRecurringExpenseNow } = useAppContext();
  const [payingExpenseId, setPayingExpenseId] = useState<string | null>(null);
  const [isOneTapPaying, setIsOneTapPaying] = useState(false);
  const [selectedAccountId, setSelectedAccountId] = useState<string>(accounts[0]?.id || 'cash');

  const today = new Date();

  // Find bills due in <= 5 days or overdue
  const urgentBills = (recurringExpenses || [])
    .map((exp) => {
      if (!exp || typeof exp.nextDate !== 'string' || !exp.nextDate) return null;
      const dueDate = parseISO(exp.nextDate);
      if (!isValid(dueDate)) return null;
      const daysUntil = differenceInCalendarDays(dueDate, today);
      return { exp, dueDate, daysUntil };
    })
    .filter((item): item is { exp: (typeof recurringExpenses)[number]; dueDate: Date; daysUntil: number } => item !== null && item.daysUntil <= 5)
    .sort((a, b) => a.daysUntil - b.daysUntil);

  if (urgentBills.length === 0) return null;

  const topUrgent = urgentBills[0];
  const { exp, dueDate, daysUntil } = topUrgent;
  const category = categories.find((c) => c.id === exp.categoryId);
  const defaultAccount =
    accounts.find((a) => a.id === exp.accountId) || accounts[0];

  const isOverdue = daysUntil < 0;
  const isToday = daysUntil === 0;

  // True 1-tap pay using the bill's linked/default account
  const handleOneTapPay = async () => {
    if (isOneTapPaying) return;
    const targetAccountId = defaultAccount?.id || accounts[0]?.id || 'cash';
    setIsOneTapPaying(true);
    hapticFeedback('success');
    try {
      await payRecurringExpenseNow(exp.id, targetAccountId);
    } catch {
      toast.error('فشل تأكيد الدفع');
    } finally {
      setIsOneTapPaying(false);
    }
  };

  const handleOpenAccountPicker = () => {
    hapticFeedback('light');
    setSelectedAccountId(defaultAccount?.id || accounts[0]?.id || 'cash');
    setPayingExpenseId(exp.id);
  };

  const handleConfirmCustomPay = async () => {
    if (isOneTapPaying) return;
    setIsOneTapPaying(true);
    hapticFeedback('success');
    try {
      await payRecurringExpenseNow(exp.id, selectedAccountId);
      setPayingExpenseId(null);
    } catch {
      toast.error('فشل تأكيد الدفع');
    } finally {
      setIsOneTapPaying(false);
    }
  };

  return (
    <div className="w-full font-tajawal" dir="rtl">
      <div
        className={cn(
          'rounded-2xl sm:rounded-3xl p-3.5 md:p-5 border shadow-xs transition-all flex flex-col md:flex-row items-start md:items-center justify-between gap-3 md:gap-4',
          isToday || isOverdue
            ? 'bg-rose-50/90 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50'
            : 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/50'
        )}
      >
        <div className="flex items-start sm:items-center gap-3 min-w-0 w-full md:w-auto">
          <div
            className={cn(
              'w-10 h-10 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-xs text-white',
              isToday || isOverdue ? 'bg-rose-600' : 'bg-amber-500'
            )}
          >
            {isToday ? <Zap size={19} /> : <AlertTriangle size={19} />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={cn(
                  'text-[10px] font-black px-2 py-0.5 rounded-md shrink-0',
                  isToday || isOverdue
                    ? 'bg-rose-200/90 text-rose-800 dark:bg-rose-900 dark:text-rose-200'
                    : 'bg-amber-200/90 text-amber-800 dark:bg-amber-900 dark:text-amber-200'
                )}
              >
                {isOverdue
                  ? `متأخرة بـ ${Math.abs(daysUntil)} يوم`
                  : isToday
                  ? 'مستحقة اليوم'
                  : `بعد ${daysUntil} أيام`}
              </span>
              <h4 className="text-xs md:text-sm font-black text-slate-900 dark:text-white truncate">
                {exp.note || category?.name || 'التزام دوري'}
              </h4>
            </div>
            <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>
                <span className="font-bold font-mono">
                  {format(dueDate, 'dd MMM', { locale: ar })}
                </span>
              </span>
              <span>•</span>
              <strong dir="ltr" className="font-mono text-slate-900 dark:text-white font-black">
                {formatCurrency(exp.amount, currency)}
              </strong>
              {defaultAccount && (
                <>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                    <Wallet size={11} />
                    <span>من {defaultAccount.name}</span>
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto justify-between md:justify-end">
          <Link
            to="/recurring"
            className="text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white px-2.5 py-2 rounded-xl transition-colors whitespace-nowrap"
          >
            الكل ({urgentBills.length})
          </Link>

          <div className="flex items-center gap-1.5">
            {accounts.length > 1 && (
              <button
                type="button"
                disabled={isOneTapPaying}
                onClick={handleOpenAccountPicker}
                title="تغيير حساب الخصم"
                aria-label="تغيير حساب الخصم"
                className="w-10 h-10 rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-white/85 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300 hover:border-emerald-400 hover:text-emerald-600 flex items-center justify-center transition-colors cursor-pointer shrink-0 disabled:opacity-50"
              >
                <Wallet size={16} />
              </button>
            )}
            <button
              type="button"
              disabled={isOneTapPaying}
              onClick={handleOneTapPay}
              className={cn(
                'h-10 px-4 rounded-xl text-xs font-black text-white shadow-xs flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 disabled:opacity-60 whitespace-nowrap',
                isToday || isOverdue
                  ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/25'
                  : 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/25'
              )}
            >
              {isOneTapPaying ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <CheckCircle2 size={14} />
              )}
              <span>تسديد بنقرة</span>
            </button>
          </div>
        </div>
      </div>

      {/* Optional account override modal */}
      <AnimatePresence>
        {payingExpenseId && (
          <div
            onClick={() => !isOneTapPaying && setPayingExpenseId(null)}
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 max-w-sm w-full shadow-2xl space-y-4"
            >
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                خصم الفاتورة من أي حساب؟
              </h3>
              <p className="text-xs text-slate-500">
                المبلغ:{' '}
                <strong dir="ltr" className="font-mono text-slate-800 dark:text-slate-200">
                  {formatCurrency(exp.amount, currency)}
                </strong>{' '}
                لـ {exp.note || category?.name}
              </p>

              <div className="space-y-2 max-h-56 overflow-y-auto custom-scrollbar">
                {accounts.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => setSelectedAccountId(acc.id)}
                    className={cn(
                      'w-full p-3 rounded-2xl border text-right flex justify-between items-center text-xs font-bold cursor-pointer transition-all',
                      selectedAccountId === acc.id
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    )}
                  >
                    <span>{acc.name}</span>
                    <span dir="ltr" className="font-mono text-slate-500">
                      {formatCurrency(acc.balance, currency)}
                    </span>
                  </button>
                ))}
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  disabled={isOneTapPaying}
                  onClick={() => setPayingExpenseId(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={isOneTapPaying}
                  onClick={handleConfirmCustomPay}
                  className="flex-[2] py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md shadow-emerald-600/20 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {isOneTapPaying && <Loader2 size={14} className="animate-spin" />}
                  <span>تأكيد الخصم والدفع</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
