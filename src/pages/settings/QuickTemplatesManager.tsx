import React, { useState, useMemo } from 'react';
import toast from 'react-hot-toast';
import {
  Zap,
  Plus,
  Pencil,
  Trash2,
  ArrowUp,
  ArrowDown,
  Save,
  X,
  Banknote,
  CreditCard,
  ArrowDownUp,
  Pin,
} from 'lucide-react';
import { useAppContext } from '../../store/AppContext';
import { PaymentMethod } from '../../types';
import { cn, formatCurrency, hapticFeedback } from '../../utils';
import { DynamicIcon } from '../../components/DynamicIcon';
import {
  QuickExpenseTemplate,
  loadPinnedTemplates,
  savePinnedTemplates,
  toLocalISODate,
} from '../../components/add-expense/utils';

const PAYMENT_OPTIONS: Array<{ value: PaymentMethod; label: string; icon: React.FC<{ size?: number }> }> = [
  { value: 'cash', label: 'كاش', icon: Banknote },
  { value: 'card', label: 'بطاقة', icon: CreditCard },
  { value: 'transfer', label: 'تحويل', icon: ArrowDownUp },
];

const QuickTemplatesManager: React.FC = () => {
  const { categories, accounts, currency, addExpense } = useAppContext();

  const [templates, setTemplates] = useState<QuickExpenseTemplate[]>(() => loadPinnedTemplates());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [note, setNote] = useState('');

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const selectedCategory = categoryMap.get(categoryId);

  const persist = (next: QuickExpenseTemplate[]) => {
    setTemplates(next);
    savePinnedTemplates(next);
  };

  const resetForm = () => {
    setEditingId(null);
    setLabel('');
    setAmount('');
    setCategoryId(categories[0]?.id || '');
    setSubcategoryId('');
    setAccountId(accounts[0]?.id || '');
    setPaymentMethod('cash');
    setNote('');
  };

  const openCreate = () => {
    hapticFeedback('light');
    resetForm();
    setIsFormOpen(true);
  };

  const openEdit = (tpl: QuickExpenseTemplate) => {
    hapticFeedback('light');
    setEditingId(tpl.id);
    setLabel(tpl.label);
    setAmount(String(tpl.amount));
    setCategoryId(tpl.categoryId || categories[0]?.id || '');
    setSubcategoryId(tpl.subcategoryId || '');
    setAccountId(tpl.accountId || '');
    setPaymentMethod(tpl.paymentMethod || 'cash');
    setNote(tpl.note || '');
    setIsFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFloat(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      toast.error('يرجى إدخال مبلغ صحيح أكبر من صفر');
      return;
    }
    if (!categoryId) {
      toast.error('يرجى اختيار فئة للقالب');
      return;
    }
    const cleanLabel = label.trim() || categoryMap.get(categoryId)?.name || 'مصروف سريع';
    const nextItem: QuickExpenseTemplate = {
      id: editingId || `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: cleanLabel,
      amount: Number(numericAmount.toFixed(3)),
      categoryId,
      subcategoryId: subcategoryId || undefined,
      accountId: accountId || undefined,
      paymentMethod,
      note: note.trim(),
      isPinned: true,
    };

    if (editingId) {
      persist(templates.map((t) => (t.id === editingId ? nextItem : t)));
      toast.success('تم تحديث القالب السريع');
    } else {
      persist([nextItem, ...templates]);
      toast.success('تمت إضافة القالب السريع');
    }
    hapticFeedback('success');
    setIsFormOpen(false);
    resetForm();
  };

  const handleDelete = (tpl: QuickExpenseTemplate) => {
    hapticFeedback('medium');
    const prevList = templates;
    persist(templates.filter((t) => t.id !== tpl.id));
    toast(
      (t) => (
        <div className="flex items-center gap-3 text-xs font-bold" dir="rtl">
          <span>تم حذف «{tpl.label}»</span>
          <button
            type="button"
            onClick={() => {
              persist(prevList);
              toast.dismiss(t.id);
              toast.success('تمت استعادة القالب');
            }}
            className="px-2.5 py-1 rounded-lg bg-emerald-500 text-white font-black cursor-pointer"
          >
            تراجع
          </button>
        </div>
      ),
      { duration: 5000 }
    );
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= templates.length) return;
    hapticFeedback('light');
    const copy = [...templates];
    [copy[index], copy[targetIdx]] = [copy[targetIdx], copy[index]];
    persist(copy);
  };

  const handleQuickLog = async (tpl: QuickExpenseTemplate) => {
    hapticFeedback('success');
    await addExpense({
      amount: tpl.amount,
      categoryId: tpl.categoryId,
      subcategoryId: tpl.subcategoryId,
      accountId: tpl.accountId || accounts[0]?.id,
      date: toLocalISODate(),
      paymentMethod: tpl.paymentMethod,
      note: tpl.note || tpl.label,
    });
  };

  return (
    <div className="space-y-5 text-right" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Zap size={20} />
          </div>
          <div>
            <h2 className="text-base font-black text-slate-900 dark:text-white">القوالب السريعة للمصاريف</h2>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              جهّز مصاريفك اليومية المتكررة (قهوة، خبز، نقل...) لتسجيلها بنقرة واحدة من نافذة الإضافة.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black shadow-sm transition-all cursor-pointer shrink-0"
        >
          <Plus size={16} />
          <span>قالب جديد</span>
        </button>
      </div>

      {/* Create / Edit Form */}
      {isFormOpen && (
        <form
          onSubmit={handleSave}
          className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              {editingId ? 'تعديل القالب السريع' : 'إنشاء قالب سريع جديد'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setIsFormOpen(false);
                resetForm();
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              aria-label="إغلاق النموذج"
            >
              <X size={18} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">اسم القالب</label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="مثال: قهوة الصباح"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/40"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">المبلغ ({currency})</label>
              <input
                type="number"
                step="0.001"
                min="0.001"
                dir="ltr"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.000"
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-mono tabular-nums font-black text-slate-900 dark:text-white text-right focus:outline-none focus:ring-2 focus:ring-amber-500/40"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">الفئة</label>
              <select
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setSubcategoryId('');
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/40"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">الحساب الافتراضي</label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/40"
              >
                <option value="">حسب آخر استخدام</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            {selectedCategory?.subcategories && selectedCategory.subcategories.length > 0 && (
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">تصنيف فرعي (اختياري)</label>
                <select
                  value={subcategoryId}
                  onChange={(e) => setSubcategoryId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                >
                  <option value="">بدون</option>
                  {selectedCategory.subcategories.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">طريقة الدفع</label>
              <div className="grid grid-cols-3 gap-1.5">
                {PAYMENT_OPTIONS.map(({ value, label: payLabel, icon: Icon }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setPaymentMethod(value)}
                    className={cn(
                      'py-2.5 px-2 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1 cursor-pointer',
                      paymentMethod === value
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    )}
                  >
                    <Icon size={13} />
                    <span>{payLabel}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600 dark:text-slate-300">ملاحظة افتراضية (اختياري)</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="تظهر تلقائياً عند استخدام القالب"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/40"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setIsFormOpen(false);
                resetForm();
              }}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-sm cursor-pointer"
            >
              <Save size={15} />
              <span>{editingId ? 'حفظ التعديلات' : 'إضافة القالب'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Templates List */}
      {templates.length === 0 ? (
        <div className="py-12 px-4 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 mx-auto flex items-center justify-center">
            <Pin size={22} />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-black text-slate-800 dark:text-slate-200">لا توجد قوالب مثبّتة بعد</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              أضف مصاريفك اليومية المعتادة لتظهر في شريط الإضافة السريعة وتسجلها بضغطة واحدة.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black cursor-pointer"
          >
            <Plus size={15} />
            <span>إنشاء أول قالب</span>
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {templates.map((tpl, idx) => {
            const cat = categoryMap.get(tpl.categoryId);
            const acc = tpl.accountId ? accountMap.get(tpl.accountId) : undefined;
            const payLabel = PAYMENT_OPTIONS.find((p) => p.value === tpl.paymentMethod)?.label || 'كاش';
            return (
              <div
                key={tpl.id}
                className="p-3.5 rounded-2xl bg-white dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: cat?.color || '#f59e0b' }}
                  >
                    <DynamicIcon name={cat?.icon || 'Zap'} size={18} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
                        {tpl.label || cat?.name || 'قالب سريع'}
                      </h4>
                      <span
                        dir="ltr"
                        className="text-xs font-mono tabular-nums font-black text-emerald-600 dark:text-emerald-400 shrink-0"
                      >
                        {formatCurrency(tpl.amount, currency)}
                      </span>
                    </div>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {cat?.name || 'فئة'}
                      {tpl.subcategoryId ? ` • ${tpl.subcategoryId}` : ''}
                      {acc ? ` • ${acc.name}` : ''}
                      {` • ${payLabel}`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 self-end sm:self-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => handleQuickLog(tpl)}
                    title="تسجيل اليوم"
                    className="px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60 hover:bg-emerald-100 text-[11px] font-black flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={13} />
                    <span>سجّل الآن</span>
                  </button>

                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMove(idx, -1)}
                    aria-label="تحريك لأعلى"
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ArrowUp size={14} />
                  </button>

                  <button
                    type="button"
                    disabled={idx === templates.length - 1}
                    onClick={() => handleMove(idx, 1)}
                    aria-label="تحريك لأسفل"
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ArrowDown size={14} />
                  </button>

                  <button
                    type="button"
                    onClick={() => openEdit(tpl)}
                    aria-label="تعديل القالب"
                    className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100 cursor-pointer"
                  >
                    <Pencil size={14} />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(tpl)}
                    aria-label="حذف القالب"
                    className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default QuickTemplatesManager;
