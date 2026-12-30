import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowLeftRight, Plus, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Category } from '../../types';
import { formatCurrency, hapticFeedback } from '../../utils';
import { QuickExpenseTemplate, loadPinnedTemplates, formatCleanNumber } from '../add-expense/utils';
import { QuickModalTemplate } from '../../store/AppContext';
import { DynamicIcon } from '../DynamicIcon';

interface DashboardQuickActionsProps {
  categories: Category[];
  currency: string;
  hideBalances?: boolean;
  hideTemplatesRow?: boolean;
  onAddExpense: () => void;
  onAddIncome: () => void;
  onTransfer: () => void;
  onApplyTemplate: (template: QuickModalTemplate) => void;
}

export const DashboardQuickActions: React.FC<DashboardQuickActionsProps> = React.memo(
  ({
    categories,
    currency,
    hideBalances = false,
    hideTemplatesRow = false,
    onAddExpense,
    onAddIncome,
    onTransfer,
    onApplyTemplate,
  }) => {
    const [pinnedTemplates, setPinnedTemplates] = useState<QuickExpenseTemplate[]>(loadPinnedTemplates);

    useEffect(() => {
      const handleTemplatesChanged = (e: Event) => {
        const custom = e as CustomEvent<QuickExpenseTemplate[]>;
        if (Array.isArray(custom.detail)) {
          setPinnedTemplates(custom.detail);
        } else {
          setPinnedTemplates(loadPinnedTemplates());
        }
      };
      window.addEventListener('masarifi:quickTemplatesChanged', handleTemplatesChanged);
      return () => {
        window.removeEventListener('masarifi:quickTemplatesChanged', handleTemplatesChanged);
      };
    }, []);

    const categoryMap = useMemo(() => {
      const map = new Map<string, Category>();
      for (const c of categories) map.set(c.id, c);
      return map;
    }, [categories]);

    const visibleTemplates = useMemo(
      () => pinnedTemplates.filter((t) => categoryMap.has(t.categoryId)).slice(0, 6),
      [pinnedTemplates, categoryMap]
    );

    return (
      <section
        aria-label="اختصارات سريعة"
        className="space-y-2.5"
        dir="rtl"
      >
        {/* Primary 3 Quick Action Buttons */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => {
              hapticFeedback('light');
              onAddExpense();
            }}
            className="flex items-center justify-center gap-2 py-3 px-2.5 sm:px-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-rose-300 dark:hover:border-rose-700/70 hover:bg-rose-50/50 dark:hover:bg-rose-950/20 text-slate-800 dark:text-slate-100 shadow-2xs transition-colors cursor-pointer active:scale-[0.98]"
          >
            <span className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <Plus size={17} strokeWidth={2.5} />
            </span>
            <span className="text-[11px] sm:text-xs font-extrabold truncate">مصروف جديد</span>
          </button>

          <button
            type="button"
            onClick={() => {
              hapticFeedback('light');
              onAddIncome();
            }}
            className="flex items-center justify-center gap-2 py-3 px-2.5 sm:px-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700/70 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20 text-slate-800 dark:text-slate-100 shadow-2xs transition-colors cursor-pointer active:scale-[0.98]"
          >
            <span className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <ArrowDownLeft size={17} strokeWidth={2.5} />
            </span>
            <span className="text-[11px] sm:text-xs font-extrabold truncate">إضافة دخل</span>
          </button>

          <button
            type="button"
            onClick={() => {
              hapticFeedback('light');
              onTransfer();
            }}
            className="flex items-center justify-center gap-2 py-3 px-2.5 sm:px-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700/70 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/20 text-slate-800 dark:text-slate-100 shadow-2xs transition-colors cursor-pointer active:scale-[0.98]"
          >
            <span className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <ArrowLeftRight size={16} strokeWidth={2.3} />
            </span>
            <span className="text-[11px] sm:text-xs font-extrabold truncate">تحويل</span>
          </button>
        </div>

        {/* Pinned Instant Templates Row */}
        {!hideTemplatesRow && visibleTemplates.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-black text-slate-400 dark:text-slate-500 shrink-0 pl-1">
              <Zap size={12} className="text-amber-500" />
              قوالب فورية:
            </span>
            {visibleTemplates.map((tpl) => {
              const cat = categoryMap.get(tpl.categoryId);
              const color = cat?.color || '#10b981';
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    hapticFeedback('light');
                    onApplyTemplate({
                      categoryId: tpl.categoryId,
                      subcategoryId: tpl.subcategoryId,
                      amount: formatCleanNumber(tpl.amount),
                      note: tpl.note || tpl.label,
                      accountId: tpl.accountId,
                      paymentMethod: tpl.paymentMethod,
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-amber-300 dark:hover:border-amber-700/70 text-[11px] font-bold text-slate-700 dark:text-slate-200 shadow-2xs whitespace-nowrap shrink-0 transition-colors cursor-pointer active:scale-[0.98]"
                >
                  <span
                    className="w-5 h-5 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${color}18`, color }}
                  >
                    <DynamicIcon name={cat?.icon || 'Zap'} size={12} />
                  </span>
                  <span>{tpl.label || cat?.name || 'قالب'}</span>
                  <span
                    dir="ltr"
                    className="text-[10px] font-mono tabular-nums font-extrabold text-slate-500 dark:text-slate-400"
                  >
                    {hideBalances ? '•••' : formatCurrency(tpl.amount, currency)}
                  </span>
                </button>
              );
            })}
            <Link
              to="/settings?tab=templates"
              className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap shrink-0 px-2"
            >
              إدارة
            </Link>
          </div>
        )}
      </section>
    );
  }
);

DashboardQuickActions.displayName = 'DashboardQuickActions';

export default DashboardQuickActions;
