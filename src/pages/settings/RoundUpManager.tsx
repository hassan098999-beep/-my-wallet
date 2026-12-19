import React, { useState, useEffect } from 'react';
import { useAppContext } from '../../store/AppContext';
import {
  PiggyBank,
  Info,
  Save,
  ToggleLeft,
  ToggleRight,
  Sparkles,
  Coins,
  ArrowLeftRight,
  TrendingUp,
  Edit3,
  RefreshCw,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { formatCurrency, hapticFeedback } from '../../utils';
import {
  DEFAULT_PIGGY_GOAL_NAME,
  ROUND_UP_MULTIPLIERS,
  ROUND_UP_SWEEP_TAG,
  calculateRoundUpAmount,
  findPhysicalPiggyGoal,
  getRoundedTotal,
  isPiggyTransferExpense,
  resolveRoundUpTargetGoal,
} from '../../utils/roundUp';

const RoundUpManager = () => {
  const {
    autoRoundUpSetting,
    updateAutoRoundUpSetting,
    goals,
    expenses,
    currency,
    updateGoal,
    addGoal,
    accounts,
    addExpense,
    categories,
  } = useAppContext();

  const [simulatorAmount, setSimulatorAmount] = useState('12.350');
  const [manualAmount, setManualAmount] = useState<string>('');
  const [isSavingManual, setIsSavingManual] = useState(false);
  const [isSweeping, setIsSweeping] = useState(false);

  const enabled = autoRoundUpSetting?.enabled || false;
  const targetGoalId = autoRoundUpSetting?.targetGoalId || '';
  const multiplier = autoRoundUpSetting?.multiplier || 1;
  const deductFromAccount = autoRoundUpSetting?.deductFromAccount !== false;

  const savingGoals = goals || [];
  const physicalGoal = findPhysicalPiggyGoal(savingGoals);
  const targetGoal = resolveRoundUpTargetGoal(savingGoals, targetGoalId) || physicalGoal;

  useEffect(() => {
    if (targetGoal) {
      setManualAmount(targetGoal.currentAmount.toString());
    }
  }, [targetGoal?.id, targetGoal?.currentAmount]);

  const roundUpTransactions = (expenses || []).filter((e) => isPiggyTransferExpense(e));
  const totalSavedViaRoundUp = roundUpTransactions.reduce(
    (sum, e) => sum + (Number(e.amount) || 0),
    0
  );

  const calculateFakka = (balance: number): number => {
    if (balance <= 0) return 0;
    const millimes = Math.round(balance * 1000) % 1000;
    return millimes / 1000;
  };

  const totalAccountFakka = (accounts || []).reduce(
    (sum, acc) => sum + calculateFakka(acc.balance),
    0
  );

  const ensurePiggyGoal = async () => {
    if (targetGoal) return targetGoal;
    const created = await addGoal({
      name: DEFAULT_PIGGY_GOAL_NAME,
      targetAmount: 500,
      currentAmount: 0,
      deadline: new Date(new Date().getFullYear(), 11, 31).toISOString().split('T')[0],
      createdAt: new Date().toISOString(),
      isPhysicalPiggyBank: true,
      color: '#f59e0b',
      icon: 'Coins',
    });
    updateAutoRoundUpSetting({
      ...autoRoundUpSetting,
      enabled,
      targetGoalId: created.id,
      multiplier,
    });
    return created;
  };

  const handleToggle = async () => {
    hapticFeedback('medium');
    let nextGoalId = targetGoal?.id || targetGoalId;
    if (!enabled && !nextGoalId) {
      const created = await ensurePiggyGoal();
      nextGoalId = created.id;
    }

    const nextEnabled = !enabled;
    updateAutoRoundUpSetting({
      ...autoRoundUpSetting,
      enabled: nextEnabled,
      targetGoalId: nextGoalId,
      multiplier,
    });

    toast.success(
      nextEnabled
        ? 'تم تفعيل التجميع التلقائي للفكة من كل عملية شراء'
        : 'تم إيقاف التجميع التلقائي للفكة'
    );
  };

  const handleGoalChange = (goalId: string) => {
    hapticFeedback('light');
    updateAutoRoundUpSetting({
      ...autoRoundUpSetting,
      enabled,
      targetGoalId: goalId,
      multiplier,
    });
    const selected = savingGoals.find((g) => g.id === goalId);
    if (selected) {
      setManualAmount(selected.currentAmount.toString());
    }
    toast.success('تم تحديث الحصالة المستهدفة');
  };

  const handleMultiplierChange = (mult: number) => {
    hapticFeedback('light');
    updateAutoRoundUpSetting({
      ...autoRoundUpSetting,
      enabled,
      targetGoalId: targetGoal?.id || targetGoalId,
      multiplier: mult,
    });
    toast.success(`تم ضبط تقريب الفكة لأقرب ${mult} ${currency}`);
  };

  const handleToggleAccountDeduction = () => {
    hapticFeedback('light');
    updateAutoRoundUpSetting({
      ...autoRoundUpSetting,
      enabled,
      targetGoalId: targetGoal?.id || targetGoalId,
      multiplier,
      deductFromAccount: !deductFromAccount,
    });
  };

  const handleSaveManualAmount = async () => {
    const val = parseFloat(manualAmount);
    if (isNaN(val) || val < 0) {
      toast.error('يرجى إدخال مبلغ صحيح لرصيد الحصالة');
      return;
    }

    setIsSavingManual(true);
    hapticFeedback('success');
    try {
      const activeGoal = await ensurePiggyGoal();
      await updateGoal(activeGoal.id, { currentAmount: Number(val.toFixed(3)) });
      toast.success(`تم تحديث رصيد ${activeGoal.name} إلى ${formatCurrency(val, currency)}`);
    } catch {
      toast.error('حدث خطأ أثناء حفظ المبلغ المعدل');
    } finally {
      setIsSavingManual(false);
    }
  };

  const handleManualSweep = async () => {
    const accountsWithFakka = (accounts || []).filter((acc) => calculateFakka(acc.balance) > 0);
    if (accountsWithFakka.length === 0) {
      toast.error('لا توجد كسور أو فكة متبقية في الحسابات حالياً');
      return;
    }

    setIsSweeping(true);
    hapticFeedback('success');
    const savingCategory =
      (categories || []).find((c) => c.type === 'saving') ||
      (categories || []).find((c) => c.name.includes('ادخار')) ||
      (categories || [])[0];

    try {
      const activeGoal = await ensurePiggyGoal();
      let sweptTotal = 0;
      for (const acc of accountsWithFakka) {
        const amount = calculateFakka(acc.balance);
        if (amount > 0) {
          await addExpense({
            amount,
            categoryId: savingCategory?.id || '',
            accountId: acc.id,
            goalId: activeGoal.id,
            date: new Date().toISOString().split('T')[0],
            note: `${ROUND_UP_SWEEP_TAG} (${acc.name})`,
            paymentMethod: acc.id === 'bank' ? 'card' : 'cash',
            isTransfer: true,
          });
          sweptTotal = Number((sweptTotal + amount).toFixed(3));
        }
      }
      if (sweptTotal > 0) {
        await updateGoal(activeGoal.id, {
          currentAmount: Number(((Number(activeGoal.currentAmount) || 0) + sweptTotal).toFixed(3)),
        });
      }
      toast.success(`تم تفريغ ${formatCurrency(sweptTotal, currency)} إلى ${activeGoal.name}`);
    } catch {
      toast.error('فشلت عملية تفريغ الفكة');
    } finally {
      setIsSweeping(false);
    }
  };

  const simVal = parseFloat(simulatorAmount) || 0;
  const simSaved = calculateRoundUpAmount(simVal, multiplier);
  const simTotal = getRoundedTotal(simVal, multiplier);

  return (
    <div className="space-y-6 text-right" dir="rtl">
      {/* Header */}
      <div className="flex items-start gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
          <PiggyBank size={20} />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-sm font-black text-slate-800 dark:text-white">
            إعدادات التجميع التلقائي وتفريغ الفكة
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold leading-relaxed mt-1">
            تُجمع الفكة تلقائياً من كل عملية شراء وتُودع في حصالتك المخصصة. يمكنك أيضاً تفريغ كسور الحسابات أو تعديل الرصيد يدوياً في أي وقت.
          </p>
        </div>
      </div>

      {/* Main Switcher Card */}
      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-4">
        <div className="text-right flex-1">
          <p className="text-xs font-black text-slate-800 dark:text-white">
            التجميع التلقائي للفكة عند كل شراء
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {enabled
              ? 'مفعّل: تُحسب الفكة الباقية وتُودع في الحصالة فوراً بعد تسجيل أي مصروف.'
              : 'متوقف حالياً: فعّله لتجميع الفكة الباقية تلقائياً مع كل عملية شراء.'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleToggle}
          aria-label="تفعيل أو إيقاف التجميع التلقائي للفكة"
          className="focus:outline-none transition-colors cursor-pointer shrink-0"
        >
          {enabled ? (
            <ToggleRight className="w-12 h-8 text-teal-600 dark:text-teal-400" />
          ) : (
            <ToggleLeft className="w-12 h-8 text-slate-400 dark:text-slate-600" />
          )}
        </button>
      </div>

      {/* Settings Options */}
      <div className={`space-y-4 transition-opacity ${enabled ? 'opacity-100' : 'opacity-70'}`}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-2xl space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-black text-slate-600 dark:text-slate-300">
              <Coins size={14} className="text-teal-600" />
              <span>الحصالة المستهدفة</span>
            </div>

            {savingGoals.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">
                ستُنشأ «{DEFAULT_PIGGY_GOAL_NAME}» تلقائياً عند التفعيل.
              </p>
            ) : (
              <select
                value={targetGoal?.id || ''}
                onChange={(e) => handleGoalChange(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-teal-500 font-bold"
              >
                {savingGoals.map((goal) => (
                  <option key={goal.id} value={goal.id}>
                    {goal.name} (الرصيد: {formatCurrency(goal.currentAmount, currency)})
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={handleToggleAccountDeduction}
              className="w-full flex items-center justify-between gap-2 text-[11px] font-bold text-slate-700 dark:text-slate-200 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 cursor-pointer"
            >
              <span>خصم الفكة من رصيد حساب الدفع</span>
              <span className={deductFromAccount ? 'text-teal-600 font-black' : 'text-slate-400'}>
                {deductFromAccount ? 'مفعّل' : 'معطّل'}
              </span>
            </button>
          </div>

          <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-2xl space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-black text-slate-600 dark:text-slate-300">
              <ArrowLeftRight size={14} className="text-teal-600" />
              <span>التقريب لأقرب:</span>
            </div>

            <div dir="ltr" className="grid grid-cols-4 gap-2">
              {ROUND_UP_MULTIPLIERS.map((num) => {
                const isSelected = multiplier === num;
                return (
                  <button
                    type="button"
                    key={num}
                    onClick={() => handleMultiplierChange(num)}
                    className={`px-2 py-2 rounded-xl text-xs font-black font-mono border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-teal-600 text-white border-teal-600'
                        : 'bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-400 leading-normal">
              العملة: {currency}. المبالغ الصحيحة (بدون باقٍ) يتم تخطيها تلقائياً.
            </p>
          </div>
        </div>

        {/* Interactive Simulator */}
        <div className="p-4 bg-teal-50/50 dark:bg-teal-950/20 border border-teal-200/60 dark:border-teal-900/50 rounded-2xl space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-black text-teal-700 dark:text-teal-300">
              <Sparkles size={14} />
              <span>محاكي الفكة التفاعلي</span>
            </div>
            <span className="text-[10px] font-bold text-slate-400">معاينة فورية</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
            <div className="space-y-1">
              <label className="block text-[10px] font-bold text-slate-500">مبلغ شراء للتجربة</label>
              <div className="relative">
                <input
                  type="number"
                  step="0.050"
                  value={simulatorAmount}
                  onChange={(e) => setSimulatorAmount(e.target.value)}
                  placeholder="12.350"
                  className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl pl-12 pr-3 py-2 text-xs font-bold font-mono focus:ring-2 focus:ring-teal-500 text-right"
                  dir="ltr"
                />
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-black text-slate-400">
                  {currency}
                </span>
              </div>
            </div>

            <div className="md:col-span-2 grid grid-cols-3 gap-2 bg-white dark:bg-slate-950 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 text-center">
              <div className="space-y-0.5 border-l border-slate-100 dark:border-slate-800">
                <p className="text-[10px] text-slate-400 font-bold">المبلغ الفعلي</p>
                <p dir="ltr" className="text-xs font-mono font-black text-slate-800 dark:text-white">
                  {formatCurrency(simVal, currency)}
                </p>
              </div>
              <div className="space-y-0.5 border-l border-slate-100 dark:border-slate-800">
                <p className="text-[10px] text-teal-600 font-black">فكة للحصالة</p>
                <p dir="ltr" className="text-xs font-mono font-black text-teal-600 dark:text-teal-400">
                  +{formatCurrency(simSaved, currency)}
                </p>
              </div>
              <div className="space-y-0.5">
                <p className="text-[10px] text-slate-400 font-bold">بعد التقريب</p>
                <p dir="ltr" className="text-xs font-mono font-black text-slate-800 dark:text-white">
                  {formatCurrency(simTotal, currency)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Manual Sweep Action */}
      <div className="p-4 sm:p-5 bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900/50 rounded-2xl space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-black text-emerald-700 dark:text-emerald-400">
            <Coins size={16} />
            <span>تفريغ كسور الحسابات الحالية يدوياً</span>
          </div>
          <span dir="ltr" className="text-xs font-mono font-black text-emerald-600 dark:text-emerald-400">
            {formatCurrency(totalAccountFakka, currency)}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed flex-1">
            خيار إضافي لتحويل الكسور العشرية الموجودة الآن في أرصدة حساباتك دفعة واحدة إلى الحصالة.
          </p>
          <button
            type="button"
            onClick={handleManualSweep}
            disabled={isSweeping || totalAccountFakka <= 0}
            className="w-full sm:w-auto py-2 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shrink-0"
          >
            <RefreshCw size={14} className={isSweeping ? 'animate-spin' : ''} />
            <span>{isSweeping ? 'جاري التفريغ...' : 'تفريغ الكسور الآن'}</span>
          </button>
        </div>
      </div>

      {/* Manual Edit Piggy Bank Balance */}
      <div className="p-4 sm:p-5 bg-amber-50/50 dark:bg-amber-950/15 border border-amber-200/70 dark:border-amber-900/40 rounded-2xl space-y-3">
        <div className="flex items-center gap-2 text-xs font-black text-amber-700 dark:text-amber-400">
          <Edit3 size={15} />
          <span>ضبط رصيد الحصالة يدوياً</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
          <div className="sm:col-span-8 space-y-1">
            <label className="block text-[10px] font-bold text-slate-500">
              المبلغ الحالي في {targetGoal ? targetGoal.name : 'الحصالة'} ({currency}):
            </label>
            <input
              type="number"
              step="0.100"
              value={manualAmount}
              onChange={(e) => setManualAmount(e.target.value)}
              className="w-full bg-white dark:bg-slate-950 border border-amber-300/60 dark:border-amber-500/30 rounded-xl px-3 py-2 text-sm font-black text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500 font-mono text-right"
              dir="ltr"
            />
          </div>
          <div className="sm:col-span-4">
            <button
              type="button"
              onClick={handleSaveManualAmount}
              disabled={isSavingManual}
              className="w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-600 text-white font-black text-xs rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Save size={14} />
              <span>{isSavingManual ? 'جاري الحفظ...' : 'حفظ الرصيد'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="border-t border-slate-100 dark:border-slate-800 pt-5 space-y-3">
        <h3 className="text-xs font-black text-slate-800 dark:text-white flex items-center gap-1.5">
          <TrendingUp size={14} className="text-emerald-500" />
          <span>إحصائيات حصالة الفكة</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="p-4 bg-amber-50/40 dark:bg-amber-950/10 border border-amber-200/50 dark:border-amber-900/40 rounded-2xl flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
              <PiggyBank size={22} />
            </div>
            <div>
              <p className="text-[11px] text-slate-500 font-bold">رصيد الحصالة الحالي</p>
              <p dir="ltr" className="text-lg font-black font-mono text-amber-600 dark:text-amber-400">
                {formatCurrency(targetGoal ? targetGoal.currentAmount : 0, currency)}
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">
                إجمالي المحول: {formatCurrency(totalSavedViaRoundUp, currency)} ({roundUpTransactions.length} عملية)
              </p>
            </div>
          </div>

          <div className="p-4 bg-sky-50/40 dark:bg-sky-950/10 border border-sky-200/50 dark:border-sky-900/40 rounded-2xl flex items-start gap-2.5">
            <Info size={16} className="text-sky-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-[11px] font-bold text-slate-800 dark:text-slate-200">كيف تحفظ التوازن؟</p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">
                عند حذف أي مصروف، يتم تلقائياً استرجاع الفكة المرتبطة به من الحصالة. ويمكنك التراجع فور الإضافة من الإشعار الظاهر أسفل الشاشة.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RoundUpManager;
