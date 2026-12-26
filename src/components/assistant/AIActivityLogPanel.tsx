import React from 'react';
import {
  RotateCcw,
  Sparkles,
  History,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowRightLeft,
  HandCoins,
  CreditCard,
  CheckCircle2,
} from 'lucide-react';
import { cn, formatCurrency } from '../../utils';
import { AIActivityEntry } from '../../utils/aiAgent';

interface AIActivityLogPanelProps {
  entries: AIActivityEntry[];
  currency: string;
  onUndo: (entryId: string) => Promise<void> | void;
}

export const AIActivityLogPanel: React.FC<AIActivityLogPanelProps> = ({
  entries,
  currency,
  onUndo,
}) => {
  if (entries.length === 0) {
    return (
      <div
        dir="rtl"
        className="flex-1 flex flex-col items-center justify-center p-10 bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200/80 dark:border-slate-800 shadow-lg text-center min-h-[420px]"
      >
        <div className="w-14 h-14 rounded-2xl bg-violet-500/10 text-violet-600 dark:text-violet-400 flex items-center justify-center mb-3">
          <History size={26} />
        </div>
        <h3 className="text-sm font-black text-slate-900 dark:text-white">
          سجل عمليات الذكاء فارغ حالياً
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm leading-relaxed">
          كل عملية يسجلها المساعد المالي بعد تأكيدك (أو تلقائياً عند تفعيل الوضع التلقائي) تظهر هنا مع زر تراجع فوري.
        </p>
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      className="flex-1 bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200/80 dark:border-slate-800 shadow-lg overflow-hidden"
    >
      <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-400 flex items-center justify-center">
            <History size={18} />
          </span>
          <div>
            <h2 className="text-sm font-black text-slate-900 dark:text-white">
              سجل عمليات الذكاء
            </h2>
            <p className="text-[10px] font-bold text-slate-400">
              {entries.length} عملية مسجلة — يمكنك التراجع عن أي عملية في أي وقت
            </p>
          </div>
        </div>
      </div>

      <div className="p-4 md:p-6 space-y-3 max-h-[600px] overflow-y-auto">
        {entries.map((entry) => {
          const iconMeta = (() => {
            switch (entry.operationType) {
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
          const Icon = iconMeta.icon;
          const timeStr = (() => {
            try {
              return new Date(entry.executedAt).toLocaleString('ar-TN', {
                dateStyle: 'short',
                timeStyle: 'short',
              });
            } catch {
              return entry.date;
            }
          })();

          return (
            <div
              key={entry.id}
              className={cn(
                'p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors',
                entry.undone
                  ? 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/60 opacity-75'
                  : 'bg-slate-50/50 dark:bg-slate-800/60 border-slate-200/80 dark:border-slate-700'
              )}
            >
              <div className="flex items-start gap-3 min-w-0">
                <span className={cn('w-9 h-9 rounded-xl flex items-center justify-center shrink-0', iconMeta.cls)}>
                  <Icon size={17} />
                </span>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-black text-slate-900 dark:text-white">
                      {entry.title}
                    </span>
                    {entry.autoSaved ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                        <Sparkles size={10} />
                        تلقائي
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-700 dark:text-violet-300">
                        <CheckCircle2 size={10} />
                        مؤكد
                      </span>
                    )}
                    {entry.undone && (
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
                        تم التراجع
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    {entry.summary}
                  </p>
                  <p className="text-[10px] font-medium text-slate-400">
                    تاريخ العملية: <span dir="ltr" className="font-mono">{entry.date}</span> • نُفذت: {timeStr}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                <span
                  dir="ltr"
                  className={cn(
                    'text-sm font-black font-mono tabular-nums',
                    entry.undone ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'
                  )}
                >
                  {formatCurrency(entry.amount, currency)}
                </span>

                {!entry.undone && (
                  <button
                    type="button"
                    onClick={() => onUndo(entry.id)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/70 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60 text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RotateCcw size={13} />
                    <span>تراجع</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default AIActivityLogPanel;
