import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Plus,
  Minus,
  Pencil,
  Check,
  X,
  ChevronLeft,
  History,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
} from 'lucide-react';
import { subMonths } from 'date-fns';
import toast from 'react-hot-toast';
import { useAppContext } from '../../store/AppContext';
import {
  cn,
  formatCurrency,
  getBudgetMonth,
  getBudgetRange,
  hapticFeedback,
  safeParseISO,
} from '../../utils';
import {
  DEFAULT_EMERGENCY_FUND_NAME,
  EMERGENCY_QUICK_AMOUNTS,
  buildEmergencyFundActivity,
  findEmergencyFundGoal,
  getEmergencyCoverageMonths,
  getEmergencyFundProgress,
  getSuggestedEmergencyTarget,
  roundAmount3,
} from '../../utils/emergencyFund';

interface EmergencyFundCardProps {
  compact?: boolean;
  hideBalances?: boolean;
  className?: string;
}

const MASK = '••••';

export const EmergencyFundCard: React.FC<EmergencyFundCardProps> = ({
  compact = false,
  hideBalances = false,
  className,
}) => {
  const {
    goals,
    expenses,
    income,
    accounts,
    categories,
    currency,
    firstDayOfMonth,
    addGoal,
    updateGoal,
    addExpense,
    addIncome,
    updateAccount,
  } = useAppContext();

  const emergencyGoal = useMemo(
    () => findEmergencyFundGoal(goals || []),
    [goals]
  );

  // Compute average monthly spending over last 3 months (for smart target & runway)
  const avgMonthlyExpense = useMemo(() => {
    const totals: number[] = [];
    const now = new Date();
    const firstDay = firstDayOfMonth || 1;
    const savingCatIds = new Set(
      (categories || []).filter((c) => c.type === 'saving').map((c) => c.id)
    );
    for (let i = 0; i < 3; i++) {
      const mKey = getBudgetMonth(subMonths(now, i), firstDay);
      const { start, end } = getBudgetRange(mKey, firstDay);
      const spent = (expenses || [])
        .filter(
          (e) =>
            !e.isTransfer &&
            !savingCatIds.has(e.categoryId) &&
            safeParseISO(e.date) >= start &&
            safeParseISO(e.date) <= end
        )
        .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
      if (spent > 0) totals.push(spent);
    }
    if (totals.length === 0) return 0;
    return totals.reduce((sum, v) => sum + v, 0) / totals.length;
  }, [expenses, categories, firstDayOfMonth]);

  const suggested3Months = useMemo(
    () => getSuggestedEmergencyTarget(avgMonthlyExpense, 3),
    [avgMonthlyExpense]
  );
  const suggested6Months = useMemo(
    () => getSuggestedEmergencyTarget(avgMonthlyExpense, 6),
    [avgMonthlyExpense]
  );

  // Setup state (when emergency fund does not exist yet)
  const [setupOpen, setSetupOpen] = useState(!compact);
  const [setupTarget, setSetupTarget] = useState<string>('');
  const [setupInitial, setSetupInitial] = useState<string>('');

  // Active card drawers
  const [activeDrawer, setActiveDrawer] = useState<
    'none' | 'deposit' | 'withdraw' | 'edit'
  >('none');
  const [amountInput, setAmountInput] = useState<string>('');
  const [noteInput, setNoteInput] = useState<string>('');
  const [targetInput, setTargetInput] = useState<string>('');
  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    () => accounts?.[0]?.id || ''
  );
  const [syncAccount, setSyncAccount] = useState<boolean>(true);
  const [isBusy, setIsBusy] = useState<boolean>(false);

  const effectiveAccountId = useMemo(() => {
    if (selectedAccountId && accounts.some((a) => a.id === selectedAccountId)) {
      return selectedAccountId;
    }
    return accounts?.[0]?.id || '';
  }, [selectedAccountId, accounts]);

  const savingCategoryId = useMemo(
    () =>
      categories.find((c) => c.type === 'saving')?.id ||
      categories[0]?.id ||
      'saving',
    [categories]
  );

  const recentActivity = useMemo(() => {
    if (!emergencyGoal || compact) return [];
    return buildEmergencyFundActivity(emergencyGoal.id, expenses, income, 4);
  }, [emergencyGoal, expenses, income, compact]);

  const fmt = (val: number) =>
    hideBalances ? MASK : formatCurrency(val, currency);

  const todayISO = () => new Date().toISOString().split('T')[0];

  const handleCreateFund = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetVal = parseFloat(setupTarget || String(suggested3Months));
    if (!Number.isFinite(targetVal) || targetVal <= 0) {
      toast.error('الرجاء إدخال مبلغ مستهدف صحيح');
      return;
    }
    const initialVal = Math.max(0, parseFloat(setupInitial) || 0);
    setIsBusy(true);
    try {
      hapticFeedback('success');
      await addGoal({
        name: DEFAULT_EMERGENCY_FUND_NAME,
        targetAmount: roundAmount3(targetVal),
        currentAmount: roundAmount3(initialVal),
        deadline: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
          .toISOString()
          .split('T')[0],
        isEmergencyFund: true,
        goalPriority: 'essential',
        color: '#0d9488',
        icon: 'ShieldCheck',
      });
      setSetupTarget('');
      setSetupInitial('');
      setSetupOpen(false);
    } catch {
      toast.error('تعذر إنشاء صندوق الطوارئ');
    } finally {
      setIsBusy(false);
    }
  };

  const applyDeposit = async (amount: number, note?: string) => {
    if (!emergencyGoal || isBusy) return;
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error('الرجاء إدخال مبلغ إيداع صحيح');
      return;
    }
    const cleanAmt = roundAmount3(amount);
    setIsBusy(true);
    try {
      hapticFeedback('success');
      const nextAmount = roundAmount3(
        (Number(emergencyGoal.currentAmount) || 0) + cleanAmt
      );
      await updateGoal(emergencyGoal.id, { currentAmount: nextAmount });

      const acc = accounts.find((a) => a.id === effectiveAccountId);
      await addExpense({
        amount: cleanAmt,
        categoryId: savingCategoryId,
        accountId: effectiveAccountId || undefined,
        goalId: emergencyGoal.id,
        date: todayISO(),
        note: note?.trim() || 'إيداع في صندوق الطوارئ',
        paymentMethod: acc?.type === 'bank' ? 'transfer' : 'cash',
        isTransfer: true,
      });

      if (syncAccount && acc) {
        await updateAccount(acc.id, {
          balance: roundAmount3((Number(acc.balance) || 0) - cleanAmt),
        });
      }

      const target = Math.max(1, Number(emergencyGoal.targetAmount) || 1);
      if (nextAmount >= target && (Number(emergencyGoal.currentAmount) || 0) < target) {
        toast.success('مبروك! وصلت للهدف الكامل في صندوق الطوارئ');
      } else {
        toast.success(`تمت إضافة ${formatCurrency(cleanAmt, currency)} لصندوق الطوارئ`);
      }

      setAmountInput('');
      setNoteInput('');
      setActiveDrawer('none');
    } catch {
      toast.error('حدث خطأ أثناء الإيداع');
    } finally {
      setIsBusy(false);
    }
  };

  const applyWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emergencyGoal || isBusy) return;
    const current = Math.max(0, Number(emergencyGoal.currentAmount) || 0);
    const amount = parseFloat(amountInput);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error('الرجاء إدخال مبلغ سحب صحيح');
      return;
    }
    if (amount > current) {
      toast.error('المبلغ أكبر من الرصيد المتوفر في الصندوق');
      return;
    }
    const cleanAmt = roundAmount3(amount);
    setIsBusy(true);
    try {
      hapticFeedback('warning');
      const nextAmount = roundAmount3(Math.max(0, current - cleanAmt));
      await updateGoal(emergencyGoal.id, { currentAmount: nextAmount });

      const acc = accounts.find((a) => a.id === effectiveAccountId);
      const cleanNote = noteInput.trim() || 'سحب طارئ من صندوق الطوارئ';
      await addIncome({
        source: cleanNote,
        amount: cleanAmt,
        accountId: effectiveAccountId || undefined,
        goalId: emergencyGoal.id,
        date: todayISO(),
        note: cleanNote,
        isTransfer: true,
        createdAt: new Date().toISOString(),
      });

      if (syncAccount && acc) {
        await updateAccount(acc.id, {
          balance: roundAmount3((Number(acc.balance) || 0) + cleanAmt),
        });
      }

      toast.success(`تم سحب ${formatCurrency(cleanAmt, currency)} من صندوق الطوارئ`);
      setAmountInput('');
      setNoteInput('');
      setActiveDrawer('none');
    } catch {
      toast.error('حدث خطأ أثناء السحب');
    } finally {
      setIsBusy(false);
    }
  };

  const handleSaveTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emergencyGoal || isBusy) return;
    const nextTarget = parseFloat(targetInput);
    if (!Number.isFinite(nextTarget) || nextTarget <= 0) {
      toast.error('الرجاء إدخال مبلغ مستهدف صحيح');
      return;
    }
    setIsBusy(true);
    try {
      hapticFeedback('light');
      await updateGoal(emergencyGoal.id, {
        targetAmount: roundAmount3(nextTarget),
        isEmergencyFund: true,
        goalPriority: 'essential',
      });
      toast.success('تم تحديث هدف صندوق الطوارئ');
      setActiveDrawer('none');
    } catch {
      toast.error('تعذر تحديث الهدف');
    } finally {
      setIsBusy(false);
    }
  };

  // --- Empty / Quick Setup View ---
  if (!emergencyGoal) {
    return (
      <section
        dir="rtl"
        className={cn(
          'bg-white dark:bg-slate-900 rounded-3xl border border-teal-200/80 dark:border-teal-900/50 shadow-xs text-right font-tajawal',
          compact ? 'p-4' : 'p-5 sm:p-6',
          className
        )}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-teal-600 text-white flex items-center justify-center shrink-0 shadow-xs shadow-teal-600/20">
              <ShieldCheck size={22} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                {DEFAULT_EMERGENCY_FUND_NAME}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                حدّد مبلغاً مستهدفاً وحط فيه شوية كل مرة باش تكون ديما محمي لأي طارئ.
              </p>
            </div>
          </div>

          {compact && !setupOpen && (
            <button
              type="button"
              onClick={() => {
                hapticFeedback('light');
                setSetupTarget(String(suggested3Months));
                setSetupOpen(true);
              }}
              className="px-4 py-2.5 min-h-[44px] rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black transition-colors cursor-pointer shrink-0"
            >
              إنشاء الصندوق
            </button>
          )}
        </div>

        <AnimatePresence initial={false}>
          {setupOpen && (
            <motion.form
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              onSubmit={handleCreateFund}
              className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3 overflow-hidden"
            >
              {/* Smart suggestion chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 ml-1">
                  {avgMonthlyExpense > 0 ? 'مقترح حسب مصاريفك:' : 'اختر مبلغاً سريعاً:'}
                </span>
                {[
                  {
                    label:
                      avgMonthlyExpense > 0
                        ? `3 أشهر (${formatCurrency(suggested3Months, currency)})`
                        : formatCurrency(1000, currency),
                    value: avgMonthlyExpense > 0 ? suggested3Months : 1000,
                  },
                  {
                    label:
                      avgMonthlyExpense > 0
                        ? `6 أشهر (${formatCurrency(suggested6Months, currency)})`
                        : formatCurrency(3000, currency),
                    value: avgMonthlyExpense > 0 ? suggested6Months : 3000,
                  },
                  {
                    label: formatCurrency(5000, currency),
                    value: 5000,
                  },
                ].map((chip) => {
                  const selected = Number(setupTarget) === chip.value;
                  return (
                    <button
                      key={`${chip.value}-${chip.label}`}
                      type="button"
                      onClick={() => {
                        hapticFeedback('light');
                        setSetupTarget(String(chip.value));
                      }}
                      className={cn(
                        'px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold border transition-colors cursor-pointer',
                        selected
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-teal-400'
                      )}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="number"
                  min="1"
                  step="any"
                  required
                  dir="ltr"
                  value={setupTarget}
                  onChange={(e) => setSetupTarget(e.target.value)}
                  placeholder={`المبلغ المستهدف (${currency})`}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold font-mono outline-none focus:ring-2 focus:ring-teal-500 text-left"
                />
                <input
                  type="number"
                  min="0"
                  step="any"
                  dir="ltr"
                  value={setupInitial}
                  onChange={(e) => setSetupInitial(e.target.value)}
                  placeholder={`رصيد حالي (اختياري)`}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold font-mono outline-none focus:ring-2 focus:ring-teal-500 text-left"
                />
                <div className="flex gap-1.5">
                  <button
                    type="submit"
                    disabled={isBusy}
                    className="flex-1 py-2.5 min-h-[44px] bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white rounded-xl text-xs font-black transition-colors cursor-pointer"
                  >
                    ابدأ الآن
                  </button>
                  {compact && (
                    <button
                      type="button"
                      onClick={() => setSetupOpen(false)}
                      aria-label="إغلاق"
                      className="px-3 py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-500 rounded-xl text-xs font-bold cursor-pointer"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </section>
    );
  }

  // --- Active Emergency Fund View ---
  const { current, target, remaining, pct, isComplete } =
    getEmergencyFundProgress(emergencyGoal);
  const coverageMonths = getEmergencyCoverageMonths(current, avgMonthlyExpense);
  const barColor = isComplete
    ? 'bg-emerald-500'
    : pct >= 50
    ? 'bg-teal-500'
    : pct >= 25
    ? 'bg-amber-500'
    : 'bg-rose-500';

  return (
    <section
      dir="rtl"
      className={cn(
        'bg-white dark:bg-slate-900 rounded-3xl border shadow-xs text-right font-tajawal transition-colors',
        isComplete
          ? 'border-emerald-200 dark:border-emerald-900/50'
          : 'border-teal-200/80 dark:border-teal-900/50',
        compact ? 'p-4' : 'p-5 sm:p-6',
        className
      )}
    >
      {/* Header Row */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={cn(
              'w-10 h-10 sm:w-11 sm:h-11 rounded-2xl text-white flex items-center justify-center shrink-0 shadow-xs',
              isComplete ? 'bg-emerald-600' : 'bg-teal-600'
            )}
          >
            <ShieldCheck size={22} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                {emergencyGoal.name || DEFAULT_EMERGENCY_FUND_NAME}
              </h3>
              {isComplete ? (
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60">
                  مكتمل
                </span>
              ) : avgMonthlyExpense > 0 ? (
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200/70 dark:border-teal-800/60">
                  يغطي {coverageMonths} شهر
                </span>
              ) : null}
            </div>
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mt-0.5">
              {isComplete
                ? 'صندوقك جاهز بالكامل لأي ظرف طارئ.'
                : `المتبقي للهدف: ${fmt(remaining)}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              hapticFeedback('light');
              setTargetInput(String(target));
              setActiveDrawer(activeDrawer === 'edit' ? 'none' : 'edit');
            }}
            aria-label="تعديل الهدف المستهدف"
            title="تعديل الهدف"
            className="p-2 min-w-[36px] min-h-[36px] rounded-xl text-slate-500 hover:text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-950/40 transition-colors cursor-pointer flex items-center justify-center"
          >
            <Pencil size={15} />
          </button>

          {current > 0 && !compact && (
            <button
              type="button"
              onClick={() => {
                hapticFeedback('light');
                setAmountInput('');
                setNoteInput('');
                setActiveDrawer(activeDrawer === 'withdraw' ? 'none' : 'withdraw');
              }}
              aria-label="سحب طارئ"
              title="سحب عند الطوارئ"
              className="px-2.5 py-1.5 min-h-[36px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-600 dark:text-slate-300 hover:text-rose-600 text-[11px] font-extrabold transition-colors flex items-center gap-1 cursor-pointer"
            >
              <Minus size={13} />
              <span>سحب طارئ</span>
            </button>
          )}

          {compact && (
            <Link
              to="/savings"
              className="inline-flex items-center gap-0.5 text-[11px] font-extrabold text-teal-600 dark:text-teal-400 hover:underline px-1.5 py-1"
            >
              <span>التفاصيل</span>
              <ChevronLeft size={13} />
            </Link>
          )}
        </div>
      </div>

      {/* Balance + Progress Bar */}
      <div className="mt-4 space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-1.5">
            <span
              dir="ltr"
              className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-slate-900 dark:text-white"
            >
              {fmt(current)}
            </span>
            <span className="text-xs font-bold text-slate-400 dark:text-slate-500">
              / {fmt(target)}
            </span>
          </div>
          <span
            dir="ltr"
            className={cn(
              'text-xs font-black font-mono px-2 py-0.5 rounded-lg',
              isComplete
                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                : 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300'
            )}
          >
            {pct}%
          </span>
        </div>

        <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.45 }}
            className={cn('h-full rounded-full', barColor)}
          />
        </div>
      </div>

      {/* 1-Tap Quick Deposit Row */}
      <div className="mt-4 flex flex-wrap items-center gap-1.5 sm:gap-2">
        <span className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400 ml-0.5">
          حط شوية الآن:
        </span>
        <div dir="ltr" className="flex flex-wrap items-center gap-1.5 flex-1">
          {EMERGENCY_QUICK_AMOUNTS.map((amt) => (
            <button
              key={amt}
              type="button"
              disabled={isBusy}
              onClick={() => applyDeposit(amt, `إيداع سريع في صندوق الطوارئ (+${amt} ${currency})`)}
              className="px-3 py-2 min-h-[38px] rounded-xl bg-teal-50 dark:bg-teal-950/40 hover:bg-teal-600 hover:text-white text-teal-700 dark:text-teal-300 border border-teal-200/70 dark:border-teal-800/60 text-xs font-black font-mono tabular-nums transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              +{amt}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            hapticFeedback('light');
            setAmountInput('');
            setNoteInput('');
            setActiveDrawer(activeDrawer === 'deposit' ? 'none' : 'deposit');
          }}
          className="px-3 py-2 min-h-[38px] rounded-xl bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white text-xs font-black flex items-center gap-1 transition-colors cursor-pointer shrink-0"
        >
          <Plus size={14} />
          <span>مبلغ آخر</span>
        </button>
      </div>

      {/* Expandable Drawers */}
      <AnimatePresence initial={false}>
        {activeDrawer === 'deposit' && (
          <motion.form
            key="deposit"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={(e) => {
              e.preventDefault();
              applyDeposit(parseFloat(amountInput), noteInput);
            }}
            className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5 overflow-hidden"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="number"
                min="0.1"
                step="any"
                required
                dir="ltr"
                placeholder={`المبلغ (${currency})`}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold font-mono outline-none focus:ring-2 focus:ring-teal-500 text-left"
              />
              <input
                type="text"
                placeholder="ملاحظة (اختياري)"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500"
              />
              {accounts.length > 0 ? (
                <select
                  value={effectiveAccountId}
                  onChange={(e) => setSelectedAccountId(e.target.value)}
                  className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-teal-500"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({hideBalances ? MASK : formatCurrency(acc.balance, currency)})
                    </option>
                  ))}
                </select>
              ) : null}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              {accounts.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setSyncAccount((prev) => !prev)}
                  className="inline-flex items-center gap-2 text-[11px] font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  <span
                    className={cn(
                      'w-4 h-4 rounded flex items-center justify-center border transition-colors',
                      syncAccount
                        ? 'bg-teal-600 border-teal-600 text-white'
                        : 'border-slate-300 dark:border-slate-600 text-transparent'
                    )}
                  >
                    <Check size={11} />
                  </span>
                  <Wallet size={13} className="text-teal-600 dark:text-teal-400" />
                  <span>خصم المبلغ من رصيد الحساب المختار</span>
                </button>
              ) : (
                <span />
              )}

              <div className="flex gap-1.5">
                <button
                  type="submit"
                  disabled={isBusy}
                  className="px-4 py-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white rounded-xl text-xs font-black cursor-pointer"
                >
                  تأكيد الإيداع
                </button>
                <button
                  type="button"
                  onClick={() => setActiveDrawer('none')}
                  className="px-3 py-2 bg-slate-100 dark:bg-slate-800 text-slate-500 rounded-xl text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </div>
          </motion.form>
        )}

        {activeDrawer === 'withdraw' && (
          <motion.form
            key="withdraw"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={applyWithdraw}
            className="mt-4 pt-4 border-t border-rose-100 dark:border-rose-900/40 space-y-2.5 overflow-hidden"
          >
            <p className="text-xs font-black text-rose-600 dark:text-rose-400">
              سحب مبلغ عند الطوارئ (المتاح: {fmt(current)})
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="number"
                min="0.1"
                max={current}
                step="any"
                required
                dir="ltr"
                placeholder={`المبلغ (${currency})`}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-rose-200 dark:border-rose-800/60 bg-rose-50/40 dark:bg-rose-950/20 text-xs font-bold font-mono outline-none focus:ring-2 focus:ring-rose-500 text-left"
              />
              <input
                type="text"
                placeholder="سبب السحب (صحة، صيانة...)"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold outline-none focus:ring-2 focus:ring-rose-500"
              />
              {accounts.length > 0 && (
                <select
                  value={effectiveAccountId}
                  onChange={(e) => setSelectedAccountId(e.target.value)}
                  className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-rose-500"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              {accounts.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setSyncAccount((prev) => !prev)}
                  className="inline-flex items-center gap-2 text-[11px] font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  <span
                    className={cn(
                      'w-4 h-4 rounded flex items-center justify-center border transition-colors',
                      syncAccount
                        ? 'bg-rose-600 border-rose-600 text-white'
                        : 'border-slate-300 dark:border-slate-600 text-transparent'
                    )}
                  >
                    <Check size={11} />
                  </span>
                  <span>إضافة المبلغ لرصيد الحساب المختار</span>
                </button>
              ) : (
                <span />
              )}
              <div className="flex gap-1.5">
                <button
                  type="submit"
                  disabled={isBusy}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white rounded-xl text-xs font-black cursor-pointer"
                >
                  تأكيد السحب
                </button>
                <button
                  type="button"
                  onClick={() => setActiveDrawer('none')}
                  className="px-3 py-2 bg-slate-100 dark:bg-slate-800 text-slate-500 rounded-xl text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </div>
          </motion.form>
        )}

        {activeDrawer === 'edit' && (
          <motion.form
            key="edit"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={handleSaveTarget}
            className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5 overflow-hidden"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                تعديل المبلغ المستهدف:
              </span>
              {[
                { label: '3 أشهر', value: suggested3Months },
                { label: '6 أشهر', value: suggested6Months },
              ].map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => setTargetInput(String(s.value))}
                  className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/40 text-slate-700 dark:text-slate-200 text-[10px] font-extrabold cursor-pointer"
                >
                  {s.label} ({formatCurrency(s.value, currency)})
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="number"
                min="1"
                step="any"
                required
                dir="ltr"
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
                placeholder={`المبلغ المستهدف (${currency})`}
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold font-mono outline-none focus:ring-2 focus:ring-teal-500 text-left"
              />
              <button
                type="submit"
                disabled={isBusy}
                className="px-4 py-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white rounded-xl text-xs font-black cursor-pointer"
              >
                حفظ
              </button>
              <button
                type="button"
                onClick={() => setActiveDrawer('none')}
                className="px-3 py-2 bg-slate-100 dark:bg-slate-800 text-slate-500 rounded-xl text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Recent Activity (full mode only) */}
      {!compact && recentActivity.length > 0 && (
        <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800">
          <h4 className="text-[11px] font-black text-slate-600 dark:text-slate-300 mb-2 flex items-center gap-1.5">
            <History size={13} className="text-slate-400" />
            <span>آخر الحركات</span>
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {recentActivity.map((item) => {
              const isDep = item.kind === 'deposit';
              return (
                <div
                  key={item.id}
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/40 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={cn(
                        'w-6 h-6 rounded-lg flex items-center justify-center shrink-0',
                        isDep
                          ? 'bg-teal-100 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300'
                          : 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                      )}
                    >
                      {isDep ? <ArrowDownLeft size={13} /> : <ArrowUpRight size={13} />}
                    </span>
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 truncate block">
                        {item.note}
                      </span>
                      <span className="text-[10px] text-slate-400 block">
                        {item.date}
                      </span>
                    </div>
                  </div>
                  <span
                    dir="ltr"
                    className={cn(
                      'text-xs font-black font-mono tabular-nums shrink-0',
                      isDep
                        ? 'text-teal-600 dark:text-teal-400'
                        : 'text-rose-600 dark:text-rose-400'
                    )}
                  >
                    {isDep ? '+' : '-'}
                    {fmt(item.amount)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};

export default EmergencyFundCard;
