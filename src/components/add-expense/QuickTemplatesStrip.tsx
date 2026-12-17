import React, { useState } from 'react';
import { Pin, Zap, Plus, X, History } from 'lucide-react';
import { Category } from '../../types';
import { cn, formatCurrency, hapticFeedback } from '../../utils';
import { DynamicIcon } from '../DynamicIcon';
import { QuickExpenseTemplate } from './utils';

interface QuickTemplatesStripProps {
  pinnedTemplates: QuickExpenseTemplate[];
  frequentPresets: QuickExpenseTemplate[];
  categories: Category[];
  currency: string;
  loading: boolean;
  onApply: (template: QuickExpenseTemplate) => void;
  onQuickLog: (template: QuickExpenseTemplate) => void;
  onRemovePinned: (id: string) => void;
}

export const QuickTemplatesStrip: React.FC<QuickTemplatesStripProps> = ({
  pinnedTemplates,
  frequentPresets,
  categories,
  currency,
  loading,
  onApply,
  onQuickLog,
  onRemovePinned,
}) => {
  const [isManaging, setIsManaging] = useState(false);

  const combined = [...pinnedTemplates, ...frequentPresets];
  if (combined.length === 0) return null;

  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
          {pinnedTemplates.length > 0 ? (
            <Pin size={12} className="text-amber-500" />
          ) : (
            <History size={12} className="text-emerald-500" />
          )}
          <span>
            {pinnedTemplates.length > 0 && frequentPresets.length > 0
              ? 'المثبّتة والأكثر تكراراً'
              : pinnedTemplates.length > 0
              ? 'قوالب سريعة مثبّتة'
              : 'مصاريف متكررة مؤخراً'}
          </span>
          <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 hidden sm:inline">
            • اضغط للتعبئة أو + للتسجيل الفوري
          </span>
        </div>

        {pinnedTemplates.length > 0 && (
          <button
            type="button"
            onClick={() => {
              hapticFeedback('light');
              setIsManaging((prev) => !prev);
            }}
            className="text-[11px] font-bold text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 transition-colors cursor-pointer"
          >
            {isManaging ? 'تم' : 'إدارة'}
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {combined.map((item) => {
          const cat = categoryMap.get(item.categoryId);
          const color = cat?.color || '#64748b';
          const icon = cat?.icon || 'Circle';
          const displayLabel = item.label || cat?.name || 'مصروف';

          return (
            <div
              key={item.id}
              className={cn(
                'inline-flex items-center rounded-xl border transition-all shrink-0 overflow-hidden',
                item.isPinned
                  ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-200/80 dark:border-amber-800/50'
                  : 'bg-slate-50 dark:bg-slate-900/90 border-slate-200/80 dark:border-slate-800'
              )}
            >
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  hapticFeedback('light');
                  onApply(item);
                }}
                className="flex items-center gap-2 py-1.5 pr-2 pl-2.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors cursor-pointer text-right disabled:opacity-60"
              >
                <span
                  className="w-6 h-6 rounded-lg flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: color }}
                >
                  <DynamicIcon name={icon} size={13} />
                </span>
                <span className="flex flex-col leading-tight max-w-[115px]">
                  <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate">
                    {displayLabel}
                  </span>
                  <span
                    dir="ltr"
                    className="text-[10px] font-mono tabular-nums font-bold text-slate-500 dark:text-slate-400 text-right"
                  >
                    {formatCurrency(item.amount, currency)}
                  </span>
                </span>
              </button>

              {isManaging && item.isPinned ? (
                <button
                  type="button"
                  aria-label={`حذف قالب ${displayLabel}`}
                  onClick={() => {
                    hapticFeedback('light');
                    onRemovePinned(item.id);
                    if (pinnedTemplates.length <= 1) setIsManaging(false);
                  }}
                  className="h-full px-2 py-2.5 border-r border-amber-200/70 dark:border-amber-800/50 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                >
                  <X size={13} />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={loading}
                  title={`تسجيل "${displayLabel}" فوراً`}
                  aria-label={`تسجيل ${displayLabel} فوراً`}
                  onClick={() => {
                    hapticFeedback('medium');
                    onQuickLog(item);
                  }}
                  className={cn(
                    'h-full px-2 py-2.5 border-r transition-colors cursor-pointer disabled:opacity-50',
                    item.isPinned
                      ? 'border-amber-200/70 dark:border-amber-800/50 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/40'
                      : 'border-slate-200/70 dark:border-slate-800 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                  )}
                >
                  {item.isPinned ? <Zap size={13} /> : <Plus size={13} strokeWidth={2.75} />}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
