import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  X,
  FileJson,
  GitMerge,
  RefreshCw,
  Receipt,
  TrendingUp,
  Tags,
  Wallet,
  PieChart,
  Target,
  HandCoins,
  Users,
  CalendarClock,
  TriangleAlert,
  CheckCircle2,
} from 'lucide-react';
import { cn, hapticFeedback } from '../../utils';

export type ImportMode = 'merge' | 'replace';

export interface ImportCounts {
  expenses: number;
  income: number;
  categories: number;
  accounts: number;
  budgets: number;
  goals: number;
  debts: number;
  gamaeyaList: number;
  recurringExpenses: number;
}

interface ImportPreviewModalProps {
  isOpen: boolean;
  fileName: string;
  parsed: Record<string, any> | null;
  currentCounts: ImportCounts;
  newCounts?: Partial<ImportCounts>;
  onClose: () => void;
  onConfirm: (mode: ImportMode) => void;
}

interface RowMeta {
  key: keyof ImportCounts;
  label: string;
  icon: React.FC<{ size?: number; className?: string }>;
  colorClass: string;
}

const ROW_ITEMS: RowMeta[] = [
  { key: 'expenses', label: 'المصاريف', icon: Receipt, colorClass: 'text-rose-500 bg-rose-50 dark:bg-rose-950/30' },
  { key: 'income', label: 'الدخل', icon: TrendingUp, colorClass: 'text-emerald-500 bg-emerald-50 dark:bg-emerald-950/30' },
  { key: 'categories', label: 'الفئات', icon: Tags, colorClass: 'text-amber-500 bg-amber-50 dark:bg-amber-950/30' },
  { key: 'accounts', label: 'الحسابات', icon: Wallet, colorClass: 'text-blue-500 bg-blue-50 dark:bg-blue-950/30' },
  { key: 'budgets', label: 'الميزانيات', icon: PieChart, colorClass: 'text-indigo-500 bg-indigo-50 dark:bg-indigo-950/30' },
  { key: 'goals', label: 'الأهداف والحصالة', icon: Target, colorClass: 'text-teal-500 bg-teal-50 dark:bg-teal-950/30' },
  { key: 'debts', label: 'الديون', icon: HandCoins, colorClass: 'text-orange-500 bg-orange-50 dark:bg-orange-950/30' },
  { key: 'gamaeyaList', label: 'الجمعيات', icon: Users, colorClass: 'text-purple-500 bg-purple-50 dark:bg-purple-950/30' },
  { key: 'recurringExpenses', label: 'الالتزامات المتكررة', icon: CalendarClock, colorClass: 'text-cyan-500 bg-cyan-50 dark:bg-cyan-950/30' },
];

export const getBackupCounts = (parsed: Record<string, any> | null): ImportCounts => {
  if (!parsed) {
    return {
      expenses: 0,
      income: 0,
      categories: 0,
      accounts: 0,
      budgets: 0,
      goals: 0,
      debts: 0,
      gamaeyaList: 0,
      recurringExpenses: 0,
    };
  }
  const gamaeya = Array.isArray(parsed.gamaeyaList)
    ? parsed.gamaeyaList
    : Array.isArray(parsed.gamaeyas)
    ? parsed.gamaeyas
    : [];

  return {
    expenses: Array.isArray(parsed.expenses) ? parsed.expenses.length : 0,
    income: Array.isArray(parsed.income) ? parsed.income.length : 0,
    categories: Array.isArray(parsed.categories) ? parsed.categories.length : 0,
    accounts: Array.isArray(parsed.accounts) ? parsed.accounts.length : 0,
    budgets: Array.isArray(parsed.budgets) ? parsed.budgets.length : 0,
    goals: Array.isArray(parsed.goals) ? parsed.goals.length : 0,
    debts: Array.isArray(parsed.debts) ? parsed.debts.length : 0,
    gamaeyaList: gamaeya.length,
    recurringExpenses: Array.isArray(parsed.recurringExpenses) ? parsed.recurringExpenses.length : 0,
  };
};

export const ImportPreviewModal: React.FC<ImportPreviewModalProps> = ({
  isOpen,
  fileName,
  parsed,
  currentCounts,
  newCounts,
  onClose,
  onConfirm,
}) => {
  const [mode, setMode] = useState<ImportMode>('merge');

  useEffect(() => {
    if (isOpen) setMode('merge');
  }, [isOpen, fileName]);

  if (typeof document === 'undefined') return null;

  const incomingCounts = getBackupCounts(parsed);
  const totalIncoming = Object.values(incomingCounts).reduce((sum, n) => sum + n, 0);
  const totalNew = newCounts
    ? Object.values(newCounts).reduce((sum, n) => sum + (n || 0), 0)
    : totalIncoming;
  const hasSettingsInBackup = Boolean(
    parsed &&
      (parsed.currency ||
        parsed.userName ||
        parsed.dailyBudget ||
        parsed.theme ||
        parsed.accentColor ||
        parsed.darkTone ||
        parsed.fontScale ||
        parsed.density)
  );

  return createPortal(
    <AnimatePresence>
      {isOpen && parsed && (
        <div
          key="import-preview-modal"
          onClick={onClose}
          className="fixed inset-0 z-[210] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm font-tajawal"
          dir="rtl"
        >
          <motion.div
            initial={{ scale: 0.94, opacity: 0, y: 12 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.94, opacity: 0, y: 12 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 w-full max-w-lg max-h-[90dvh] flex flex-col rounded-3xl shadow-2xl border border-slate-100 dark:border-slate-800 text-right overflow-hidden"
          >
            {/* Header */}
            <div className="p-5 pb-4 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3 shrink-0">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0">
                  <FileJson size={22} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-snug">
                    معاينة النسخة الاحتياطية
                  </h3>
                  <p
                    className="text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate mt-0.5"
                    dir="auto"
                    title={fileName}
                  >
                    {fileName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق المعاينة"
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
              >
                <X size={20} />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              {/* Summary Badge */}
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
                <div className="flex items-center gap-2 text-xs font-black text-slate-700 dark:text-slate-200">
                  <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
                  <span>تمت قراءة الملف بنجاح</span>
                </div>
                <span className="text-xs font-black text-primary-600 dark:text-primary-400">
                  <span dir="ltr" className="font-mono tabular-nums">{totalIncoming}</span> سجل إجمالاً
                </span>
              </div>

              {totalIncoming === 0 && (
                <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-center gap-2.5 text-amber-800 dark:text-amber-300 text-xs font-bold">
                  <TriangleAlert size={16} className="shrink-0" />
                  <span>هذا الملف لا يحتوي على سجلات مالية (مصاريف أو دخل أو أهداف). تأكد من اختيار الملف الصحيح.</span>
                </div>
              )}

              {/* Import Mode Selector */}
              <div className="space-y-2">
                <p className="text-xs font-black text-slate-700 dark:text-slate-200">
                  اختر طريقة الاستيراد:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      hapticFeedback('light');
                      setMode('merge');
                    }}
                    className={cn(
                      'p-3.5 rounded-2xl border text-right transition-all cursor-pointer flex flex-col gap-1.5',
                      mode === 'merge'
                        ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/40 hover:border-slate-300 dark:hover:border-slate-600'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-black text-xs text-slate-900 dark:text-white">
                        <GitMerge size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>دمج مع الحالية</span>
                      </div>
                      <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                        موصى به
                      </span>
                    </div>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 leading-relaxed">
                      يضيف السجلات الجديدة فقط دون تكرار، ويحتفظ ببياناتك وإعداداتك الحالية.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      hapticFeedback('light');
                      setMode('replace');
                    }}
                    className={cn(
                      'p-3.5 rounded-2xl border text-right transition-all cursor-pointer flex flex-col gap-1.5',
                      mode === 'replace'
                        ? 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/30 ring-2 ring-rose-500/20'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/40 hover:border-slate-300 dark:hover:border-slate-600'
                    )}
                  >
                    <div className="flex items-center gap-1.5 font-black text-xs text-slate-900 dark:text-white">
                      <RefreshCw size={15} className="text-rose-600 dark:text-rose-400 shrink-0" />
                      <span>استبدال كامل</span>
                    </div>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 leading-relaxed">
                      يستبدل جميع السجلات الحالية بمحتوى الملف{hasSettingsInBackup ? ' مع الإعدادات والمظهر' : ''}.
                    </p>
                  </button>
                </div>
              </div>

              {/* Counts Comparison Table */}
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
                <div className="grid grid-cols-12 px-3.5 py-2 bg-slate-50 dark:bg-slate-800/80 text-[11px] font-black text-slate-500 dark:text-slate-400 border-b border-slate-200/80 dark:border-slate-700/80">
                  <span className="col-span-5">القسم</span>
                  <span className="col-span-2 text-center">الحالي</span>
                  <span className="col-span-2 text-center">في الملف</span>
                  <span className="col-span-3 text-left">
                    {mode === 'merge' ? 'سيُضاف' : 'بعد الاستبدال'}
                  </span>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {ROW_ITEMS.map(({ key, label, icon: Icon, colorClass }) => {
                    const currentVal = currentCounts[key];
                    const incomingVal = incomingCounts[key];
                    const addedVal = newCounts?.[key] ?? incomingVal;
                    const isEmptyBoth = currentVal === 0 && incomingVal === 0;
                    return (
                      <div
                        key={key}
                        className={cn(
                          'grid grid-cols-12 items-center px-3.5 py-2 text-xs',
                          isEmptyBoth ? 'opacity-50' : ''
                        )}
                      >
                        <div className="col-span-5 flex items-center gap-2 min-w-0">
                          <span className={cn('w-6 h-6 rounded-lg flex items-center justify-center shrink-0', colorClass)}>
                            <Icon size={13} />
                          </span>
                          <span className="font-bold text-slate-800 dark:text-slate-200 truncate">
                            {label}
                          </span>
                        </div>
                        <span
                          dir="ltr"
                          className="col-span-2 text-center font-mono tabular-nums font-bold text-slate-500 dark:text-slate-400"
                        >
                          {currentVal}
                        </span>
                        <span
                          dir="ltr"
                          className="col-span-2 text-center font-mono tabular-nums font-black text-slate-900 dark:text-white"
                        >
                          {incomingVal}
                        </span>
                        <span
                          dir="ltr"
                          className={cn(
                            'col-span-3 text-left font-mono tabular-nums font-black',
                            mode === 'merge'
                              ? addedVal > 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-400'
                              : incomingVal > 0
                              ? 'text-primary-600 dark:text-primary-400'
                              : 'text-slate-400'
                          )}
                        >
                          {mode === 'merge'
                            ? addedVal > 0
                              ? `+${addedVal}`
                              : '0'
                            : incomingVal > 0
                            ? `${incomingVal}`
                            : '0'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {mode === 'replace' && (
                <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 flex items-start gap-2.5 text-rose-700 dark:text-rose-300 text-[11px] font-bold leading-relaxed">
                  <TriangleAlert size={16} className="shrink-0 mt-0.5" />
                  <span>
                    تنبيه: سيؤدي الاستبدال الكامل إلى الكتابة فوق السجلات الحالية للأقسام الموجودة داخل الملف. يمكنك اختيار «دمج مع الحالية» للاحتفاظ بكل بياناتك.
                  </span>
                </div>
              )}

              {mode === 'merge' && totalNew === 0 && totalIncoming > 0 && (
                <div className="p-3 rounded-2xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 text-blue-700 dark:text-blue-300 text-[11px] font-bold">
                  جميع السجلات الموجودة في هذا الملف مضافة بالفعل في التطبيق. لن يتم إنشاء أي تكرار.
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 sm:p-5 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-3 shrink-0 bg-white dark:bg-slate-900">
              <button
                type="button"
                onClick={onClose}
                className="py-3 rounded-2xl font-black text-xs sm:text-sm text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  hapticFeedback(mode === 'replace' ? 'medium' : 'success');
                  onConfirm(mode);
                }}
                disabled={totalIncoming === 0}
                className={cn(
                  'py-3 rounded-2xl font-black text-xs sm:text-sm text-white shadow-lg transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
                  mode === 'merge'
                    ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20'
                    : 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/20'
                )}
              >
                {mode === 'merge' ? `تأكيد الدمج (+${totalNew})` : 'تأكيد الاستبدال'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
