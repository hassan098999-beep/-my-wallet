import React, { useState, useEffect } from 'react';
import { Delete, Calculator, Check, Plus, Equal, Loader2 } from 'lucide-react';
import { cn, hapticFeedback } from '../utils';
import { motion } from 'motion/react';

export type KeypadAccent = 'expense' | 'income' | 'transfer';

interface CalculatorKeypadProps {
  onPress: (key: string) => void;
  onDelete: () => void;
  onCalculate: () => void;
  onClear?: () => void;
  onSaveAndContinue?: () => void;
  hasOperator?: boolean;
  accent?: KeypadAccent;
  loading?: boolean;
  isEditing?: boolean;
  rapidMode?: boolean;
  compact?: boolean;
}

const ACCENT_STYLES: Record<KeypadAccent, { primary: string; secondary: string; opActive: string; opText: string }> = {
  expense: {
    primary: 'bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20',
    secondary:
      'bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800/60',
    opActive: 'bg-rose-100 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800/60',
    opText: 'text-rose-600 dark:text-rose-400',
  },
  income: {
    primary: 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20',
    secondary:
      'bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60',
    opActive: 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/60',
    opText: 'text-emerald-600 dark:text-emerald-400',
  },
  transfer: {
    primary: 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-600/20',
    secondary:
      'bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/60',
    opActive: 'bg-indigo-100 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800/60',
    opText: 'text-indigo-600 dark:text-indigo-400',
  },
};

const CalculatorKeypad: React.FC<CalculatorKeypadProps> = ({
  onPress,
  onDelete,
  onCalculate,
  onClear,
  onSaveAndContinue,
  hasOperator = false,
  accent = 'expense',
  loading = false,
  isEditing = false,
  rapidMode = false,
  compact = false,
}) => {
  const [showOperators, setShowOperators] = useState(false);

  // Auto-reveal operators when user types one on a physical keyboard
  useEffect(() => {
    if (hasOperator) {
      setShowOperators(true);
    }
  }, [hasOperator]);

  const basicRows = [
    ['7', '8', '9'],
    ['4', '5', '6'],
    ['1', '2', '3'],
  ];

  const operators = ['/', '*', '-', '+'];
  const styles = ACCENT_STYLES[accent];

  const handlePress = (key: string) => {
    hapticFeedback('light');
    onPress(key);
  };

  const handleDelete = () => {
    hapticFeedback('light');
    onDelete();
  };

  const keyHeight = compact ? 'h-10 text-base' : 'h-12 md:h-[52px] text-xl';
  const baseKeyClass = cn(
    'flex items-center justify-center font-mono tabular-nums font-bold rounded-xl transition-all cursor-pointer select-none',
    'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100',
    'border border-slate-200/80 dark:border-slate-800',
    'hover:bg-slate-50 dark:hover:bg-slate-800/90 active:bg-slate-100 dark:active:bg-slate-800 shadow-[0_1px_0_rgba(15,23,42,0.04)]',
    keyHeight
  );

  return (
    <div className={cn('w-full flex flex-col gap-2 font-tajawal', compact ? 'gap-1.5' : 'gap-2.5')}>
      {/* Numeric & operator grid always LTR like a real calculator */}
      <div
        dir="ltr"
        className={cn(
          'grid',
          compact ? 'gap-1.5' : 'gap-2',
          showOperators ? 'grid-cols-4' : 'grid-cols-3'
        )}
      >
        {basicRows.map((row, rowIndex) => (
          <React.Fragment key={`row-${rowIndex}`}>
            {row.map((key) => (
              <motion.button
                key={key}
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => handlePress(key)}
                className={baseKeyClass}
              >
                {key}
              </motion.button>
            ))}
            {showOperators && (
              <motion.button
                key={operators[rowIndex]}
                type="button"
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                whileTap={{ scale: 0.94 }}
                onClick={() => handlePress(operators[rowIndex])}
                aria-label={`عملية ${operators[rowIndex]}`}
                className={cn(
                  baseKeyClass,
                  'bg-slate-100/90 dark:bg-slate-800/80 hover:bg-slate-200/70 dark:hover:bg-slate-700/80',
                  styles.opText
                )}
              >
                {operators[rowIndex] === '*' ? '×' : operators[rowIndex] === '/' ? '÷' : operators[rowIndex] === '-' ? '−' : operators[rowIndex]}
              </motion.button>
            )}
          </React.Fragment>
        ))}

        {/* 4th row: decimal, zero, backspace (+ optional plus) */}
        <motion.button type="button" whileTap={{ scale: 0.94 }} onClick={() => handlePress('.')} className={baseKeyClass}>
          .
        </motion.button>
        <motion.button type="button" whileTap={{ scale: 0.94 }} onClick={() => handlePress('0')} className={baseKeyClass}>
          0
        </motion.button>
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={handleDelete}
          aria-label="حذف رقم"
          className={cn(
            baseKeyClass,
            'text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400'
          )}
        >
          <Delete size={compact ? 19 : 21} strokeWidth={2} />
        </motion.button>
        {showOperators && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            whileTap={{ scale: 0.94 }}
            onClick={() => handlePress('+')}
            aria-label="عملية جمع"
            className={cn(
              baseKeyClass,
              'bg-slate-100/90 dark:bg-slate-800/80 hover:bg-slate-200/70 dark:hover:bg-slate-700/80',
              styles.opText
            )}
          >
            +
          </motion.button>
        )}
      </div>

      {/* Bottom utility & save actions */}
      <div className={cn('flex items-stretch', compact ? 'gap-1.5' : 'gap-2')} dir="rtl">
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={() => {
            hapticFeedback('light');
            setShowOperators((prev) => !prev);
          }}
          title={showOperators ? 'إخفاء العمليات الحسابية' : 'آلة حاسبة (+ − × ÷)'}
          aria-label={showOperators ? 'إخفاء العمليات الحسابية' : 'إظهار العمليات الحسابية'}
          className={cn(
            'shrink-0 flex items-center justify-center rounded-xl border transition-all cursor-pointer',
            compact ? 'w-10 h-11' : 'w-12 h-12 md:h-[52px]',
            showOperators
              ? styles.opActive
              : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200/80 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
          )}
        >
          <Calculator size={19} />
        </motion.button>

        {onClear && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => {
              hapticFeedback('light');
              onClear();
            }}
            title="مسح المبلغ"
            aria-label="مسح المبلغ"
            className={cn(
              'shrink-0 flex items-center justify-center rounded-xl border font-mono font-black text-sm transition-all cursor-pointer',
              'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200/80 dark:border-slate-800 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-50 dark:hover:bg-slate-800',
              compact ? 'w-10 h-11' : 'w-12 h-12 md:h-[52px]'
            )}
          >
            C
          </motion.button>
        )}

        {hasOperator ? (
          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            disabled={loading}
            onClick={() => {
              hapticFeedback('medium');
              onCalculate();
            }}
            className={cn(
              'flex-1 flex items-center justify-center gap-2 rounded-xl font-black text-sm transition-all cursor-pointer disabled:opacity-60',
              compact ? 'h-11' : 'h-12 md:h-[52px]',
              styles.primary
            )}
          >
            <Equal size={18} strokeWidth={2.75} />
            <span>احسب النتيجة</span>
          </motion.button>
        ) : isEditing || !onSaveAndContinue ? (
          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            disabled={loading}
            onClick={() => {
              hapticFeedback('medium');
              onCalculate();
            }}
            className={cn(
              'flex-1 flex items-center justify-center gap-2 rounded-xl font-black text-sm transition-all cursor-pointer disabled:opacity-60',
              compact ? 'h-11' : 'h-12 md:h-[52px]',
              styles.primary
            )}
          >
            {loading ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} strokeWidth={2.75} />}
            <span>{isEditing ? 'حفظ التعديلات' : 'حفظ'}</span>
          </motion.button>
        ) : (
          <>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              disabled={loading}
              onClick={() => {
                hapticFeedback('medium');
                onSaveAndContinue();
              }}
              className={cn(
                'flex-[1.15] flex items-center justify-center gap-1.5 rounded-xl font-black text-xs sm:text-sm transition-all cursor-pointer disabled:opacity-60 px-2.5',
                compact ? 'h-11' : 'h-12 md:h-[52px]',
                rapidMode ? styles.primary : styles.secondary
              )}
            >
              {loading && rapidMode ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} strokeWidth={2.75} />}
              <span className="truncate">حفظ وإضافة</span>
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              disabled={loading}
              onClick={() => {
                hapticFeedback('medium');
                onCalculate();
              }}
              className={cn(
                'flex-1 flex items-center justify-center gap-1.5 rounded-xl font-black text-xs sm:text-sm transition-all cursor-pointer disabled:opacity-60 px-2.5',
                compact ? 'h-11' : 'h-12 md:h-[52px]',
                rapidMode ? styles.secondary : styles.primary
              )}
            >
              {loading && !rapidMode ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} strokeWidth={2.75} />}
              <span>حفظ</span>
            </motion.button>
          </>
        )}
      </div>
    </div>
  );
};

export default CalculatorKeypad;
