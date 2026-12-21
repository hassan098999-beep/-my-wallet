import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppContext } from '../../store/AppContext';
import {
  Wallet,
  Trash,
  Pencil,
  ArrowRightLeft,
  Scale,
  Eye,
  EyeOff,
  PiggyBank,
  HandCoins,
  X,
  Plus,
  History,
  ChevronDown,
  ArrowUpRight,
  ArrowDownRight,
  ExternalLink,
} from 'lucide-react';
import { DynamicIcon } from '../../components/DynamicIcon';
import { IconSelect } from '../../components/IconSelect';
import { ReconcileAccountDrawer } from '../../components/accounts/ReconcileAccountDrawer';
import { cn, formatCurrency, hapticFeedback } from '../../utils';
import { motion, AnimatePresence } from 'motion/react';

const MASK = '•••••';

const AccountManager = () => {
  const {
    accounts,
    goals,
    debts,
    expenses,
    income,
    categories,
    addAccount,
    updateAccount,
    deleteAccount,
    transferAccount,
    reconcileAccount,
    currency,
    hideBalances,
    toggleHideBalances: contextToggleHideBalances,
  } = useAppContext();

  const [newAccName, setNewAccName] = useState('');
  const [newAccBalance, setNewAccBalance] = useState('');
  const [newAccColor, setNewAccColor] = useState('#10b981');
  const [newAccIcon, setNewAccIcon] = useState('Wallet');
  const [editingAccId, setEditingAccId] = useState<string | null>(null);
  const [editingAccBalance, setEditingAccBalance] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [reconcileAccId, setReconcileAccId] = useState<string | null>(null);
  const [showReconcileHistory, setShowReconcileHistory] = useState(false);

  const [transferFrom, setTransferFrom] = useState('');
  const [transferTo, setTransferTo] = useState('');
  const [transferAmount, setTransferAmount] = useState('');

  const toggleHideBalances = () => {
    hapticFeedback('light');
    contextToggleHideBalances();
  };

  const fmt = (val: number) => (hideBalances ? MASK : formatCurrency(val, currency));

  const netWorthSummary = useMemo(() => {
    const totalAccounts = accounts.reduce((sum, a) => sum + Number(a.balance || 0), 0);
    const totalSavings = goals.reduce((sum, g) => sum + Number(g.currentAmount || 0), 0);
    const totalUnpaidDebts = debts
      .filter((d) => !d.isSettled)
      .reduce((sum, d) => {
        const rem = Number(d.remainingAmount ?? d.totalAmount ?? 0);
        return d.direction === 'i_owe' ? sum + rem : sum;
      }, 0);
    const owedToMe = debts
      .filter((d) => !d.isSettled && d.direction === 'owed_to_me')
      .reduce((sum, d) => sum + Number(d.remainingAmount ?? d.totalAmount ?? 0), 0);
    const netWorth = Number((totalAccounts + totalSavings + owedToMe - totalUnpaidDebts).toFixed(3));
    return { totalAccounts, totalSavings, totalUnpaidDebts, owedToMe, netWorth };
  }, [accounts, goals, debts]);

  const availableIcons = ['Wallet', 'CreditCard', 'Smartphone', 'Banknote', 'Building2', 'Briefcase'];

  const handleAddAccount = () => {
    if (newAccName.trim() && newAccBalance.trim()) {
      hapticFeedback('success');
      addAccount({ name: newAccName, balance: Number(newAccBalance), color: newAccColor, icon: newAccIcon });
      setNewAccName('');
      setNewAccBalance('');
    }
  };

  const fromAcc = useMemo(() => accounts.find((a) => a.id === transferFrom) || null, [accounts, transferFrom]);
  const toAcc = useMemo(() => accounts.find((a) => a.id === transferTo) || null, [accounts, transferTo]);
  const parsedTransfer = parseFloat(transferAmount);
  const canTransfer =
    Boolean(fromAcc && toAcc && fromAcc.id !== toAcc.id && Number.isFinite(parsedTransfer) && parsedTransfer > 0);

  const handleTransfer = () => {
    if (!canTransfer || !fromAcc || !toAcc) return;
    hapticFeedback('medium');
    transferAccount(fromAcc.id, toAcc.id, Number(parsedTransfer.toFixed(3)));
    setTransferAmount('');
  };

  const openReconcile = (accId: string) => {
    hapticFeedback('light');
    setReconcileAccId((prev) => (prev === accId ? null : accId));
    setConfirmDeleteId(null);
  };

  const recentReconciliations = useMemo(() => {
    const expItems = expenses
      .filter((e) => e.id.startsWith('exp-rec-') || (e.note || '').startsWith('تسوية رصيد'))
      .map((e) => ({
        id: e.id,
        kind: 'deficit' as const,
        accountId: e.accountId || '',
        accountName: accounts.find((a) => a.id === e.accountId)?.name || 'حساب محذوف',
        amount: Number(e.amount || 0),
        date: e.date,
        createdAt: e.createdAt || e.date,
        note: e.note || 'تسوية رصيد',
      }));

    const incItems = income
      .filter((i) => i.id.startsWith('inc-rec-') || (i.source || '').startsWith('تسوية رصيد'))
      .map((i) => ({
        id: i.id,
        kind: 'surplus' as const,
        accountId: i.accountId || '',
        accountName: accounts.find((a) => a.id === i.accountId)?.name || 'حساب محذوف',
        amount: Number(i.amount || 0),
        date: i.date,
        createdAt: i.createdAt || i.date,
        note: i.note || i.source || 'تسوية رصيد',
      }));

    return [...expItems, ...incItems]
      .sort((a, b) => (b.createdAt || b.date).localeCompare(a.createdAt || a.date));
  }, [expenses, income, accounts]);

  const lastReconcileByAccount = useMemo(() => {
    const map: Record<string, string> = {};
    for (const item of recentReconciliations) {
      if (item.accountId && !map[item.accountId]) {
        map[item.accountId] = item.date;
      }
    }
    return map;
  }, [recentReconciliations]);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.06 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 16 },
    visible: { opacity: 1, y: 0 },
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-4 md:space-y-6 font-tajawal"
      dir="rtl"
    >
      {/* Net Worth Summary Card */}
      <motion.div
        variants={itemVariants}
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 text-white p-5 md:p-6 shadow-xl border border-slate-800/80"
      >
        <div className="absolute -top-12 -left-12 w-48 h-48 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex items-start justify-between gap-3">
          <div>
            <span className="text-xs font-bold text-emerald-300 block">صافي الثروة الإجمالي</span>
            <p className="text-2xl sm:text-3xl font-black font-mono tabular-nums mt-1" dir="ltr">
              {fmt(netWorthSummary.netWorth)}
            </p>
            <p className="text-[11px] text-slate-400 font-semibold mt-1">
              الحسابات + المدخرات {netWorthSummary.owedToMe > 0 ? '+ ديون لك ' : ''}− الديون التي عليك
            </p>
          </div>
          <button
            type="button"
            onClick={toggleHideBalances}
            aria-label={hideBalances ? 'إظهار الأرصدة' : 'إخفاء الأرصدة'}
            className="w-10 h-10 rounded-2xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            {hideBalances ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>

        <div className="relative z-10 grid grid-cols-3 gap-2.5 mt-5 pt-4 border-t border-white/10">
          <div className="rounded-2xl bg-white/5 p-3 space-y-1">
            <span className="flex items-center gap-1 text-[10px] font-bold text-slate-300">
              <Wallet size={12} className="text-emerald-400 shrink-0" />
              <span className="truncate">الحسابات</span>
            </span>
            <p className="text-xs sm:text-sm font-black font-mono tabular-nums text-white" dir="ltr">
              {fmt(netWorthSummary.totalAccounts)}
            </p>
          </div>

          <div className="rounded-2xl bg-white/5 p-3 space-y-1">
            <span className="flex items-center gap-1 text-[10px] font-bold text-slate-300">
              <PiggyBank size={12} className="text-sky-400 shrink-0" />
              <span className="truncate">الأهداف والحصالة</span>
            </span>
            <p className="text-xs sm:text-sm font-black font-mono tabular-nums text-sky-300" dir="ltr">
              {fmt(netWorthSummary.totalSavings)}
            </p>
          </div>

          <div className="rounded-2xl bg-white/5 p-3 space-y-1">
            <span className="flex items-center gap-1 text-[10px] font-bold text-slate-300">
              <HandCoins size={12} className="text-rose-400 shrink-0" />
              <span className="truncate">ديون عليك</span>
            </span>
            <p className="text-xs sm:text-sm font-black font-mono tabular-nums text-rose-300" dir="ltr">
              {fmt(netWorthSummary.totalUnpaidDebts)}
            </p>
          </div>
        </div>
      </motion.div>

      {/* Accounts List with One-Tap Reconciliation */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4">
        <AnimatePresence mode="popLayout">
          {accounts.map((acc) => {
            const isReconciling = reconcileAccId === acc.id;
            const lastRecDate = lastReconcileByAccount[acc.id];

            return (
              <motion.div
                key={acc.id}
                layout
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className="p-4 rounded-2xl md:rounded-3xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-sm shrink-0"
                      style={{ backgroundColor: acc.color || '#10b981' }}
                    >
                      <DynamicIcon name={acc.icon || 'Wallet'} className="size-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-black text-sm text-slate-900 dark:text-white truncate">{acc.name}</p>
                      {editingAccId === acc.id ? (
                        <input
                          type="number"
                          step="0.001"
                          value={editingAccBalance}
                          onChange={(e) => setEditingAccBalance(e.target.value)}
                          onBlur={() => {
                            const num = Number(editingAccBalance);
                            if (Number.isFinite(num)) updateAccount(acc.id, { balance: num });
                            setEditingAccId(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              const num = Number(editingAccBalance);
                              if (Number.isFinite(num)) updateAccount(acc.id, { balance: num });
                              setEditingAccId(null);
                            }
                          }}
                          autoFocus
                          className="w-28 px-2.5 py-1 mt-1 rounded-lg border border-primary-400 bg-white dark:bg-slate-800 text-xs font-bold font-mono outline-none"
                        />
                      ) : (
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          <p className="font-mono tabular-nums text-xs font-black text-slate-600 dark:text-slate-300" dir="ltr">
                            {fmt(acc.balance)}
                          </p>
                          {lastRecDate && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/50">
                              آخر تسوية {lastRecDate}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openReconcile(acc.id)}
                      className={cn(
                        'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-black transition-all cursor-pointer border',
                        isReconciling
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/60'
                      )}
                      title="تسوية الرصيد الفعلي وتسجيل الفرق تلقائياً"
                    >
                      <Scale size={13} />
                      <span>تسوية</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAccId(acc.id);
                        setEditingAccBalance(acc.balance.toString());
                      }}
                      aria-label="تعديل الرصيد يدوياً"
                      className="p-2 rounded-xl text-slate-400 hover:text-primary-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <Pencil className="size-4" />
                    </button>
                    {confirmDeleteId === acc.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            hapticFeedback('warning');
                            deleteAccount(acc.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-black cursor-pointer"
                        >
                          حذف
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 cursor-pointer"
                          aria-label="إلغاء الحذف"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          hapticFeedback('light');
                          setConfirmDeleteId(acc.id);
                          setReconcileAccId(null);
                        }}
                        aria-label="حذف الحساب"
                        className="p-2 rounded-xl text-rose-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                      >
                        <Trash className="size-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline One-Tap Balance Reconciliation Drawer */}
                <AnimatePresence>
                  {isReconciling && (
                    <ReconcileAccountDrawer
                      account={acc}
                      categories={categories}
                      currency={currency}
                      onConfirm={async (accountId, actualBalance, note, options) => {
                        await reconcileAccount(accountId, actualBalance, note, options);
                        setReconcileAccId(null);
                      }}
                      onCancel={() => setReconcileAccId(null)}
                    />
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </motion.div>

      {/* Collapsible Reconciliation History Panel */}
      {recentReconciliations.length > 0 && (
        <motion.div
          variants={itemVariants}
          className="glass-card rounded-2xl md:rounded-3xl border border-slate-100 dark:border-slate-800 shadow-xs overflow-hidden"
        >
          <button
            type="button"
            onClick={() => {
              hapticFeedback('light');
              setShowReconcileHistory((prev) => !prev);
            }}
            className="w-full p-4 md:px-6 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <History size={18} />
              </div>
              <div className="text-right">
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  سجل تسويات الأرصدة ({recentReconciliations.length})
                </h3>
                <p className="text-[11px] text-slate-400 font-semibold">
                  جميع الفروقات المسجّلة تلقائياً في سجل العمليات
                </p>
              </div>
            </div>
            <ChevronDown
              size={18}
              className={cn(
                'text-slate-400 transition-transform shrink-0',
                showReconcileHistory && 'rotate-180'
              )}
            />
          </button>

          <AnimatePresence>
            {showReconcileHistory && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden border-t border-slate-100 dark:border-slate-800"
              >
                <div className="p-4 md:px-6 space-y-2.5">
                  {recentReconciliations.slice(0, 8).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={cn(
                            'w-8 h-8 rounded-xl flex items-center justify-center shrink-0',
                            item.kind === 'surplus'
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                              : 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                          )}
                        >
                          {item.kind === 'surplus' ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-black text-slate-800 dark:text-slate-200 truncate">
                            {item.accountName} •{' '}
                            <span className="font-mono text-[10px] text-slate-400">{item.date}</span>
                          </p>
                          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                            {item.note}
                          </p>
                        </div>
                      </div>

                      <span
                        dir="ltr"
                        className={cn(
                          'text-xs font-black font-mono tabular-nums shrink-0',
                          item.kind === 'surplus'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        )}
                      >
                        {item.kind === 'surplus' ? '+' : '-'}
                        {fmt(item.amount)}
                      </span>
                    </div>
                  ))}

                  <Link
                    to="/transactions"
                    className="mt-1 w-full py-2.5 rounded-xl bg-slate-100 hover:bg-emerald-50 dark:bg-slate-800 dark:hover:bg-emerald-950/40 text-slate-700 hover:text-emerald-700 dark:text-slate-200 text-xs font-black flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <span>عرض جميع العمليات في السجل</span>
                    <ExternalLink size={13} />
                  </Link>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}

      {/* Enhanced Transfer Card with Live Preview */}
      <motion.div
        variants={itemVariants}
        className="glass-card p-4 md:p-6 rounded-2xl md:rounded-3xl border border-slate-100 dark:border-slate-800 shadow-xs space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 md:w-10 md:h-10 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-500">
              <ArrowRightLeft className="size-4 md:size-5" />
            </div>
            <div>
              <h2 className="text-sm md:text-base font-black text-slate-900 dark:text-white">
                تحويل سريع بين الحسابات
              </h2>
              <p className="text-[11px] text-slate-400 font-semibold">
                مع معاينة فورية للرصيدين بعد التحويل
              </p>
            </div>
          </div>

          {fromAcc && fromAcc.balance > 0 && (
            <button
              type="button"
              onClick={() => {
                hapticFeedback('light');
                setTransferAmount(Number(fromAcc.balance.toFixed(3)).toString());
              }}
              className="px-2.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-300 text-[11px] font-black cursor-pointer shrink-0"
            >
              كل الرصيد
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <select
            value={transferFrom}
            onChange={(e) => setTransferFrom(e.target.value)}
            className="w-full px-3.5 py-2.5 md:py-3 rounded-xl md:rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs md:text-sm font-bold outline-none focus:border-indigo-500 transition-all"
          >
            <option value="">من حساب...</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({fmt(a.balance)})
              </option>
            ))}
          </select>

          <select
            value={transferTo}
            onChange={(e) => setTransferTo(e.target.value)}
            className="w-full px-3.5 py-2.5 md:py-3 rounded-xl md:rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs md:text-sm font-bold outline-none focus:border-indigo-500 transition-all"
          >
            <option value="">إلى حساب...</option>
            {accounts
              .filter((a) => a.id !== transferFrom)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({fmt(a.balance)})
                </option>
              ))}
          </select>

          <input
            type="number"
            step="0.001"
            min="0"
            dir="ltr"
            value={transferAmount}
            onChange={(e) => setTransferAmount(e.target.value)}
            placeholder="0.000"
            className="w-full px-3.5 py-2.5 md:py-3 rounded-xl md:rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs md:text-sm font-black font-mono tabular-nums text-center outline-none focus:border-indigo-500 transition-all"
          />

          <button
            type="button"
            disabled={!canTransfer}
            onClick={handleTransfer}
            className="bg-primary-600 hover:bg-primary-700 disabled:opacity-40 text-white py-2.5 md:py-3 rounded-xl md:rounded-2xl font-black text-xs md:text-sm shadow-md shadow-primary-500/20 h-[42px] md:h-[48px] transition-all cursor-pointer"
          >
            تنفيذ التحويل
          </button>
        </div>

        {canTransfer && fromAcc && toAcc && (
          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 text-center">
              <span className="text-[10px] font-bold text-slate-400 block truncate">{fromAcc.name} بعد التحويل</span>
              <span className="text-xs font-black font-mono tabular-nums text-rose-600 dark:text-rose-400" dir="ltr">
                {fmt(fromAcc.balance - parsedTransfer)}
              </span>
            </div>
            <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 text-center">
              <span className="text-[10px] font-bold text-slate-400 block truncate">{toAcc.name} بعد التحويل</span>
              <span className="text-xs font-black font-mono tabular-nums text-emerald-600 dark:text-emerald-400" dir="ltr">
                {fmt(toAcc.balance + parsedTransfer)}
              </span>
            </div>
          </div>
        )}
      </motion.div>

      {/* Add New Account Card */}
      <motion.div
        variants={itemVariants}
        className="glass-card p-4 md:p-6 rounded-2xl md:rounded-3xl border border-slate-100 dark:border-slate-800 shadow-xs"
      >
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 md:w-10 md:h-10 rounded-xl bg-primary-500/10 flex items-center justify-center text-primary-500">
            <Plus className="size-4 md:size-5" />
          </div>
          <h2 className="text-sm md:text-base font-black text-slate-900 dark:text-white">إضافة حساب جديد</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-500 px-1">اسم الحساب</label>
            <input
              type="text"
              value={newAccName}
              onChange={(e) => setNewAccName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 text-slate-900 dark:text-white font-bold text-xs md:text-sm outline-none focus:border-primary-500 transition-all"
              placeholder="مثال: كاش"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-500 px-1">الرصيد الابتدائي</label>
            <input
              type="number"
              step="0.001"
              dir="ltr"
              value={newAccBalance}
              onChange={(e) => setNewAccBalance(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 text-slate-900 dark:text-white font-bold font-mono text-xs md:text-sm outline-none focus:border-primary-500 transition-all"
              placeholder="0.000"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-500 px-1">الأيقونة</label>
            <IconSelect
              value={newAccIcon}
              onChange={setNewAccIcon}
              availableIcons={availableIcons}
              className="w-full !h-[42px] rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-500 px-1">اللون</label>
            <input
              type="color"
              value={newAccColor}
              onChange={(e) => setNewAccColor(e.target.value)}
              className="w-full h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer p-1 bg-white/70 dark:bg-slate-800/70"
            />
          </div>
          <button
            type="button"
            onClick={handleAddAccount}
            className="w-full bg-primary-600 hover:bg-primary-700 text-white py-2.5 rounded-xl font-black transition-all shadow-md shadow-primary-500/20 flex items-center justify-center gap-1.5 h-[42px] text-xs md:text-sm cursor-pointer"
          >
            <Plus size={16} />
            <span>إضافة الحساب</span>
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default AccountManager;
