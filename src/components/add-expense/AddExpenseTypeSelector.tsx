import React from 'react';
import { X, ArrowUpRight, ArrowDownLeft, ArrowRightLeft, Layers } from 'lucide-react';
import { motion } from 'motion/react';
import { cn, hapticFeedback } from '../../utils';
import { TransactionType } from './utils';

interface AddExpenseTypeSelectorProps {
  type: TransactionType;
  setType: (type: TransactionType) => void;
  isEditing: boolean;
  sessionCount: number;
  rapidMode: boolean;
  onToggleRapidMode: () => void;
  onClose: () => void;
}

const TABS: Array<{
  id: TransactionType;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  activeClass: string;
  barClass: string;
}> = [
  {
    id: 'expense',
    label: 'مصروف',
    icon: ArrowUpRight,
    activeClass: 'text-rose-600 dark:text-rose-400',
    barClass: 'bg-rose-500',
  },
  {
    id: 'income',
    label: 'دخل',
    icon: ArrowDownLeft,
    activeClass: 'text-emerald-600 dark:text-emerald-400',
    barClass: 'bg-emerald-500',
  },
  {
    id: 'transfer',
    label: 'تحويل',
    icon: ArrowRightLeft,
    activeClass: 'text-indigo-600 dark:text-indigo-400',
    barClass: 'bg-indigo-500',
  },
];

export const AddExpenseTypeSelector: React.FC<AddExpenseTypeSelectorProps> = ({
  type,
  setType,
  isEditing,
  sessionCount,
  rapidMode,
  onToggleRapidMode,
  onClose,
}) => {
  const activeMeta = TABS.find((t) => t.id === type) || TABS[0];

  const title = isEditing
    ? 'تعديل المصروف'
    : type === 'expense'
    ? 'إضافة مصروف'
    : type === 'income'
    ? 'إضافة دخل'
    : 'تحويل بين حسابات';

  return (
    <header className="relative bg-white dark:bg-surface-dark-0 border-b border-slate-200/80 dark:border-slate-800/80 pt-[env(safe-area-inset-top)] shrink-0 font-tajawal">
      {/* Subtle semantic accent line */}
      <div className={cn('h-1 w-full transition-colors duration-300', activeMeta.barClass)} />

      <div className="px-3.5 py-2 md:px-5 md:py-3.5 flex items-center justify-between gap-2.5 md:gap-3">
        <div className="flex items-center gap-2 md:gap-2.5 min-w-0">
          <div
            className={cn(
              'w-8 h-8 md:w-9 md:h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors duration-200',
              type === 'expense'
                ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                : type === 'income'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400'
            )}
          >
            <activeMeta.icon size={17} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-base md:text-lg font-black text-slate-900 dark:text-white tracking-tight truncate">
                {title}
              </h2>
              {sessionCount > 0 && (
                <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 shrink-0">
                  +{sessionCount}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isEditing && (
            <button
              type="button"
              onClick={() => {
                hapticFeedback('light');
                onToggleRapidMode();
              }}
              aria-pressed={rapidMode}
              title="عند التفعيل يبقى النموذج مفتوحاً بعد الحفظ لتسجيل مصاريف متتالية"
              className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer',
                rapidMode
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70'
                  : 'bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200/80 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
              )}
            >
              <Layers size={14} />
              <span className="hidden xs:inline sm:inline">إدخال متتالي</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              hapticFeedback('light');
              onClose();
            }}
            aria-label="إغلاق"
            className="w-9 h-9 md:w-10 md:h-10 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      {/* Segmented type switcher (hidden when editing an existing expense) */}
      {!isEditing && (
        <div className="px-3.5 pb-2 md:px-5 md:pb-3">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-100/90 dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800/80">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = type === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    hapticFeedback('light');
                    setType(tab.id);
                  }}
                  className={cn(
                    'relative flex items-center justify-center gap-1.5 py-1.5 md:py-2 px-2 rounded-xl text-xs sm:text-sm font-black transition-colors cursor-pointer z-10',
                    isActive
                      ? tab.activeClass
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  )}
                >
                  {isActive && (
                    <motion.div
                      layoutId="addExpenseTypePill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 bg-white dark:bg-slate-800 rounded-xl shadow-xs border border-slate-200/70 dark:border-slate-700/70 -z-10"
                    />
                  )}
                  <Icon size={15} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
};
