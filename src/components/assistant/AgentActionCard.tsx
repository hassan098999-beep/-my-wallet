import React, { useState } from 'react';
import {
  Check,
  X,
  Pencil,
  RotateCcw,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowRightLeft,
  HandCoins,
  CreditCard,
  Sparkles,
  Calendar,
  Tag,
  Wallet,
  FileText,
  User,
} from 'lucide-react';
import { Account, Category, Debt } from '../../types';
import { cn, formatCurrency } from '../../utils';
import {
  AgentOperationPayload,
  PendingAgentOperation,
  getOperationTitleArabic,
  isValidISODate,
} from '../../utils/aiAgent';

interface AgentActionCardProps {
  operation: PendingAgentOperation;
  accounts: Account[];
  categories: Category[];
  debts: Debt[];
  currency: string;
  onConfirm: (opId: string, updatedPayload?: AgentOperationPayload) => Promise<void> | void;
  onCancel: (opId: string) => void;
  onUndo: (activityLogId: string, opId: string) => Promise<void> | void;
}

export const AgentActionCard: React.FC<AgentActionCardProps> = ({
  operation,
  accounts,
  categories,
  debts,
  currency,
  onConfirm,
  onCancel,
  onUndo,
}) => {
  const { payload, status, activityLogId } = operation;
  const [isEditing, setIsEditing] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Local edit fields initialized when entering edit mode
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [fromAccountId, setFromAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [source, setSource] = useState('');
  const [personName, setPersonName] = useState('');
  const [direction, setDirection] = useState<'owed_to_me' | 'i_owe'>('i_owe');
  const [debtId, setDebtId] = useState('');

  const openEdit = () => {
    setEditError(null);
    setAmount(String(payload.data.amount));
    setDate(payload.data.date);
    setNote(payload.data.note || '');
    if (payload.type === 'add_expense') {
      setCategoryId(payload.data.categoryId);
      setAccountId(payload.data.accountId);
    } else if (payload.type === 'add_income') {
      setSource(payload.data.source);
      setAccountId(payload.data.accountId);
    } else if (payload.type === 'transfer_between_accounts') {
      setFromAccountId(payload.data.fromAccountId);
      setToAccountId(payload.data.toAccountId);
    } else if (payload.type === 'add_debt') {
      setPersonName(payload.data.personName);
      setDirection(payload.data.direction);
      setAccountId(payload.data.accountId || '');
    } else if (payload.type === 'record_debt_payment') {
      setDebtId(payload.data.debtId);
      setAccountId(payload.data.accountId || '');
    }
    setIsEditing(true);
  };

  const handleSaveAndConfirm = async () => {
    setEditError(null);
    const numAmt = Number(amount.replace(',', '.'));
    if (!Number.isFinite(numAmt) || numAmt <= 0) {
      setEditError('يرجى إدخال مبلغ صحيح أكبر من صفر.');
      return;
    }
    const cleanAmt = Number(numAmt.toFixed(3));
    if (!isValidISODate(date)) {
      setEditError('يرجى اختيار تاريخ صحيح (YYYY-MM-DD).');
      return;
    }

    let nextPayload: AgentOperationPayload;

    if (payload.type === 'add_expense') {
      const cat = categories.find((c) => c.id === categoryId);
      const acc = accounts.find((a) => a.id === accountId);
      if (!cat) {
        setEditError('يرجى اختيار فئة موجودة.');
        return;
      }
      if (!acc) {
        setEditError('يرجى اختيار حساب موجود.');
        return;
      }
      nextPayload = {
        type: 'add_expense',
        data: {
          ...payload.data,
          amount: cleanAmt,
          categoryId: cat.id,
          categoryName: cat.name,
          accountId: acc.id,
          accountName: acc.name,
          date: date.trim(),
          note: note.trim() || cat.name,
        },
      };
    } else if (payload.type === 'add_income') {
      const acc = accounts.find((a) => a.id === accountId);
      if (!source.trim()) {
        setEditError('يرجى إدخال مصدر الدخل.');
        return;
      }
      if (!acc) {
        setEditError('يرجى اختيار حساب موجود.');
        return;
      }
      nextPayload = {
        type: 'add_income',
        data: {
          amount: cleanAmt,
          source: source.trim(),
          accountId: acc.id,
          accountName: acc.name,
          date: date.trim(),
          ...(note.trim() ? { note: note.trim() } : {}),
        },
      };
    } else if (payload.type === 'transfer_between_accounts') {
      const fromAcc = accounts.find((a) => a.id === fromAccountId);
      const toAcc = accounts.find((a) => a.id === toAccountId);
      if (!fromAcc || !toAcc) {
        setEditError('يرجى اختيار حسابين موجودين.');
        return;
      }
      if (fromAcc.id === toAcc.id) {
        setEditError('اختر حسابين مختلفين للتحويل.');
        return;
      }
      nextPayload = {
        type: 'transfer_between_accounts',
        data: {
          amount: cleanAmt,
          fromAccountId: fromAcc.id,
          fromAccountName: fromAcc.name,
          toAccountId: toAcc.id,
          toAccountName: toAcc.name,
          date: date.trim(),
          note: note.trim() || `تحويل من ${fromAcc.name} إلى ${toAcc.name}`,
        },
      };
    } else if (payload.type === 'add_debt') {
      if (!personName.trim()) {
        setEditError('يرجى إدخال اسم الشخص.');
        return;
      }
      const acc = accountId ? accounts.find((a) => a.id === accountId) : undefined;
      nextPayload = {
        type: 'add_debt',
        data: {
          amount: cleanAmt,
          personName: personName.trim(),
          direction,
          date: date.trim(),
          ...(payload.data.dueDate ? { dueDate: payload.data.dueDate } : {}),
          ...(acc ? { accountId: acc.id, accountName: acc.name } : {}),
          ...(note.trim() ? { note: note.trim() } : {}),
        },
      };
    } else {
      const targetDebt = debts.find((d) => d.id === debtId && !d.isSettled);
      if (!targetDebt) {
        setEditError('يرجى اختيار دين مفتوح.');
        return;
      }
      const rem = Number(targetDebt.remainingAmount ?? targetDebt.totalAmount ?? 0);
      if (cleanAmt > rem + 0.0005) {
        setEditError(`المبلغ يتجاوز المتبقي من الدين (${formatCurrency(rem, currency)}).`);
        return;
      }
      const acc = accountId ? accounts.find((a) => a.id === accountId) : undefined;
      nextPayload = {
        type: 'record_debt_payment',
        data: {
          amount: cleanAmt,
          debtId: targetDebt.id,
          personName: targetDebt.personName,
          direction: targetDebt.direction,
          remainingBefore: rem,
          date: date.trim(),
          ...(acc ? { accountId: acc.id, accountName: acc.name } : {}),
          ...(note.trim() ? { note: note.trim() } : {}),
        },
      };
    }

    setIsBusy(true);
    try {
      await onConfirm(operation.id, nextPayload);
      setIsEditing(false);
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmDirect = async () => {
    setIsBusy(true);
    try {
      await onConfirm(operation.id);
    } finally {
      setIsBusy(false);
    }
  };

  const handleUndoClick = async () => {
    if (!activityLogId) return;
    setIsBusy(true);
    try {
      await onUndo(activityLogId, operation.id);
    } finally {
      setIsBusy(false);
    }
  };

  const iconMeta = (() => {
    switch (payload.type) {
      case 'add_expense':
        return { icon: ArrowUpRight, cls: 'bg-rose-500/10 text-rose-600 dark:text-rose-400' };
      case 'add_income':
        return { icon: ArrowDownLeft, cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' };
      case 'transfer_between_accounts':
        return { icon: ArrowRightLeft, cls: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400' };
      case 'add_debt':
        return { icon: HandCoins, cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-400' };
      case 'record_debt_payment':
        return { icon: CreditCard, cls: 'bg-teal-500/10 text-teal-600 dark:text-teal-400' };
    }
  })();
  const OpIcon = iconMeta.icon;

  return (
    <div
      dir="rtl"
      className={cn(
        'p-4 rounded-2xl border shadow-xs text-right space-y-3 transition-colors',
        status === 'pending'
          ? 'bg-white dark:bg-slate-900 border-violet-200 dark:border-violet-800/70'
          : status === 'auto_saved'
          ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/50'
          : status === 'confirmed'
          ? 'bg-emerald-50/40 dark:bg-emerald-950/15 border-emerald-200/80 dark:border-emerald-900/40'
          : 'bg-slate-100/70 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/60 opacity-80'
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className={cn('w-8 h-8 rounded-xl flex items-center justify-center shrink-0', iconMeta.cls)}>
            <OpIcon size={16} />
          </span>
          <div className="min-w-0">
            <span className="text-xs font-black text-slate-900 dark:text-white block truncate">
              {getOperationTitleArabic(payload.type)}
            </span>
            {status === 'pending' && (
              <span className="text-[10px] font-bold text-violet-600 dark:text-violet-400">
                بانتظار تأكيدك قبل الحفظ
              </span>
            )}
            {status === 'auto_saved' && (
              <span className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-700 dark:text-emerald-300">
                <Sparkles size={11} />
                حُفظ تلقائياً (أقل من الحد المحدد)
              </span>
            )}
            {status === 'confirmed' && (
              <span className="text-[10px] font-black text-emerald-700 dark:text-emerald-300">
                تم الحفظ بنجاح
              </span>
            )}
            {status === 'cancelled' && (
              <span className="text-[10px] font-bold text-slate-500">تم الإلغاء — لم يتم الحفظ</span>
            )}
            {status === 'undone' && (
              <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                تم التراجع عن العملية
              </span>
            )}
          </div>
        </div>

        <span
          dir="ltr"
          className="text-sm font-black font-mono tabular-nums text-slate-900 dark:text-white shrink-0"
        >
          {formatCurrency(payload.data.amount, currency)}
        </span>
      </div>

      {/* Details or Inline Edit Form */}
      {!isEditing ? (
        <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-100 dark:border-slate-700/50">
          {payload.type === 'add_expense' && (
            <>
              <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-bold min-w-0">
                <Tag size={12} className="text-slate-400 shrink-0" />
                <span className="truncate">{payload.data.categoryName}</span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-bold min-w-0">
                <Wallet size={12} className="text-slate-400 shrink-0" />
                <span className="truncate">{payload.data.accountName}</span>
              </div>
            </>
          )}

          {payload.type === 'add_income' && (
            <>
              <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-bold min-w-0">
                <Tag size={12} className="text-slate-400 shrink-0" />
                <span className="truncate">{payload.data.source}</span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-bold min-w-0">
                <Wallet size={12} className="text-slate-400 shrink-0" />
                <span className="truncate">{payload.data.accountName}</span>
              </div>
            </>
          )}

          {payload.type === 'transfer_between_accounts' && (
            <div className="col-span-2 flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-bold">
              <Wallet size={12} className="text-slate-400 shrink-0" />
              <span>{payload.data.fromAccountName}</span>
              <span className="text-indigo-500">←</span>
              <span>{payload.data.toAccountName}</span>
            </div>
          )}

          {(payload.type === 'add_debt' || payload.type === 'record_debt_payment') && (
            <>
              <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-bold min-w-0">
                <User size={12} className="text-slate-400 shrink-0" />
                <span className="truncate">
                  {payload.data.personName} (
                  {payload.data.direction === 'owed_to_me' ? 'لي عنده' : 'عليّ له'})
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-bold min-w-0">
                <Wallet size={12} className="text-slate-400 shrink-0" />
                <span className="truncate">{payload.data.accountName || 'بدون حساب محدد'}</span>
              </div>
            </>
          )}

          <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-bold">
            <Calendar size={12} className="text-slate-400 shrink-0" />
            <span dir="ltr" className="font-mono">{payload.data.date}</span>
          </div>

          {payload.data.note && (
            <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium min-w-0">
              <FileText size={12} className="text-slate-400 shrink-0" />
              <span className="truncate">{payload.data.note}</span>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2.5 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[10px] font-bold text-slate-500 space-y-1">
              <span>المبلغ ({currency})</span>
              <input
                type="number"
                min="0.001"
                step="any"
                dir="ltr"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold outline-none focus:ring-2 focus:ring-violet-500"
              />
            </label>
            <label className="text-[10px] font-bold text-slate-500 space-y-1">
              <span>التاريخ</span>
              <input
                type="date"
                dir="ltr"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold outline-none focus:ring-2 focus:ring-violet-500"
              />
            </label>
          </div>

          {payload.type === 'add_expense' && (
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[10px] font-bold text-slate-500 space-y-1">
                <span>الفئة</span>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold outline-none focus:ring-2 focus:ring-violet-500"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </label>
              <label className="text-[10px] font-bold text-slate-500 space-y-1">
                <span>الحساب</span>
                <select
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="w-full px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold outline-none focus:ring-2 focus:ring-violet-500"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </label>
            </div>
          )}

          {payload.type === 'add_income' && (
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[10px] font-bold text-slate-500 space-y-1">
                <span>المصدر</span>
                <input
                  type="text"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold outline-none focus:ring-2 focus:ring-violet-500"
                />
              </label>
              <label className="text-[10px] font-bold text-slate-500 space-y-1">
                <span>الحساب</span>
                <select
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="w-full px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold outline-none focus:ring-2 focus:ring-violet-500"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </label>
            </div>
          )}

          {payload.type === 'transfer_between_accounts' && (
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[10px] font-bold text-slate-500 space-y-1">
                <span>من حساب</span>
                <select
                  value={fromAccountId}
                  onChange={(e) => setFromAccountId(e.target.value)}
                  className="w-full px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold outline-none focus:ring-2 focus:ring-violet-500"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </label>
              <label className="text-[10px] font-bold text-slate-500 space-y-1">
                <span>إلى حساب</span>
                <select
                  value={toAccountId}
                  onChange={(e) => setToAccountId(e.target.value)}
                  className="w-full px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold outline-none focus:ring-2 focus:ring-violet-500"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </label>
            </div>
          )}

          {payload.type === 'add_debt' && (
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[10px] font-bold text-slate-500 space-y-1">
                <span>اسم الشخص</span>
                <input
                  type="text"
                  value={personName}
                  onChange={(e) => setPersonName(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold outline-none focus:ring-2 focus:ring-violet-500"
                />
              </label>
              <label className="text-[10px] font-bold text-slate-500 space-y-1">
                <span>الاتجاه</span>
                <select
                  value={direction}
                  onChange={(e) => setDirection(e.target.value as 'owed_to_me' | 'i_owe')}
                  className="w-full px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold outline-none focus:ring-2 focus:ring-violet-500"
                >
                  <option value="owed_to_me">لي عنده</option>
                  <option value="i_owe">عليّ له</option>
                </select>
              </label>
            </div>
          )}

          {payload.type === 'record_debt_payment' && (
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[10px] font-bold text-slate-500 space-y-1">
                <span>الدين</span>
                <select
                  value={debtId}
                  onChange={(e) => setDebtId(e.target.value)}
                  className="w-full px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold outline-none focus:ring-2 focus:ring-violet-500"
                >
                  {debts
                    .filter((d) => !d.isSettled && (Number(d.remainingAmount) || 0) > 0)
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.personName} ({formatCurrency(d.remainingAmount, currency)})
                      </option>
                    ))}
                </select>
              </label>
              <label className="text-[10px] font-bold text-slate-500 space-y-1">
                <span>الحساب</span>
                <select
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="w-full px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold outline-none focus:ring-2 focus:ring-violet-500"
                >
                  <option value="">بدون ربط بحساب</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </label>
            </div>
          )}

          <label className="text-[10px] font-bold text-slate-500 space-y-1 block">
            <span>ملاحظة</span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold outline-none focus:ring-2 focus:ring-violet-500"
            />
          </label>

          {editError && (
            <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{editError}</p>
          )}
        </div>
      )}

      {operation.errorMessage && (
        <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{operation.errorMessage}</p>
      )}

      {/* Action Buttons */}
      {status === 'pending' && !isEditing && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isBusy}
            onClick={handleConfirmDirect}
            className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Check size={14} />
            <span>تأكيد</span>
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={openEdit}
            className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-violet-50 dark:hover:bg-violet-950/40 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Pencil size={13} />
            <span>تعديل</span>
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onCancel(operation.id)}
            className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-600 dark:text-slate-300 hover:text-rose-600 text-xs font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer"
          >
            <X size={14} />
            <span>إلغاء</span>
          </button>
        </div>
      )}

      {status === 'pending' && isEditing && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isBusy}
            onClick={handleSaveAndConfirm}
            className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Check size={14} />
            <span>حفظ وتأكيد</span>
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => {
              setIsEditing(false);
              setEditError(null);
            }}
            className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold cursor-pointer"
          >
            رجوع
          </button>
        </div>
      )}

      {(status === 'confirmed' || status === 'auto_saved') && activityLogId && (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={isBusy}
            onClick={handleUndoClick}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/70 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60 text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RotateCcw size={13} />
            <span>تراجع</span>
          </button>
        </div>
      )}
    </div>
  );
};

export default AgentActionCard;
