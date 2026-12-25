import React, { useMemo } from 'react';
import { Lock, Unlock, Minus, Plus, History, AlertTriangle } from 'lucide-react';
import { Category } from '../../types';
import { DynamicIcon } from '../DynamicIcon';
import { cn, formatCurrency, hapticFeedback } from '../../utils';
import { getBucketType, roundAllocation } from './budgetAllocationUtils';

interface CategoryAllocationRowProps {
  category: Category;
  allocated: number;
  totalBudget: number;
  spent: number;
  avg3Month: number;
  isLocked: boolean;
  step: number;
  currency: string;
  hideBalances: boolean;
  onChangeAmount: (categoryId: string, amount: number) => void;
  onToggleLock: (categoryId: string) => void;
}

const BUCKET_META = {
  need: {
    label: 'أساسي',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900/60',
  },
  want: {
    label: 'رغبة',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200/80 dark:bg-violet-950/40 dark:text-violet-300 dark:border-violet-900/60',
  },
  saving: {
    label: 'ادخار',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/60',
  },
} as const;

export const CategoryAllocationRow: React.FC<CategoryAllocationRowProps> = React.memo(
  ({
    category,
    allocated,
    totalBudget,
    spent,
    avg3Month,
    isLocked,
    step,
    currency,
    hideBalances,
    onChangeAmount,
    onToggleLock,
  }) => {
    const bucket = getBucketType(category);
    const meta = BUCKET_META[bucket];
    const isSaving = bucket === 'saving';

    const percentage = useMemo(() => {
      if (totalBudget <= 0 || allocated <= 0) return 0;
      return Math.round((allocated / totalBudget) * 1000) / 10;
    }, [allocated, totalBudget]);

    const spentRatio = useMemo(() => {
      if (allocated <= 0) return 0;
      return Math.round((spent / allocated) * 100);
    }, [spent, allocated]);

    const isBelowCurrentSpend = !isSaving && allocated > 0 && spent > allocated;
    const sliderMax = Math.max(
      100,
      Math.ceil(Math.max(totalBudget * 0.6, allocated, spent, avg3Month) / 50) * 50
    );

    const handlePercentChange = (raw: string) => {
      if (totalBudget <= 0) return;
      const pct = parseFloat(raw);
      if (Number.isNaN(pct) || pct <= 0) {
        onChangeAmount(category.id, 0);
        return;
      }
      const clamped = Math.min(100, pct);
      onChangeAmount(category.id, roundAllocation((clamped / 100) * totalBudget, currency));
    };

    const handleStep = (delta: number) => {
      hapticFeedback('light');
      const next = roundAllocation(Math.max(0, allocated + delta), currency);
      onChangeAmount(category.id, next);
    };

    const displayMoney = (val: number) => (hideBalances ? '•••' : formatCurrency(val, currency));

    return (
      <div
        className={cn(
          'p-4 rounded-2xl border transition-colors space-y-3',
          isLocked
            ? 'bg-amber-50/40 dark:bg-amber-950/15 border-amber-300/80 dark:border-amber-800/60'
            : isBelowCurrentSpend
            ? 'bg-rose-50/40 dark:bg-rose-950/15 border-rose-300/80 dark:border-rose-800/60'
            : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
        )}
      >
        {/* Top Row: Icon, Name, Context Stats & Lock */}
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
              style={{
                backgroundColor: `${category.color}18`,
                borderColor: `${category.color}38`,
                color: category.color,
              }}
            >
              <DynamicIcon name={category.icon || 'Tag'} size={19} />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
                  {category.name}
                </h4>
                <span
                  className={cn(
                    'text-[10px] font-bold px-1.5 py-0.5 rounded-md border shrink-0',
                    meta.badgeClass
                  )}
                >
                  {meta.label}
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap mt-0.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <span>
                  المصروف:{' '}
                  <span
                    className={cn(
                      'font-mono tabular-nums font-bold',
                      isBelowCurrentSpend
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-700 dark:text-slate-300'
                    )}
                    dir="ltr"
                  >
                    {displayMoney(spent)}
                  </span>
                </span>

                {avg3Month > 0 && (
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() => {
                      hapticFeedback('light');
                      onChangeAmount(category.id, avg3Month);
                    }}
                    title="اضغط لاعتماد متوسط إنفاق آخر 3 أشهر لهذه الفئة"
                    className={cn(
                      'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold border transition-colors',
                      isLocked
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700 cursor-not-allowed'
                        : 'bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/40 dark:hover:bg-sky-950/70 text-sky-700 dark:text-sky-300 border-sky-200/80 dark:border-sky-800/70 cursor-pointer'
                    )}
                  >
                    <History size={10} />
                    <span>المتوسط:</span>
                    <span className="font-mono tabular-nums" dir="ltr">
                      {displayMoney(avg3Month)}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              hapticFeedback('light');
              onToggleLock(category.id);
            }}
            aria-label={isLocked ? `إلغاء تثبيت ميزانية ${category.name}` : `تثبيت ميزانية ${category.name} عند التوزيع التلقائي`}
            title={
              isLocked
                ? 'مثبّتة — لن تتغير عند التوزيع التلقائي (اضغط لإلغاء التثبيت)'
                : 'تثبيت المبلغ لحمايته أثناء التوزيع التلقائي'
            }
            className={cn(
              'w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors cursor-pointer',
              isLocked
                ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                : 'bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 border-slate-200 dark:border-slate-700'
            )}
          >
            {isLocked ? <Lock size={15} /> : <Unlock size={15} />}
          </button>
        </div>

        {/* Inputs Row: Stepper + Amount + Percentage */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <div className="flex items-center gap-1.5 flex-1 min-w-[175px]">
            <button
              type="button"
              disabled={isLocked || allocated <= 0}
              onClick={() => handleStep(-step)}
              aria-label={`إنقاص ${step}`}
              className="w-9 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <Minus size={14} />
            </button>

            <div className="relative flex-1">
              <input
                type="number"
                step="any"
                min="0"
                dir="ltr"
                disabled={isLocked}
                value={allocated > 0 ? allocated : ''}
                placeholder="0"
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  onChangeAmount(category.id, Number.isFinite(val) && val > 0 ? val : 0);
                }}
                aria-label={`المبلغ المخصص لفئة ${category.name}`}
                className={cn(
                  'w-full h-10 px-3 pl-11 rounded-xl border text-sm font-black font-mono tabular-nums text-center focus:outline-none transition-colors',
                  isLocked
                    ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/60 text-slate-600 dark:text-slate-300 cursor-not-allowed'
                    : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:border-emerald-500'
                )}
              />
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400 pointer-events-none">
                {currency}
              </span>
            </div>

            <button
              type="button"
              disabled={isLocked}
              onClick={() => handleStep(step)}
              aria-label={`زيادة ${step}`}
              className="w-9 h-10 rounded-xl bg-slate-100 hover:bg-emerald-100 dark:bg-slate-800 dark:hover:bg-emerald-950/50 text-slate-700 hover:text-emerald-700 dark:text-slate-200 dark:hover:text-emerald-300 flex items-center justify-center shrink-0 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <Plus size={14} />
            </button>
          </div>

          {/* Editable Percentage Box */}
          <div className="relative w-22 shrink-0">
            <input
              type="number"
              step="0.5"
              min="0"
              max="100"
              dir="ltr"
              disabled={isLocked || totalBudget <= 0}
              value={percentage > 0 ? percentage : ''}
              placeholder="0"
              onChange={(e) => handlePercentChange(e.target.value)}
              aria-label={`نسبة فئة ${category.name} من الميزانية`}
              className={cn(
                'w-full h-10 px-2 pl-6 rounded-xl border text-xs font-black font-mono tabular-nums text-center focus:outline-none transition-colors',
                isLocked || totalBudget <= 0
                  ? 'bg-slate-100 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-400 cursor-not-allowed'
                  : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-emerald-700 dark:text-emerald-300 focus:border-emerald-500'
              )}
            />
            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] font-black text-slate-400 pointer-events-none">
              %
            </span>
          </div>
        </div>

        {/* Native Smooth Range Slider */}
        <div className="space-y-1.5">
          <input
            type="range"
            min={0}
            max={sliderMax}
            step={Math.max(1, Math.round(step / 5))}
            disabled={isLocked}
            value={Math.min(allocated, sliderMax)}
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              onChangeAmount(category.id, Number.isFinite(val) ? roundAllocation(val, currency) : 0);
            }}
            aria-label={`شريط تمرير ميزانية ${category.name}`}
            className="w-full h-1.5 rounded-full appearance-none bg-slate-200 dark:bg-slate-700 accent-emerald-600 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          />

          {allocated > 0 && (
            <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
              <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden max-w-[160px]">
                <div
                  className={cn(
                    'h-full rounded-full transition-all duration-200',
                    isSaving
                      ? 'bg-emerald-500'
                      : isBelowCurrentSpend
                      ? 'bg-rose-500'
                      : spentRatio >= 80
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  )}
                  style={{ width: `${Math.min(100, Math.max(0, spentRatio))}%` }}
                />
              </div>

              {isBelowCurrentSpend ? (
                <span className="text-rose-600 dark:text-rose-400 inline-flex items-center gap-1 shrink-0">
                  <AlertTriangle size={11} />
                  <span>أقل من المصروف الحالي ({spentRatio}%)</span>
                </span>
              ) : (
                <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums shrink-0" dir="ltr">
                  {spent > 0 ? `${spentRatio}% مستهلك` : '0% مستهلك'}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }
);

CategoryAllocationRow.displayName = 'CategoryAllocationRow';

export default CategoryAllocationRow;
