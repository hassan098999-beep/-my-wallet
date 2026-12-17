import React, { useState } from 'react';
import { CheckCircle2, Undo2, ChevronDown, ChevronUp } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { formatCurrency, hapticFeedback } from '../../utils';
import { DynamicIcon } from '../DynamicIcon';
import { SessionEntry } from './utils';

interface SessionBatchStripProps {
  entries: SessionEntry[];
  currency: string;
  onUndo: (entry: SessionEntry) => void;
}

function formatArabicCount(count: number): string {
  if (count === 1) return 'عملية واحدة';
  if (count === 2) return 'عمليتان';
  if (count >= 3 && count <= 10) return `${count} عمليات`;
  return `${count} عملية`;
}

export const SessionBatchStrip: React.FC<SessionBatchStripProps> = ({
  entries,
  currency,
  onUndo,
}) => {
  const [expanded, setExpanded] = useState(false);

  if (entries.length === 0) return null;

  const latest = entries[0];
  const totalAmount = entries.reduce((sum, item) => sum + item.amount, 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      className="rounded-xl bg-emerald-50/90 dark:bg-emerald-950/35 border border-emerald-200/80 dark:border-emerald-800/60 overflow-hidden shrink-0"
    >
      <div className="px-3 py-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            if (entries.length > 1) {
              hapticFeedback('light');
              setExpanded((prev) => !prev);
            }
          }}
          className="flex items-center gap-2 min-w-0 text-right cursor-pointer"
        >
          <CheckCircle2 size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span className="text-xs font-bold text-emerald-900 dark:text-emerald-100 truncate">
            {entries.length === 1
              ? `تم تسجيل: ${latest.label}`
              : `تم تسجيل ${formatArabicCount(entries.length)} في هذه الجلسة`}
          </span>
          <span
            dir="ltr"
            className="text-xs font-mono tabular-nums font-black text-emerald-700 dark:text-emerald-300 shrink-0"
          >
            {formatCurrency(totalAmount, currency)}
          </span>
          {entries.length > 1 && (
            <span className="text-emerald-600 dark:text-emerald-400 shrink-0">
              {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </span>
          )}
        </button>

        {latest.type !== 'transfer' && (
          <button
            type="button"
            onClick={() => {
              hapticFeedback('light');
              onUndo(latest);
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-white/80 dark:bg-slate-900/60 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 border border-emerald-200/70 dark:border-emerald-800/60 transition-colors shrink-0 cursor-pointer"
          >
            <Undo2 size={12} />
            <span>تراجع</span>
          </button>
        )}
      </div>

      <AnimatePresence initial={false}>
        {expanded && entries.length > 1 && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-emerald-200/60 dark:border-emerald-800/50 max-h-32 overflow-y-auto custom-scrollbar divide-y divide-emerald-200/40 dark:divide-emerald-800/40"
          >
            {entries.map((entry) => (
              <div
                key={entry.id}
                className="px-3 py-1.5 flex items-center justify-between gap-2 text-xs bg-white/40 dark:bg-slate-950/20"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-5 h-5 rounded-md flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: entry.color }}
                  >
                    <DynamicIcon name={entry.icon} size={11} />
                  </span>
                  <span className="font-bold text-slate-800 dark:text-slate-200 truncate">
                    {entry.label}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span dir="ltr" className="font-mono tabular-nums font-bold text-slate-600 dark:text-slate-300">
                    {formatCurrency(entry.amount, currency)}
                  </span>
                  {entry.type !== 'transfer' && (
                    <button
                      type="button"
                      onClick={() => {
                        hapticFeedback('light');
                        onUndo(entry);
                      }}
                      className="text-[10px] font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                    >
                      حذف
                    </button>
                  )}
                </div>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
