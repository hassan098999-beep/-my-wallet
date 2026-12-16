import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { format, isToday, isYesterday } from 'date-fns';
import { ar } from 'date-fns/locale';
import {
  ChevronLeft,
  ArrowDownLeft,
  Receipt,
  Plus,
  ShoppingBag,
  HandCoins,
  Repeat,
  Lightbulb,
  Scale,
  X,
} from 'lucide-react';
import { Category, Expense, Income } from '../../types';
import { getExpenseDate, getIncomeDate } from '../../utils/monthlyAnalytics';
import { InstantSavingsTip } from '../../utils/smartFinancialHealth';
import { DynamicIcon } from '../DynamicIcon';
import { cn, formatCurrency } from '../../utils';

export interface MarketBasketSnapshot {
  categoryName: string;
  spent: number;
  limit: number;
}

interface DashboardActivityGridProps {
  expenses: Expense[];
  income: Income[];
  categories: Category[];
  typeSpent: { need: number; want: number; saving: number };
  totalMonthlyConsumption: number;
  totalDebtOwed: number;
  monthlyCommitments: number;
  marketBasket: MarketBasketSnapshot | null;
  topTip?: InstantSavingsTip;
  currency: string;
  hideBalances: boolean;
  selectedCategoryId?: string | null;
  onClearCategoryFilter?: () => void;
  onEditExpense: (expense: Expense) => void;
  onAddExpense: () => void;
}

type ActivityFilter = 'all' | 'expense' | 'income';

type ActivityItem =
  | {
      kind: 'expense';
      id: string;
      title: string;
      subtitle: string;
      amount: number;
      date: Date;
      sortTime: number;
      icon: string;
      color: string;
      raw: Expense;
    }
  | {
      kind: 'income';
      id: string;
      title: string;
      subtitle: string;
      amount: number;
      date: Date;
      sortTime: number;
      raw: Income;
    };

const MASK = '••••';
const UNCATEGORIZED_ID = '__uncategorized__';

function formatShortDate(date: Date): string {
  if (isNaN(date.getTime())) return '';
  if (isToday(date)) return 'اليوم';
  if (isYesterday(date)) return 'أمس';
  return format(date, 'd MMM', { locale: ar });
}

export const DashboardActivityGrid: React.FC<DashboardActivityGridProps> = ({
  expenses,
  income,
  categories,
  typeSpent,
  totalMonthlyConsumption,
  totalDebtOwed,
  monthlyCommitments,
  marketBasket,
  topTip,
  currency,
  hideBalances,
  selectedCategoryId = null,
  onClearCategoryFilter,
  onEditExpense,
  onAddExpense,
}) => {
  const [filter, setFilter] = useState<ActivityFilter>('all');
  const fmt = (value: number) => (hideBalances ? MASK : formatCurrency(value, currency));

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const cat of categories) map.set(cat.id, cat);
    return map;
  }, [categories]);

  const selectedCategoryLabel = useMemo(() => {
    if (!selectedCategoryId) return null;
    if (selectedCategoryId === UNCATEGORIZED_ID) return 'غير مصنّف';
    return categoryMap.get(selectedCategoryId)?.name || 'فئة محددة';
  }, [selectedCategoryId, categoryMap]);

  const recentItems = useMemo<ActivityItem[]>(() => {
    const list: ActivityItem[] = [];
    const includeExpenses = selectedCategoryId ? true : filter === 'all' || filter === 'expense';
    const includeIncome = selectedCategoryId ? false : filter === 'all' || filter === 'income';

    if (includeExpenses) {
      for (const exp of expenses) {
        if (exp.isTransfer) continue;
        const cat = categoryMap.get(exp.categoryId);
        if (selectedCategoryId) {
          if (selectedCategoryId === UNCATEGORIZED_ID) {
            if (cat) continue;
          } else if (exp.categoryId !== selectedCategoryId) {
            continue;
          }
        }
        const d = getExpenseDate(exp);
        const createdTs = exp.createdAt ? new Date(exp.createdAt).getTime() : 0;
        const sortTime =
          (isNaN(d.getTime()) ? 0 : d.getTime()) +
          (Number.isFinite(createdTs) ? (createdTs % 86_400_000) / 1000 : 0);
        const title = exp.note?.trim() || exp.subcategoryId?.trim() || cat?.name || 'مصروف';
        const subtitleParts = [cat?.name || 'غير مصنّف'];
        if (exp.subcategoryId?.trim() && exp.subcategoryId.trim() !== title) {
          subtitleParts.push(exp.subcategoryId.trim());
        }
        list.push({
          kind: 'expense',
          id: `exp-${exp.id}`,
          title,
          subtitle: subtitleParts.join(' • '),
          amount: Number(exp.amount) || 0,
          date: d,
          sortTime,
          icon: cat?.icon || 'Tag',
          color: cat?.color || '#64748b',
          raw: exp,
        });
      }
    }

    if (includeIncome) {
      for (const inc of income) {
        if (inc.isTransfer) continue;
        const d = getIncomeDate(inc);
        const createdTs = inc.createdAt ? new Date(inc.createdAt).getTime() : 0;
        const sortTime =
          (isNaN(d.getTime()) ? 0 : d.getTime()) +
          (Number.isFinite(createdTs) ? (createdTs % 86_400_000) / 1000 : 0);
        list.push({
          kind: 'income',
          id: `inc-${inc.id}`,
          title: inc.source?.trim() || 'دخل',
          subtitle: 'إيراد / دخل',
          amount: Number(inc.amount) || 0,
          date: d,
          sortTime,
          raw: inc,
        });
      }
    }

    return list.sort((a, b) => b.sortTime - a.sortTime).slice(0, 6);
  }, [expenses, income, filter, categoryMap, selectedCategoryId]);

  const totalTypeBase = typeSpent.need + typeSpent.want + typeSpent.saving;
  const needPct = totalTypeBase > 0 ? Math.round((typeSpent.need / totalTypeBase) * 100) : 0;
  const wantPct = totalTypeBase > 0 ? Math.round((typeSpent.want / totalTypeBase) * 100) : 0;
  const savingPct = totalTypeBase > 0 ? Math.max(0, 100 - needPct - wantPct) : 0;

  const hasContextSignals = totalDebtOwed > 0 || monthlyCommitments > 0 || marketBasket !== null;
  const basketPct =
    marketBasket && marketBasket.limit > 0
      ? Math.min(100, Math.round((marketBasket.spent / marketBasket.limit) * 100))
      : 0;
  const showTipCard = Boolean(topTip && (!hasContextSignals || totalTypeBase === 0));

  return (
    <section
      aria-label="آخر العمليات وتوازن الإنفاق"
      className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-5 font-tajawal"
      dir="rtl"
    >
      {/* Recent Activity */}
      <div className="lg:col-span-8 card rounded-3xl flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              آخر العمليات
            </h2>
            {selectedCategoryLabel && (
              <button
                type="button"
                onClick={onClearCategoryFilter}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors cursor-pointer"
              >
                <span>الفئة: {selectedCategoryLabel}</span>
                <X size={12} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!selectedCategoryId && (
              <div className="inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70">
                {(
                  [
                    { id: 'all', label: 'الكل' },
                    { id: 'expense', label: 'مصاريف' },
                    { id: 'income', label: 'دخل' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFilter(opt.id)}
                    className={cn(
                      'px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer',
                      filter === opt.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            <Link
              to="/transactions"
              className="inline-flex items-center gap-0.5 text-xs font-extrabold text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap"
            >
              <span>عرض الكل</span>
              <ChevronLeft size={14} />
            </Link>
          </div>
        </div>

        {recentItems.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700/70">
            <div className="w-11 h-11 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center text-slate-400 mb-3">
              <Receipt size={20} />
            </div>
            <p className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
              {selectedCategoryLabel
                ? `لا توجد عمليات مسجلة في فئة "${selectedCategoryLabel}"`
                : filter === 'income'
                ? 'لا توجد عمليات دخل مسجلة بعد'
                : 'لا توجد عمليات مسجلة حتى الآن'}
            </p>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
              {selectedCategoryLabel
                ? 'يمكنك إلغاء التحديد لعرض جميع العمليات أو إضافة عملية جديدة.'
                : 'سجّل أول مصروف أو مصدر دخل لتظهر حركتك المالية هنا فوراً.'}
            </p>
            <div className="flex items-center gap-2 mt-4">
              {selectedCategoryLabel ? (
                <button
                  type="button"
                  onClick={onClearCategoryFilter}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-extrabold hover:border-emerald-400/60 transition-colors cursor-pointer"
                >
                  <span>عرض جميع العمليات</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onAddExpense}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>إضافة مصروف</span>
                  </button>
                  <Link
                    to="/income"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-extrabold hover:border-emerald-400/60 transition-colors"
                  >
                    <span>تسجيل دخل</span>
                  </Link>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {recentItems.map((item) => {
              if (item.kind === 'income') {
                return (
                  <Link
                    key={item.id}
                    to="/income"
                    className="flex items-center justify-between gap-3 py-3 px-2 -mx-2 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <ArrowDownLeft size={18} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                          {item.title}
                        </p>
                        <p className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 truncate mt-0.5">
                          {item.subtitle} • {formatShortDate(item.date)}
                        </p>
                      </div>
                    </div>
                    <span
                      className="text-xs sm:text-sm font-black font-mono tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0"
                      dir="ltr"
                    >
                      {hideBalances ? MASK : `+${formatCurrency(item.amount, currency)}`}
                    </span>
                  </Link>
                );
              }

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onEditExpense(item.raw)}
                  className="w-full flex items-center justify-between gap-3 py-3 px-2 -mx-2 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors text-right cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: `${item.color}18`,
                        color: item.color,
                      }}
                    >
                      <DynamicIcon name={item.icon} size={18} animate={false} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                        {item.title}
                      </p>
                      <p className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 truncate mt-0.5">
                        {item.subtitle} • {formatShortDate(item.date)}
                      </p>
                    </div>
                  </div>
                  <span
                    className="text-xs sm:text-sm font-black font-mono tabular-nums text-rose-600 dark:text-rose-400 shrink-0"
                    dir="ltr"
                  >
                    {hideBalances ? MASK : `-${formatCurrency(item.amount, currency)}`}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Spending Balance (50/30/20) & Active Signals */}
      <div className="lg:col-span-4 flex flex-col gap-4 md:gap-5">
        {totalMonthlyConsumption > 0 && totalTypeBase > 0 && (
          <Link
            to="/financial-health"
            className="card-interactive rounded-3xl flex flex-col gap-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Scale size={16} />
                </span>
                <h2 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                  توازن الإنفاق (50/30/20)
                </h2>
              </div>
              <ChevronLeft size={15} className="text-slate-400" />
            </div>

            <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-slate-100 dark:bg-slate-800 gap-0.5">
              {needPct > 0 && (
                <div className="bg-emerald-500 h-full" style={{ width: `${needPct}%` }} />
              )}
              {wantPct > 0 && (
                <div className="bg-amber-400 h-full" style={{ width: `${wantPct}%` }} />
              )}
              {savingPct > 0 && (
                <div className="bg-sky-500 h-full" style={{ width: `${savingPct}%` }} />
              )}
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <span>ضروريات</span>
                  <span className="text-[10px] font-extrabold text-slate-400 font-mono" dir="ltr">
                    {needPct}%
                  </span>
                </span>
                <span className="font-mono tabular-nums font-black text-slate-900 dark:text-white" dir="ltr">
                  {fmt(typeSpent.need)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                  <span>كماليات</span>
                  <span className="text-[10px] font-extrabold text-slate-400 font-mono" dir="ltr">
                    {wantPct}%
                  </span>
                </span>
                <span className="font-mono tabular-nums font-black text-slate-900 dark:text-white" dir="ltr">
                  {fmt(typeSpent.want)}
                </span>
              </div>

              {typeSpent.saving > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200">
                    <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
                    <span>ادخار مخصص</span>
                    <span className="text-[10px] font-extrabold text-slate-400 font-mono" dir="ltr">
                      {savingPct}%
                    </span>
                  </span>
                  <span className="font-mono tabular-nums font-black text-slate-900 dark:text-white" dir="ltr">
                    {fmt(typeSpent.saving)}
                  </span>
                </div>
              )}
            </div>
          </Link>
        )}

        {hasContextSignals && (
          <div className="card rounded-3xl p-4 space-y-2.5">
            <h3 className="text-xs font-extrabold text-slate-500 dark:text-slate-400 px-1">
              ملخص سريع
            </h3>

            {marketBasket && (
              <Link
                to="/budget"
                className="block p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-2 font-extrabold text-slate-800 dark:text-slate-100 truncate">
                    <ShoppingBag size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="truncate">{marketBasket.categoryName}</span>
                  </span>
                  <span
                    className="font-mono tabular-nums font-bold text-slate-700 dark:text-slate-200 shrink-0"
                    dir="ltr"
                  >
                    {fmt(marketBasket.spent)}
                    {marketBasket.limit > 0 && !hideBalances
                      ? ` / ${formatCurrency(marketBasket.limit, currency)}`
                      : ''}
                  </span>
                </div>
                {marketBasket.limit > 0 && (
                  <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-700 overflow-hidden">
                    <div
                      className={cn(
                        'h-full rounded-full',
                        marketBasket.spent > marketBasket.limit
                          ? 'bg-rose-500'
                          : basketPct >= 80
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                      )}
                      style={{ width: `${basketPct}%` }}
                    />
                  </div>
                )}
              </Link>
            )}

            {monthlyCommitments > 0 && (
              <Link
                to="/recurring"
                className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors text-xs"
              >
                <span className="inline-flex items-center gap-2 font-extrabold text-slate-800 dark:text-slate-100">
                  <Repeat size={14} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span>الالتزامات الشهرية</span>
                </span>
                <span className="inline-flex items-center gap-1 font-black text-slate-800 dark:text-slate-100">
                  <span className="font-mono tabular-nums" dir="ltr">
                    {fmt(monthlyCommitments)}
                  </span>
                  <ChevronLeft size={13} className="text-slate-400" />
                </span>
              </Link>
            )}

            {totalDebtOwed > 0 && (
              <Link
                to="/debts"
                className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors text-xs"
              >
                <span className="inline-flex items-center gap-2 font-extrabold text-slate-800 dark:text-slate-100">
                  <HandCoins size={14} className="text-rose-600 dark:text-rose-400 shrink-0" />
                  <span>ديون مستحقة عليك</span>
                </span>
                <span className="inline-flex items-center gap-1 font-black text-rose-600 dark:text-rose-400">
                  <span className="font-mono tabular-nums" dir="ltr">
                    {fmt(totalDebtOwed)}
                  </span>
                  <ChevronLeft size={13} className="text-slate-400" />
                </span>
              </Link>
            )}
          </div>
        )}

        {showTipCard && topTip && (
          <Link
            to="/financial-health"
            className="card-interactive rounded-3xl p-4 flex items-start gap-3 bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200/70 dark:border-emerald-900/50"
          >
            <span className="w-9 h-9 rounded-2xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <Lightbulb size={17} />
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <span className="block text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
                الخطوة الذكية التالية
              </span>
              <p className="text-xs font-extrabold text-slate-900 dark:text-white leading-snug">
                {topTip.title}
              </p>
              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                {topTip.description}
              </p>
            </div>
            <ChevronLeft size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-1" />
          </Link>
        )}
      </div>
    </section>
  );
};
