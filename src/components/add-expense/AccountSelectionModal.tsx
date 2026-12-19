import React from 'react';
import { motion } from 'motion/react';
import { ChevronRight, Check } from 'lucide-react';
import { formatCurrency, cn, hapticFeedback } from '../../utils';
import { DynamicIcon } from '../DynamicIcon';
import { Account } from '../../types';
import { AddExpenseSubView, getAccountVisual } from './utils';

interface AccountSelectionModalProps {
  activeView: 'account' | 'toAccount';
  accounts: Account[];
  accountId: string;
  setAccountId: (id: string) => void;
  toAccountId: string;
  setToAccountId: (id: string) => void;
  currency: string;
  setActiveView: (view: AddExpenseSubView) => void;
}

export const AccountSelectionModal: React.FC<AccountSelectionModalProps> = ({
  activeView,
  accounts,
  accountId,
  setAccountId,
  toAccountId,
  setToAccountId,
  currency,
  setActiveView,
}) => {
  const selectedId = activeView === 'account' ? accountId : toAccountId;

  return (
    <motion.div
      initial={{ opacity: 0, x: -24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -24 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className="absolute inset-0 bg-white dark:bg-surface-dark-0 z-20 flex flex-col font-tajawal"
    >
      <div className="flex items-center gap-2 px-4 py-3.5 border-b border-slate-200/80 dark:border-slate-800 shrink-0 pt-[calc(0.875rem+env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={() => {
            hapticFeedback('light');
            setActiveView('main');
          }}
          aria-label="العودة"
          className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <ChevronRight size={22} />
        </button>
        <h2 className="text-base md:text-lg font-black text-slate-900 dark:text-white">
          {activeView === 'account' ? 'اختر الحساب' : 'اختر الحساب المستلم'}
        </h2>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 md:p-5 space-y-2.5 max-w-xl mx-auto w-full pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        {accounts.map((acc) => {
          const isSelected = selectedId === acc.id;
          const visual = getAccountVisual(acc);
          return (
            <button
              type="button"
              key={acc.id}
              onClick={() => {
                hapticFeedback('light');
                if (activeView === 'account') {
                  setAccountId(acc.id);
                } else {
                  setToAccountId(acc.id);
                }
                setActiveView('main');
              }}
              className={cn(
                'w-full flex items-center gap-3.5 p-3.5 rounded-2xl border transition-all cursor-pointer text-right',
                isSelected
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-400 dark:border-emerald-700'
                  : 'bg-slate-50 dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              )}
            >
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0"
                style={{ backgroundColor: visual.color }}
              >
                <DynamicIcon name={visual.icon} size={20} />
              </div>
              <div className="flex flex-col flex-1 min-w-0">
                <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                  {acc.name}
                </span>
                <span
                  dir="ltr"
                  className="text-xs font-mono tabular-nums font-bold text-slate-500 dark:text-slate-400 text-right mt-0.5"
                >
                  {formatCurrency(acc.balance, currency)}
                </span>
              </div>
              {isSelected && (
                <span className="w-7 h-7 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Check size={15} strokeWidth={2.75} />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </motion.div>
  );
};
