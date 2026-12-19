import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  PiggyBank,
  Coins,
  Hammer,
  Plus,
  History,
  Trash2,
  Sparkles,
  Check,
  Wallet,
} from 'lucide-react';
import { useAppContext } from '../../store/AppContext';
import { formatCurrency, hapticFeedback, cn } from '../../utils';
import { Goal, PaymentMethod } from '../../types';
import {
  DEFAULT_PIGGY_GOAL_NAME,
  ROUND_UP_MULTIPLIERS,
  calculateRoundUpAmount,
  findPhysicalPiggyGoal,
  getRoundedTotal,
  isAutoRoundUpExpense,
  resolveRoundUpTargetGoal,
} from '../../utils/roundUp';
import toast from 'react-hot-toast';

interface CashPiggySectionProps {
  itemVariants?: unknown;
}

const METHOD_OPTIONS: Array<{ id: PaymentMethod; label: string }> = [
  { id: 'cash', label: 'نقداً' },
  { id: 'card', label: 'بطاقة' },
  { id: 'transfer', label: 'تحويل' },
];

export const CashPiggySection: React.FC<CashPiggySectionProps> = () => {
  const {
    goals,
    expenses,
    updateGoal,
    currency,
    categories,
    addExpense,
    deleteExpense,
    addGoal,
    autoRoundUpSetting,
    updateAutoRoundUpSetting,
  } = useAppContext();

  const physicalGoal = useMemo(() => findPhysicalPiggyGoal(goals || []), [goals]);
  const targetGoal = useMemo(
    () => resolveRoundUpTargetGoal(goals || [], autoRoundUpSetting?.targetGoalId),
    [goals, autoRoundUpSetting?.targetGoalId]
  );

  const [depositAmount, setDepositAmount] = useState<string>('');
  const [depositNote, setDepositNote] = useState<string>('');
  const [isDepositOpen, setIsDepositOpen] = useState(false);
  const [showEmptyConfirm, setShowEmptyConfirm] = useState(false);

  const isAutoRoundUpActive = autoRoundUpSetting?.enabled ?? false;
  const multiplier = autoRoundUpSetting?.multiplier || 1;
  const deductFromAccount = autoRoundUpSetting?.deductFromAccount !== false;
  const selectedMethods = autoRoundUpSetting?.paymentMethods || [];

  const ensurePiggyBank = async (initialAmount = 0): Promise<Goal> => {
    if (physicalGoal) return physicalGoal;
    const created = await addGoal({
      name: DEFAULT_PIGGY_GOAL_NAME,
      targetAmount: 500,
      currentAmount: initialAmount,
      deadline: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      isPhysicalPiggyBank: true,
      color: '#f59e0b',
      icon: 'Coins',
    });
    return created;
  };

  const patchRoundUp = (updates: Partial<typeof autoRoundUpSetting>) => {
    updateAutoRoundUpSetting({
      enabled: isAutoRoundUpActive,
      multiplier,
      targetGoalId: autoRoundUpSetting?.targetGoalId || targetGoal?.id || '',
      deductFromAccount,
      paymentMethods: selectedMethods,
      minPurchaseAmount: autoRoundUpSetting?.minPurchaseAmount || 0,
      ...updates,
    });
  };

  const toggleAutoRoundUp = async () => {
    hapticFeedback('medium');
    const newEnabled = !isAutoRoundUpActive;
    let resolvedGoalId = autoRoundUpSetting?.targetGoalId || targetGoal?.id || '';
    if (newEnabled && !resolvedGoalId) {
      const created = await ensurePiggyBank(0);
      resolvedGoalId = created.id;
    }
    patchRoundUp({ enabled: newEnabled, targetGoalId: resolvedGoalId });
    toast.success(
      newEnabled
        ? 'تم تفعيل التجميع التلقائي للفكة من كل عملية شراء'
        : 'تم إيقاف التجميع التلقائي للفكة'
    );
  };

  const togglePaymentMethodFilter = (method: PaymentMethod) => {
    hapticFeedback('light');
    const exists = selectedMethods.includes(method);
    const next = exists
      ? selectedMethods.filter((m) => m !== method)
      : [...selectedMethods, method];
    patchRoundUp({ paymentMethods: next });
  };

  // Auto round-up transactions & stats
  const autoRoundUpTransactions = useMemo(
    () => (expenses || []).filter((e) => isAutoRoundUpExpense(e)),
    [expenses]
  );

  const totalAutoSaved = useMemo(
    () => autoRoundUpTransactions.reduce((sum, e) => sum + (Number(e.amount) || 0), 0),
    [autoRoundUpTransactions]
  );

  // Piggy bank history (manual + automatic linked to the active piggy bank)
  const activeDisplayGoal = physicalGoal || targetGoal;
  const piggyHistory = useMemo(() => {
    if (!activeDisplayGoal) return autoRoundUpTransactions.slice(0, 6);
    return (expenses || [])
      .filter((e) => e.goalId === activeDisplayGoal.id)
      .slice(0, 8);
  }, [expenses, activeDisplayGoal, autoRoundUpTransactions]);

  const totalPhysicalSaved = activeDisplayGoal?.currentAmount || 0;
  const piggyTargetAmount = activeDisplayGoal?.targetAmount || 500;
  const progressPct = Math.min(100, Math.round((totalPhysicalSaved / piggyTargetAmount) * 100));

  // Sample calculation for quick preview
  const samplePurchase = 12.35;
  const sampleChange = calculateRoundUpAmount(samplePurchase, multiplier);
  const sampleTotal = getRoundedTotal(samplePurchase, multiplier);

  const handleDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(depositAmount);
    if (isNaN(amt) || amt <= 0) {
      toast.error('الرجاء إدخال مبلغ صحيح');
      return;
    }

    hapticFeedback('success');
    const activeGoal = await ensurePiggyBank(0);

    await addExpense({
      amount: amt,
      categoryId: categories.find((c) => c.type === 'saving')?.id || categories[0]?.id || 'saving',
      accountId: 'cash',
      goalId: activeGoal.id,
      date: new Date().toISOString().split('T')[0],
      note: depositNote.trim() || 'إيداع فكة نقدية في الحصالة',
      paymentMethod: 'cash',
    });

    await updateGoal(activeGoal.id, {
      currentAmount: Number(((activeGoal.currentAmount || 0) + amt).toFixed(3)),
    });

    toast.success(`تم إيداع ${formatCurrency(amt, currency)} في ${activeGoal.name}`);
    setDepositAmount('');
    setDepositNote('');
    setIsDepositOpen(false);
  };

  const handleEmptyPiggy = async () => {
    if (!activeDisplayGoal) return;
    hapticFeedback('warning');
    await updateGoal(activeDisplayGoal.id, { currentAmount: 0 });
    toast.success('تم تفريغ الحصالة وتصفير رصيدها بنجاح');
    setShowEmptyConfirm(false);
  };

  const handleQuickAdd = async (amount: number) => {
    hapticFeedback('success');
    if (!activeDisplayGoal) {
      await ensurePiggyBank(amount);
      toast.success(`تم تفعيل الحصالة وإيداع ${formatCurrency(amount, currency)}`);
      return;
    }

    await addExpense({
      amount,
      categoryId: categories.find((c) => c.type === 'saving')?.id || categories[0]?.id || 'saving',
      accountId: 'cash',
      goalId: activeDisplayGoal.id,
      date: new Date().toISOString().split('T')[0],
      note: `إيداع فكة سريعة (+${amount} ${currency})`,
      paymentMethod: 'cash',
    });

    await updateGoal(activeDisplayGoal.id, {
      currentAmount: Number(((activeDisplayGoal.currentAmount || 0) + amount).toFixed(3)),
    });

    toast.success(`تمت إضافة ${formatCurrency(amount, currency)} إلى ${activeDisplayGoal.name}`);
  };

  return (
    <div className="space-y-5 text-right w-full" dir="rtl">
      {/* 1. Automatic Round-Up Settings & Live Controls (primary hero) */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-6 border border-teal-200/80 dark:border-teal-900/50 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-teal-600 text-white flex items-center justify-center shadow-sm shadow-teal-600/20 shrink-0">
              <Coins size={22} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                  تجميع الفكة تلقائياً من كل عملية شراء
                </h3>
                <span
                  className={cn(
                    'text-[10px] font-black px-2 py-0.5 rounded-full border',
                    isAutoRoundUpActive
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/60'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                  )}
                >
                  {isAutoRoundUpActive ? 'نشطة الآن' : 'متوقفة'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                عند تسجيل أي مصروف، يتم تقريب المبلغ تلقائياً وإيداع الفكة الباقية في حصالتك المخصصة مع إمكانية التراجع.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleAutoRoundUp}
            className={cn(
              'w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer shrink-0',
              isAutoRoundUpActive
                ? 'bg-teal-600 hover:bg-teal-700 text-white shadow-xs'
                : 'bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white'
            )}
          >
            {isAutoRoundUpActive ? 'إيقاف التجميع التلقائي' : 'تفعيل التجميع التلقائي'}
          </button>
        </div>

        {/* Interactive Rules Grid */}
        <div className={cn('grid grid-cols-1 md:grid-cols-2 gap-3 transition-opacity', isAutoRoundUpActive ? 'opacity-100' : 'opacity-75')}>
          {/* Step Multiplier */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/60 space-y-2.5">
            <span className="text-xs font-black text-slate-700 dark:text-slate-200 block">
              تقريب كل عملية شراء لأقرب:
            </span>
            <div dir="ltr" className="grid grid-cols-4 gap-1.5">
              {ROUND_UP_MULTIPLIERS.map((step) => {
                const selected = multiplier === step;
                return (
                  <button
                    key={step}
                    type="button"
                    onClick={() => {
                      hapticFeedback('light');
                      patchRoundUp({ multiplier: step });
                    }}
                    className={cn(
                      'py-2 rounded-xl text-xs font-black font-mono border transition-all cursor-pointer',
                      selected
                        ? 'bg-teal-600 text-white border-teal-600 shadow-2xs'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-teal-400'
                    )}
                  >
                    {step}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between text-[11px] bg-white dark:bg-slate-900 rounded-xl px-2.5 py-1.5 border border-slate-200/60 dark:border-slate-700/60">
              <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 font-bold">
                <Sparkles size={12} className="text-teal-500" />
                <span>مثال:</span>
              </span>
              <span dir="ltr" className="font-mono font-bold text-slate-800 dark:text-slate-200">
                {samplePurchase.toFixed(3)} → {sampleTotal.toFixed(3)}
              </span>
              <span dir="ltr" className="font-mono font-black text-teal-600 dark:text-teal-400">
                +{formatCurrency(sampleChange, currency)}
              </span>
            </div>
          </div>

          {/* Target Goal & Account Deduction */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/60 space-y-2.5">
            <label className="text-xs font-black text-slate-700 dark:text-slate-200 block">
              الحصالة / الهدف المستلم للفكة:
            </label>
            {goals.length === 0 ? (
              <button
                type="button"
                onClick={async () => {
                  const created = await ensurePiggyBank(0);
                  patchRoundUp({ targetGoalId: created.id });
                }}
                className="w-full py-2 px-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-black cursor-pointer hover:bg-amber-500/20 transition-colors"
              >
                + إنشاء «{DEFAULT_PIGGY_GOAL_NAME}»
              </button>
            ) : (
              <select
                value={targetGoal?.id || ''}
                onChange={(e) => {
                  hapticFeedback('light');
                  patchRoundUp({ targetGoalId: e.target.value });
                  toast.success('تم تحديث الحصالة المستلمة للفكة');
                }}
                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-teal-500"
              >
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({formatCurrency(g.currentAmount, currency)})
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => {
                hapticFeedback('light');
                patchRoundUp({ deductFromAccount: !deductFromAccount });
              }}
              className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700/70 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <Wallet size={13} className="text-teal-600 dark:text-teal-400" />
                <span>خصم الفكة من رصيد حساب الدفع</span>
              </span>
              <span
                className={cn(
                  'w-5 h-5 rounded-md flex items-center justify-center transition-colors',
                  deductFromAccount
                    ? 'bg-teal-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-transparent border border-slate-300 dark:border-slate-600'
                )}
              >
                <Check size={12} />
              </span>
            </button>
          </div>
        </div>

        {/* Payment Method Scope & Auto Stats */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 ml-1">تطبيق على:</span>
            <button
              type="button"
              onClick={() => {
                hapticFeedback('light');
                patchRoundUp({ paymentMethods: [] });
              }}
              className={cn(
                'px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer',
                selectedMethods.length === 0
                  ? 'bg-teal-600 text-white border-teal-600'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              )}
            >
              الكل
            </button>
            {METHOD_OPTIONS.map((opt) => {
              const active = selectedMethods.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => togglePaymentMethodFilter(opt.id)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer',
                    active
                      ? 'bg-teal-600 text-white border-teal-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400 font-bold">المحصل تلقائياً:</span>
            <span dir="ltr" className="font-mono font-black tabular-nums text-teal-600 dark:text-teal-400">
              {formatCurrency(totalAutoSaved, currency)}
            </span>
            <span className="text-[11px] text-slate-400">({autoRoundUpTransactions.length} عملية)</span>
          </div>
        </div>
      </div>

      {/* 2. Physical Cash Piggy Bank Balance & Manual Quick Deposits */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-6 border border-amber-200/80 dark:border-amber-900/50 shadow-xs relative overflow-hidden">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-sm shadow-amber-500/20 shrink-0">
              <PiggyBank size={22} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                {activeDisplayGoal?.name || DEFAULT_PIGGY_GOAL_NAME}
              </h3>
              <p className="text-xs text-slate-400 font-semibold mt-0.5">
                تجمع الفكة التلقائية والإيداعات اليدوية السريعة في مكان واحد
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => {
                hapticFeedback('light');
                setIsDepositOpen(!isDepositOpen);
              }}
              className="flex-1 sm:flex-none px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <Plus size={15} />
              <span>إيداع يدوي</span>
            </button>

            {totalPhysicalSaved > 0 && (
              <button
                type="button"
                onClick={() => {
                  hapticFeedback('warning');
                  setShowEmptyConfirm(true);
                }}
                className="px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-600 dark:text-slate-300 hover:text-rose-600 rounded-xl text-xs font-bold transition-all border border-slate-200/50 dark:border-slate-700/50 flex items-center gap-1 cursor-pointer"
                title="تفريغ الحصالة"
              >
                <Hammer size={14} />
                <span>كسر الحصالة</span>
              </button>
            )}
          </div>
        </div>

        {/* Balance Display & Quick Presets */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div className="bg-amber-50/50 dark:bg-amber-950/20 p-4 rounded-2xl border border-amber-200/60 dark:border-amber-900/40 flex flex-col justify-between">
            <div>
              <span className="text-xs font-bold text-amber-700 dark:text-amber-400 block mb-1">
                الرصيد الحالي في الحصالة
              </span>
              <span dir="ltr" className="inline-block text-3xl font-black font-mono tabular-nums text-amber-600 dark:text-amber-400">
                {formatCurrency(totalPhysicalSaved, currency)}
              </span>
            </div>

            <div className="mt-4 space-y-1.5">
              <div className="h-2 w-full bg-amber-200/60 dark:bg-amber-900/40 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${progressPct}%` }}
                  transition={{ duration: 0.4 }}
                  className="h-full rounded-full bg-gradient-to-l from-amber-500 to-orange-500"
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400 font-bold">
                <span>الهدف: {formatCurrency(piggyTargetAmount, currency)}</span>
                <span dir="ltr" className="text-amber-700 dark:text-amber-400 font-mono">
                  {progressPct}%
                </span>
              </div>
            </div>
          </div>

          <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200/60 dark:border-slate-700/60 flex flex-col justify-between">
            <div>
              <span className="text-xs font-black text-slate-700 dark:text-slate-300 block mb-2.5">
                إيداع فكة سريعة بلمسة واحدة:
              </span>
              <div dir="ltr" className="grid grid-cols-5 gap-1.5">
                {[1, 2, 5, 10, 20].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => handleQuickAdd(amt)}
                    className="py-2.5 bg-white dark:bg-slate-900 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-slate-800 dark:text-slate-200 hover:text-amber-600 rounded-xl text-xs font-black font-mono border border-slate-200/70 dark:border-slate-700/70 transition-all cursor-pointer active:scale-95"
                  >
                    +{amt}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-3 leading-relaxed">
              تُتخطى المبالغ الصحيحة تلقائياً وتُجمع الفكة فقط من المشتريات التي تحتوي على باقٍ.
            </p>
          </div>
        </div>

        {/* Inline Deposit Drawer */}
        <AnimatePresence>
          {isDepositOpen && (
            <motion.form
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              onSubmit={handleDeposit}
              className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3 overflow-hidden"
            >
              <h4 className="text-xs font-black text-slate-800 dark:text-slate-200">تسجيل إيداع مخصص:</h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="number"
                  min="0.1"
                  step="any"
                  required
                  placeholder={`المبلغ (${currency})...`}
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold font-mono outline-none text-left"
                  dir="ltr"
                />
                <input
                  type="text"
                  placeholder="ملاحظة (اختياري)"
                  value={depositNote}
                  onChange={(e) => setDepositNote(e.target.value)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold outline-none"
                />
                <div className="flex gap-1.5">
                  <button
                    type="submit"
                    className="flex-1 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-black transition-all cursor-pointer"
                  >
                    تأكيد الإيداع
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsDepositOpen(false)}
                    className="px-3 py-2 bg-slate-100 dark:bg-slate-800 text-slate-500 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    إلغاء
                  </button>
                </div>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Empty Piggy Confirmation */}
        <AnimatePresence>
          {showEmptyConfirm && (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="mt-4 p-4 bg-rose-50 dark:bg-rose-950/30 rounded-2xl border border-rose-200 dark:border-rose-900/40 text-right space-y-3"
            >
              <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 text-xs font-black">
                <Hammer size={16} />
                <span>هل تريد تفريغ الحصالة وتصفير رصيدها؟</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                سيتم تصفير الرصيد ({formatCurrency(totalPhysicalSaved, currency)}) داخل التطبيق لتبدأ دورة ادخار جديدة.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleEmptyPiggy}
                  className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-black cursor-pointer"
                >
                  نعم، فرّغ الحصالة
                </button>
                <button
                  type="button"
                  onClick={() => setShowEmptyConfirm(false)}
                  className="px-3 py-1.5 bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Recent Piggy History */}
        {piggyHistory.length > 0 && (
          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
            <h4 className="text-xs font-black text-slate-800 dark:text-slate-200 mb-2.5 flex items-center gap-1.5">
              <History size={13} className="text-slate-400" />
              <span>آخر إيداعات الحصالة:</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {piggyHistory.map((h) => {
                const isAuto = isAutoRoundUpExpense(h);
                return (
                  <div
                    key={h.id}
                    className="p-2.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-100 dark:border-slate-700/40 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={cn(
                            'text-[9px] font-black px-1.5 py-0.5 rounded-md shrink-0',
                            isAuto
                              ? 'bg-teal-100 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300'
                              : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                          )}
                        >
                          {isAuto ? 'تلقائي' : 'يدوي'}
                        </span>
                        <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 truncate">
                          {h.note || 'إيداع فكة'}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400 block mt-0.5">{h.date}</span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span
                        dir="ltr"
                        className={cn(
                          'text-xs font-black font-mono tabular-nums',
                          isAuto ? 'text-teal-600 dark:text-teal-400' : 'text-amber-600 dark:text-amber-400'
                        )}
                      >
                        +{formatCurrency(h.amount, currency)}
                      </span>
                      {isAuto && (
                        <button
                          type="button"
                          onClick={() => {
                            hapticFeedback('light');
                            deleteExpense(h.id);
                          }}
                          aria-label="حذف واسترجاع الفكة"
                          title="حذف واسترجاع الفكة"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CashPiggySection;
