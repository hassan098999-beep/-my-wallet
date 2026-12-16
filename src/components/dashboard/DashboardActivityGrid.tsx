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
  SlidersHorizontal,
} from 'lucide-react';
import { Category, Expense, Income } from '../../types';
import {
  CategoryBreakdownItem,
  getExpenseDate,
  getIncomeDate,
} from '../../utils/monthlyAnalytics';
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
  topCategories: CategoryBreakdownItem[];
  typeSpent: { need: number; want: number; saving: number };
  totalMonthlyConsumption: number;
  totalDebtOwed: number;
  monthlyCommitments: number;
  marketBasket: MarketBasketSnapshot | null;
  topTip?: InstantSavingsTip;
  currency: string;
  hideBalances: boolean;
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
  topCategories,
  typeSpent,
  totalMonthlyConsumption,
  totalDebtOwed,
  monthlyCommitments,
  marketBasket,
  topTip,
  currency,
  hideBalances,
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

  const recentItems = useMemo<ActivityItem[]>(() => {
    const list: ActivityItem[] = [];

    if (filter === 'all' || filter === 'expense') {
      for (const exp of expenses) {
        if (exp.isTransfer) continue;
        const d = getExpenseDate(exp);
        const cat = categoryMap.get(exp.categoryId);
        const createdTs = exp.createdAt ? new Date(exp.createdAt).getTime() : 0;
        const sortTime = (isNaN(d.getTime()) ? 0 : d.getTime()) + (Number.isFinite(createdTs) ? (createdTs % 86_400_000) / 1000 : 0);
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

    if (filter === 'all' || filter === 'income') {
      for (const inc of income) {
        if (inc.isTransfer) continue;
        const d = getIncomeDate(inc);
        const createdTs = inc.createdAt ? new Date(inc.createdAt).getTime() : 0;
        const sortTime = (isNaN(d.getTime()) ? 0 : d.getTime()) + (Number.isFinite(createdTs) ? (createdTs % 86_400_000) / 1000 : 0);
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
  }, [expenses, income, filter, categoryMap]);

  const totalTypeBase = typeSpent.need + typeSpent.want + typeSpent.saving;
  const needPct = totalTypeBase > 0 ? Math.round((typeSpent.need / totalTypeBase) * 100) : 0;
  const wantPct = totalTypeBase > 0 ? Math.round((typeSpent.want / totalTypeBase) * 100) : 0;
  const savingPct = totalTypeBase > 0 ? Math.max(0, 100 - needPct - wantPct) : 0;

  const hasContextSignals = totalDebtOwed > 0 || monthlyCommitments > 0 || marketBasket !== null;
  const basketPct =
    marketBasket && marketBasket.limit > 0
      ? Math.min(100, Math.round((marketBasket.spent / marketBasket.limit) * 100))
      : 0;

  return (
    <section
      aria-label="آخر العمليات وأعلى الفئات"
      className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-5 font-tajawal"
      dir="rtl"
    >
      {/* Recent Activity */}
      <div className="lg:col-span-7 card rounded-3xl flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              آخر العمليات
            </h2>
          </div>

          <div className="flex items-center gap-2">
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
              {filter === 'income'
                ? 'لا توجد عمليات دخل مسجلة بعد'
                : 'لا توجد عمليات مسجلة حتى الآن'}
            </p>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
              سجّل أول مصروف أو مصدر دخل لتظهر حركتك المالية هنا فوراً.
            </p>
            <div className="flex items-center gap-2 mt-4">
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

      {/* Top Spending Categories & Smart Snapshot */}
      <div className="lg:col-span-5 flex flex-col gap-4 md:gap-5">
        <div className="card rounded-3xl flex flex-col gap-4 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              أعلى الفئات هذا الشهر
            </h2>
            <div className="flex items-center gap-2">
              <Link
                to="/categories"
                aria-label="إدارة الفئات"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <SlidersHorizontal size={14} />
              </Link>
              <Link
                to="/analytics"
                className="inline-flex items-center gap-0.5 text-xs font-extrabold text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                <span>التفاصيل</span>
                <ChevronLeft size={14} />
              </Link>
            </div>
          </div>

          {topCategories.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-6 px-3 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40">
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                سيظهر هنا ترتيب أكثر فئاتك استهلاكاً بمجرد تسجيل مصاريف هذا الشهر.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {topCategories.slice(0, 4).map((cat) => {
                const hasCap = cat.budgetLimit > 0;
                const capPct = hasCap ? Math.round((cat.value / cat.budgetLimit) * 100) : 0;
                const barWidth = hasCap
                  ? Math.min(100, capPct)
                  : Math.min(100, Math.round(cat.percent));
                const isOverCap = hasCap && cat.value > cat.budgetLimit;
                const isWarnCap = hasCap && !isOverCap && capPct >= 80;

                return (
                  <div key={cat.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: `${cat.color}18`,
                            color: cat.color,
                          }}
                        >
                          <DynamicIcon name={cat.icon} size={15} animate={false} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
                            {cat.name}
                          </p>
                          <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500">
                            {hasCap
                              ? `${capPct}% من السقف (${fmt(cat.budgetLimit)})`
                              : `${Math.round(cat.percent)}% من المصاريف`}
                          </p>
                        </div>
                      </div>

                      <span
                        className="text-xs font-black font-mono tabular-nums text-slate-900 dark:text-white shrink-0"
                        dir="ltr"
                      >
                        {fmt(cat.value)}
                      </span>
                    </div>

                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-500',
                          isOverCap
                            ? 'bg-rose-500'
                            : isWarnCap
                            ? 'bg-amber-500'
                            : ''
                        )}
                        style={{
                          width: `${barWidth}%`,
                          ...(isOverCap || isWarnCap ? {} : { backgroundColor: cat.color }),
                        }}
                      />
                    </div>
                  </div>
                );
              })}

              {/* Compact 50/30/20 Needs/Wants Split */}
              {totalMonthlyConsumption > 0 && totalTypeBase > 0 && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <div className="h-2 w-full rounded-full overflow-hidden flex bg-slate-100 dark:bg-slate-800">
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
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      ضروريات {needPct}%
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-amber-400" />
                      كماليات {wantPct}%
                    </span>
                    {savingPct > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-sky-500" />
                        ادخار {savingPct}%
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Compact Active Signals (Market Basket / Debts / Commitments) or Next Tip */}
        {hasContextSignals ? (
          <div className="card rounded-3xl p-4 space-y-2.5">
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
                  <span className="font-mono tabular-nums font-bold text-slate-700 dark:text-slate-200 shrink-0" dir="ltr">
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
        ) : topTip ? (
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
        ) : null}
      </div>
    </section>
  );
};
