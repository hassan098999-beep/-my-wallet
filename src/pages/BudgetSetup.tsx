import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronRight,
  ChevronLeft,
  Save,
  RotateCcw,
  Sparkles,
  Scale,
  History,
  Copy,
  Eraser,
  Search,
  Lock,
  Layers,
  CheckCircle2,
  AlertTriangle,
  Wallet,
  SlidersHorizontal,
  ArrowDownUp,
} from 'lucide-react';
import { format, parseISO, subMonths, addMonths } from 'date-fns';
import { ar } from 'date-fns/locale';
import toast from 'react-hot-toast';
import { useAppContext } from '../store/AppContext';
import { Budget } from '../types';
import {
  cn,
  formatCurrency,
  getBudgetMonth,
  getBudgetRange,
  hapticFeedback,
  safeParseISO,
} from '../utils';
import { showUndoToast } from '../utils/undoToast';
import { CategoryAllocationRow } from '../components/budget/CategoryAllocationRow';
import {
  computeThreeMonthAverages,
  distributeBy503020,
  distributeByWeights,
  distributeEvenly,
  distributeRemainder,
  getBucketType,
  getSmartStep,
  roundAllocation,
  scaleToFitTotal,
} from '../components/budget/budgetAllocationUtils';

type FilterMode = 'all' | 'need' | 'want' | 'saving' | 'allocated' | 'unallocated';
type SortMode = 'default' | 'allocated_desc' | 'spent_desc' | 'avg_desc';

function normalizeMap(
  source: Record<string, number> | undefined,
  categoryIds: Set<string>,
  currency: string
): Record<string, number> {
  const result: Record<string, number> = {};
  if (!source) return result;
  for (const [id, val] of Object.entries(source)) {
    if (categoryIds.has(id) && typeof val === 'number' && val > 0) {
      result[id] = roundAllocation(val, currency);
    }
  }
  return result;
}

export const BudgetSetup: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    budgets = [],
    setBudget,
    expenses = [],
    income = [],
    categories = [],
    currency,
    firstDayOfMonth,
    hideBalances,
  } = useAppContext();

  const effectiveFirstDay = firstDayOfMonth || 1;
  const urlMonth = searchParams.get('month');
  const defaultMonth = useMemo(() => {
    if (urlMonth && /^\d{4}-\d{2}$/.test(urlMonth)) return urlMonth;
    return getBudgetMonth(new Date(), effectiveFirstDay);
  }, [urlMonth, effectiveFirstDay]);

  const [selectedMonth, setSelectedMonth] = useState<string>(defaultMonth);

  useEffect(() => {
    if (urlMonth && /^\d{4}-\d{2}$/.test(urlMonth) && urlMonth !== selectedMonth) {
      setSelectedMonth(urlMonth);
    }
  }, [urlMonth, selectedMonth]);

  const handleMonthChange = (nextMonth: string) => {
    hapticFeedback('light');
    setSelectedMonth(nextMonth);
    setSearchParams({ month: nextMonth }, { replace: true });
  };

  const categoryIdSet = useMemo(() => new Set(categories.map((c) => c.id)), [categories]);

  const savedBudget = useMemo(
    () => budgets.find((b) => b.month === selectedMonth) || null,
    [budgets, selectedMonth]
  );

  const initialTotal = savedBudget?.amount || savedBudget?.totalLimit || 1500;
  const [totalLimitInput, setTotalLimitInput] = useState<string>(initialTotal.toString());
  const [draftBudgets, setDraftBudgets] = useState<Record<string, number>>(() =>
    normalizeMap(savedBudget?.categoryBudgets, categoryIdSet, currency)
  );
  const [lockedIds, setLockedIds] = useState<Set<string>>(() => new Set());
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [sortMode, setSortMode] = useState<SortMode>('default');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Sync draft when month or saved budget changes
  useEffect(() => {
    const current = budgets.find((b) => b.month === selectedMonth);
    const amt = current?.amount || current?.totalLimit || 1500;
    setTotalLimitInput(amt.toString());
    setDraftBudgets(normalizeMap(current?.categoryBudgets, categoryIdSet, currency));
    setLockedIds(new Set());
  }, [selectedMonth, savedBudget?.id, savedBudget?.amount, savedBudget?.totalLimit, savedBudget?.categoryBudgets, categoryIdSet, currency]);

  const displayMonthName = useMemo(() => {
    try {
      return format(parseISO(`${selectedMonth}-01`), 'MMMM yyyy', { locale: ar });
    } catch {
      return selectedMonth;
    }
  }, [selectedMonth]);

  const { start: monthStart, end: monthEnd } = useMemo(
    () => getBudgetRange(selectedMonth, effectiveFirstDay),
    [selectedMonth, effectiveFirstDay]
  );

  const cycleLabel = useMemo(() => {
    try {
      return `${format(monthStart, 'd MMM', { locale: ar })} – ${format(monthEnd, 'd MMM', { locale: ar })}`;
    } catch {
      return '';
    }
  }, [monthStart, monthEnd]);

  // Month actual spending per category
  const categorySpentMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const exp of expenses) {
      if (exp.isTransfer) continue;
      const d =
        exp.parsedDate instanceof Date && !isNaN(exp.parsedDate.getTime())
          ? exp.parsedDate
          : safeParseISO(exp.date);
      if (d >= monthStart && d <= monthEnd) {
        map[exp.categoryId] = (map[exp.categoryId] || 0) + exp.amount;
      }
    }
    return map;
  }, [expenses, monthStart, monthEnd]);

  // Month recorded income (reference shortcut)
  const monthIncomeTotal = useMemo(() => {
    let sum = 0;
    for (const inc of income) {
      if (inc.isTransfer) continue;
      const d =
        inc.parsedDate instanceof Date && !isNaN(inc.parsedDate.getTime())
          ? inc.parsedDate
          : safeParseISO(inc.date);
      if (d >= monthStart && d <= monthEnd) {
        sum += inc.amount;
      }
    }
    return roundAllocation(sum, currency);
  }, [income, monthStart, monthEnd, currency]);

  // 3-month spending averages
  const historyStats = useMemo(
    () => computeThreeMonthAverages(expenses, selectedMonth, effectiveFirstDay, currency),
    [expenses, selectedMonth, effectiveFirstDay, currency]
  );

  // Previous saved budget to copy from
  const sourceBudgetToCopy = useMemo(() => {
    if (!budgets.length) return null;
    let exactPrev = '';
    try {
      exactPrev = format(subMonths(parseISO(`${selectedMonth}-01`), 1), 'yyyy-MM');
    } catch {
      return null;
    }
    const chosen =
      budgets.find((b) => b.month === exactPrev) ||
      [...budgets]
        .filter((b) => b.month < selectedMonth)
        .sort((a, b) => b.month.localeCompare(a.month))[0] ||
      null;
    if (!chosen) return null;
    let label = chosen.month;
    try {
      label = format(parseISO(`${chosen.month}-01`), 'MMMM yyyy', { locale: ar });
    } catch {}
    return { budget: chosen, label, isExactPrevious: chosen.month === exactPrev };
  }, [budgets, selectedMonth]);

  // Totals & bucket breakdowns
  const totalBudget = useMemo(() => {
    const parsed = parseFloat(totalLimitInput);
    return Number.isFinite(parsed) && parsed > 0 ? roundAllocation(parsed, currency) : 0;
  }, [totalLimitInput, currency]);

  const allocationSummary = useMemo(() => {
    let need = 0;
    let want = 0;
    let saving = 0;
    let allocatedCount = 0;

    for (const cat of categories) {
      const val = Math.max(0, draftBudgets[cat.id] || 0);
      if (val <= 0) continue;
      allocatedCount += 1;
      const bucket = getBucketType(cat);
      if (bucket === 'need') need += val;
      else if (bucket === 'want') want += val;
      else saving += val;
    }

    const totalAllocated = roundAllocation(need + want + saving, currency);
    const diff = roundAllocation(Math.abs(totalBudget - totalAllocated), currency);
    const isOver = totalAllocated > totalBudget + 0.001;
    const isBalanced = totalBudget > 0 && diff <= 0.01;
    const unallocated = isOver ? 0 : diff;
    const overAllocated = isOver ? diff : 0;

    return {
      need: roundAllocation(need, currency),
      want: roundAllocation(want, currency),
      saving: roundAllocation(saving, currency),
      totalAllocated,
      unallocated,
      overAllocated,
      isOver,
      isBalanced,
      allocatedCount,
    };
  }, [categories, draftBudgets, totalBudget, currency]);

  // Unsaved changes check
  const hasUnsavedChanges = useMemo(() => {
    const baseAmount = savedBudget?.amount || savedBudget?.totalLimit || 1500;
    if (!savedBudget) return true;
    if (Math.abs(totalBudget - baseAmount) > 0.001) return true;
    const baseMap = normalizeMap(savedBudget.categoryBudgets, categoryIdSet, currency);
    for (const cat of categories) {
      const a = roundAllocation(draftBudgets[cat.id] || 0, currency);
      const b = roundAllocation(baseMap[cat.id] || 0, currency);
      if (Math.abs(a - b) > 0.001) return true;
    }
    return false;
  }, [savedBudget, totalBudget, draftBudgets, categories, categoryIdSet, currency]);

  const step = useMemo(() => getSmartStep(totalBudget || 1500), [totalBudget]);

  const handleAmountChange = useCallback(
    (categoryId: string, amount: number) => {
      setDraftBudgets((prev) => ({
        ...prev,
        [categoryId]: roundAllocation(Math.max(0, amount), currency),
      }));
    },
    [currency]
  );

  const handleToggleLock = useCallback((categoryId: string) => {
    setLockedIds((prev) => {
      const next = new Set(prev);
      if (next.has(categoryId)) next.delete(categoryId);
      else next.add(categoryId);
      return next;
    });
  }, []);

  // Smart distribution actions
  const apply503020 = () => {
    if (totalBudget <= 0) {
      toast.error('أدخل أولاً الحد الإجمالي للميزانية الشهرية');
      return;
    }
    hapticFeedback('medium');
    const next = distributeBy503020(
      totalBudget,
      categories,
      draftBudgets,
      lockedIds,
      historyStats.byCategory,
      currency
    );
    setDraftBudgets(next);
    toast.success(
      lockedIds.size > 0
        ? 'تم التوزيع وفق قاعدة 50/30/20 مع الحفاظ على الفئات المثبّتة'
        : 'تم توزيع الميزانية وفق قاعدة 50/30/20'
    );
  };

  const applyByHistory = () => {
    if (totalBudget <= 0) {
      toast.error('أدخل أولاً الحد الإجمالي للميزانية الشهرية');
      return;
    }
    if (historyStats.monthsCounted === 0 || historyStats.totalAverage <= 0) {
      toast.error('لا توجد بيانات إنفاق سابقة كافية بعد للاقتراح');
      return;
    }
    const next = distributeByWeights(
      totalBudget,
      categories,
      draftBudgets,
      lockedIds,
      historyStats.byCategory,
      currency
    );
    if (!next) {
      toast.error('لا توجد فئات غير مثبّتة لها سجل إنفاق سابق');
      return;
    }
    hapticFeedback('medium');
    setDraftBudgets(next);
    toast.success(`تم التوزيع حسب متوسط إنفاق آخر ${historyStats.monthsCounted} أشهر`);
  };

  const applyEvenly = () => {
    if (totalBudget <= 0) {
      toast.error('أدخل أولاً الحد الإجمالي للميزانية الشهرية');
      return;
    }
    hapticFeedback('medium');
    setDraftBudgets(distributeEvenly(totalBudget, categories, draftBudgets, lockedIds, currency));
    toast.success(
      lockedIds.size > 0
        ? 'تم توزيع المتبقي بالتساوي على الفئات غير المثبّتة'
        : 'تم توزيع الميزانية بالتساوي على الفئات'
    );
  };

  const applyCopyPrevious = () => {
    if (!sourceBudgetToCopy) return;
    hapticFeedback('medium');
    const srcTotal = sourceBudgetToCopy.budget.amount || sourceBudgetToCopy.budget.totalLimit || 1500;
    const copied = normalizeMap(sourceBudgetToCopy.budget.categoryBudgets, categoryIdSet, currency);
    setTotalLimitInput(srcTotal.toString());
    setDraftBudgets((prev) => {
      const merged = { ...copied };
      for (const id of lockedIds) {
        merged[id] = prev[id] || 0;
      }
      return merged;
    });
    toast.success(`تم نسخ ميزانية ${sourceBudgetToCopy.label} — اضغط حفظ لتفعيلها`);
  };

  const applyClearUnlocked = () => {
    const prevSnapshot = { ...draftBudgets };
    hapticFeedback('light');
    setDraftBudgets((prev) => {
      const next: Record<string, number> = {};
      for (const id of lockedIds) {
        if ((prev[id] || 0) > 0) next[id] = prev[id];
      }
      return next;
    });
    showUndoToast(
      lockedIds.size > 0 ? 'تم تصفير الفئات غير المثبّتة' : 'تم تصفير جميع توزيعات الفئات',
      () => setDraftBudgets(prevSnapshot)
    );
  };

  const handleFillRemainder = () => {
    if (allocationSummary.unallocated <= 0) return;
    hapticFeedback('light');
    setDraftBudgets(
      distributeRemainder(totalBudget, categories, draftBudgets, lockedIds, currency)
    );
    toast.success('تم توزيع المبلغ المتبقي على الفئات غير المثبّتة');
  };

  const handleScaleToFit = () => {
    if (!allocationSummary.isOver) return;
    hapticFeedback('light');
    setDraftBudgets(
      scaleToFitTotal(totalBudget, categories, draftBudgets, lockedIds, currency)
    );
    toast.success('تم تقليص الفئات غير المثبّتة لتتوافق مع الإجمالي');
  };

  const handleMatchTotalToAllocated = () => {
    if (allocationSummary.totalAllocated <= 0) return;
    hapticFeedback('light');
    setTotalLimitInput(allocationSummary.totalAllocated.toString());
    toast.success('تم ضبط الحد الإجمالي ليتطابق مع مجموع الفئات');
  };

  const handleRevertDraft = () => {
    hapticFeedback('light');
    const current = savedBudget;
    setTotalLimitInput((current?.amount || current?.totalLimit || 1500).toString());
    setDraftBudgets(normalizeMap(current?.categoryBudgets, categoryIdSet, currency));
    toast.success('تم التراجع عن التعديلات غير المحفوظة');
  };

  const handleSave = async () => {
    if (totalBudget <= 0) {
      toast.error('الرجاء إدخال حد إجمالي صحيح للميزانية الشهرية');
      return;
    }
    setIsSaving(true);
    try {
      const previousBudgetSnapshot: Budget | null = savedBudget
        ? { ...savedBudget, categoryBudgets: { ...(savedBudget.categoryBudgets || {}) } }
        : null;

      const cleanedMap: Record<string, number> = {};
      for (const cat of categories) {
        const val = roundAllocation(draftBudgets[cat.id] || 0, currency);
        if (val > 0) cleanedMap[cat.id] = val;
      }

      const payload: Budget = {
        ...(savedBudget || {}),
        id: savedBudget?.id || `b-${selectedMonth}`,
        month: selectedMonth,
        amount: totalBudget,
        totalLimit: totalBudget,
        dailyLimit: roundAllocation(totalBudget / 30, currency),
        categoryBudgets: cleanedMap,
      };

      await setBudget(payload);
      hapticFeedback('success');

      if (previousBudgetSnapshot) {
        showUndoToast(`تم حفظ ميزانية ${displayMonthName}`, async () => {
          await setBudget(previousBudgetSnapshot);
        });
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Filtered and sorted categories
  const visibleCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = categories.filter((cat) => {
      if (q && !cat.name.toLowerCase().includes(q)) return false;
      const val = draftBudgets[cat.id] || 0;
      const bucket = getBucketType(cat);
      if (filterMode === 'need') return bucket === 'need';
      if (filterMode === 'want') return bucket === 'want';
      if (filterMode === 'saving') return bucket === 'saving';
      if (filterMode === 'allocated') return val > 0;
      if (filterMode === 'unallocated') return val <= 0;
      return true;
    });

    if (sortMode === 'allocated_desc') {
      list = [...list].sort((a, b) => (draftBudgets[b.id] || 0) - (draftBudgets[a.id] || 0));
    } else if (sortMode === 'spent_desc') {
      list = [...list].sort((a, b) => (categorySpentMap[b.id] || 0) - (categorySpentMap[a.id] || 0));
    } else if (sortMode === 'avg_desc') {
      list = [...list].sort(
        (a, b) => (historyStats.byCategory[b.id] || 0) - (historyStats.byCategory[a.id] || 0)
      );
    }
    return list;
  }, [categories, searchQuery, filterMode, sortMode, draftBudgets, categorySpentMap, historyStats.byCategory]);

  const displayMoney = (val: number) => (hideBalances ? '•••' : formatCurrency(val, currency));

  const pctOfTotal = (val: number) =>
    totalBudget > 0 ? Math.min(100, Math.round((val / totalBudget) * 1000) / 10) : 0;

  const needPct = pctOfTotal(allocationSummary.need);
  const wantPct = pctOfTotal(allocationSummary.want);
  const savingPct = pctOfTotal(allocationSummary.saving);
  const barScale = Math.max(totalBudget, allocationSummary.totalAllocated, 1);

  return (
    <div className="space-y-4 sm:space-y-5 font-tajawal max-w-5xl mx-auto pb-32 sm:pb-28" dir="rtl">
      {/* Page Header */}
      <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3.5">
        <div className="flex items-start sm:items-center gap-3">
          <button
            type="button"
            onClick={() => {
              hapticFeedback('light');
              navigate(`/budget?month=${selectedMonth}`);
            }}
            aria-label="العودة إلى صفحة الميزانية"
            className="w-10 h-10 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <ArrowRight size={19} />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base sm:text-xl font-black text-slate-900 dark:text-white">
                ضبط وتوزيع الميزانية الشهرية
              </h1>
              <span
                className={cn(
                  'text-[10px] font-black px-2 py-0.5 rounded-full border',
                  hasUnsavedChanges
                    ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/70'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/70'
                )}
              >
                {hasUnsavedChanges ? 'تعديلات غير محفوظة' : 'محفوظة'}
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-semibold mt-0.5">
              حدد سقف الشهر ووزّع المبالغ بدقة على الفئات مع دعم التوزيع التلقائي والتثبيت
              {cycleLabel && <span className="mr-1.5 text-slate-400">({cycleLabel})</span>}
            </p>
          </div>
        </div>

        {/* Month Switcher & Categories Link */}
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/categories"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-slate-100 hover:bg-emerald-50 dark:bg-slate-800 dark:hover:bg-emerald-950/40 text-slate-700 hover:text-emerald-700 dark:text-slate-200 dark:hover:text-emerald-300 border border-slate-200/70 dark:border-slate-700/70 text-xs font-bold transition-colors"
          >
            <Layers size={14} />
            <span>إدارة الفئات</span>
          </Link>

          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl border border-slate-200/60 dark:border-slate-700/60">
            <button
              type="button"
              aria-label="الشهر السابق"
              onClick={() => {
                try {
                  handleMonthChange(format(subMonths(parseISO(`${selectedMonth}-01`), 1), 'yyyy-MM'));
                } catch {}
              }}
              className="w-8 h-8 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
            <span className="text-xs font-black px-2.5 text-slate-900 dark:text-white whitespace-nowrap">
              {displayMonthName}
            </span>
            <button
              type="button"
              aria-label="الشهر التالي"
              onClick={() => {
                try {
                  handleMonthChange(format(addMonths(parseISO(`${selectedMonth}-01`), 1), 'yyyy-MM'));
                } catch {}
              }}
              className="w-8 h-8 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Hero Total Budget & Live Allocation Meter */}
      <div className="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          {/* Total Monthly Limit Input */}
          <div className="lg:col-span-5 space-y-2.5">
            <label
              htmlFor="monthly-total-budget-input"
              className="flex items-center gap-1.5 text-xs font-black text-slate-800 dark:text-slate-200"
            >
              <Wallet size={15} className="text-emerald-600 dark:text-emerald-400" />
              <span>السقف الإجمالي للميزانية الشهرية ({currency})</span>
            </label>

            <div className="relative">
              <input
                id="monthly-total-budget-input"
                type="number"
                step="any"
                min="0"
                dir="ltr"
                value={totalLimitInput}
                onChange={(e) => setTotalLimitInput(e.target.value)}
                placeholder="1500"
                className="w-full h-14 px-4 pl-16 rounded-2xl bg-slate-50 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 focus:border-emerald-500 focus:outline-none text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white"
              />
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-black text-slate-400 pointer-events-none">
                {currency}
              </span>
            </div>

            {/* Quick Total Reference Chips */}
            <div className="flex flex-wrap gap-1.5">
              {monthIncomeTotal > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    hapticFeedback('light');
                    setTotalLimitInput(monthIncomeTotal.toString());
                  }}
                  className="px-2.5 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/70 text-[11px] font-bold transition-colors cursor-pointer"
                >
                  من دخل الشهر: <span className="font-mono tabular-nums" dir="ltr">{displayMoney(monthIncomeTotal)}</span>
                </button>
              )}

              {historyStats.totalAverage > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    hapticFeedback('light');
                    setTotalLimitInput(historyStats.totalAverage.toString());
                  }}
                  className="px-2.5 py-1 rounded-xl bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/40 dark:hover:bg-sky-950/70 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-800/70 text-[11px] font-bold transition-colors cursor-pointer"
                >
                  متوسط الصرف: <span className="font-mono tabular-nums" dir="ltr">{displayMoney(historyStats.totalAverage)}</span>
                </button>
              )}

              {sourceBudgetToCopy && (
                <button
                  type="button"
                  onClick={applyCopyPrevious}
                  className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-slate-700 text-[11px] font-bold transition-colors cursor-pointer inline-flex items-center gap-1"
                >
                  <Copy size={11} />
                  <span>نسخ {sourceBudgetToCopy.isExactPrevious ? 'الشهر السابق' : sourceBudgetToCopy.label}</span>
                </button>
              )}
            </div>
          </div>

          {/* Live Allocation Summary Tiles */}
          <div className="lg:col-span-7 grid grid-cols-3 gap-2.5 sm:gap-3">
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
              <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
                الموزّع على الفئات
              </span>
              <span
                className="text-sm sm:text-lg font-black font-mono tabular-nums text-slate-900 dark:text-white mt-1 block truncate"
                dir="ltr"
              >
                {displayMoney(allocationSummary.totalAllocated)}
              </span>
              <span className="text-[10px] font-bold text-slate-400 mt-0.5 block">
                {allocationSummary.allocatedCount} من {categories.length} فئة
              </span>
            </div>

            <div
              className={cn(
                'p-3.5 rounded-2xl border',
                allocationSummary.isOver
                  ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/70'
                  : allocationSummary.isBalanced
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70'
                  : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/70'
              )}
            >
              <span
                className={cn(
                  'text-[10px] sm:text-[11px] font-bold block',
                  allocationSummary.isOver
                    ? 'text-rose-700 dark:text-rose-300'
                    : allocationSummary.isBalanced
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-amber-700 dark:text-amber-300'
                )}
              >
                {allocationSummary.isOver
                  ? 'تجاوز التوزيع'
                  : allocationSummary.isBalanced
                  ? 'الحالة'
                  : 'المتبقي للتوزيع'}
              </span>
              <span
                className={cn(
                  'text-sm sm:text-lg font-black font-mono tabular-nums mt-1 block truncate',
                  allocationSummary.isOver
                    ? 'text-rose-600 dark:text-rose-400'
                    : allocationSummary.isBalanced
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-300'
                )}
                dir={allocationSummary.isBalanced ? 'rtl' : 'ltr'}
              >
                {allocationSummary.isBalanced
                  ? 'متوازن'
                  : allocationSummary.isOver
                  ? `+${displayMoney(allocationSummary.overAllocated)}`
                  : displayMoney(allocationSummary.unallocated)}
              </span>
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 mt-0.5 block">
                {totalBudget > 0 ? `${Math.round((allocationSummary.totalAllocated / totalBudget) * 100)}% موزّع` : '—'}
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
              <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
                الحد اليومي التقريبي
              </span>
              <span
                className="text-sm sm:text-lg font-black font-mono tabular-nums text-indigo-700 dark:text-indigo-300 mt-1 block truncate"
                dir="ltr"
              >
                {displayMoney(totalBudget / 30)}
              </span>
              <span className="text-[10px] font-bold text-slate-400 mt-0.5 block">لكل يوم بالشهر</span>
            </div>
          </div>
        </div>

        {/* Segmented Allocation Bar */}
        <div className="space-y-2">
          <div className="h-3.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
            {allocationSummary.need > 0 && (
              <div
                className="h-full bg-sky-500 transition-all duration-200"
                style={{ width: `${(allocationSummary.need / barScale) * 100}%` }}
                title={`أساسيات: ${displayMoney(allocationSummary.need)}`}
              />
            )}
            {allocationSummary.want > 0 && (
              <div
                className="h-full bg-violet-500 transition-all duration-200"
                style={{ width: `${(allocationSummary.want / barScale) * 100}%` }}
                title={`رغبات: ${displayMoney(allocationSummary.want)}`}
              />
            )}
            {allocationSummary.saving > 0 && (
              <div
                className="h-full bg-emerald-500 transition-all duration-200"
                style={{ width: `${(allocationSummary.saving / barScale) * 100}%` }}
                title={`ادخار: ${displayMoney(allocationSummary.saving)}`}
              />
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
            <div className="flex flex-wrap items-center gap-3 text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
                <span>أساسيات ({needPct}%)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-violet-500" />
                <span>رغبات ({wantPct}%)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span>ادخار ({savingPct}%)</span>
              </span>
            </div>

            {allocationSummary.isBalanced ? (
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 size={13} />
                <span>الميزانية موزّعة بالكامل بنجاح</span>
              </span>
            ) : allocationSummary.isOver ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                  <AlertTriangle size={13} />
                  <span>التوزيع يفوق الإجمالي</span>
                </span>
                <button
                  type="button"
                  onClick={handleMatchTotalToAllocated}
                  className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-black transition-colors cursor-pointer"
                >
                  رفع الإجمالي إلى {displayMoney(allocationSummary.totalAllocated)}
                </button>
                <button
                  type="button"
                  onClick={handleScaleToFit}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-black transition-colors cursor-pointer"
                >
                  موازنة النسب
                </button>
              </div>
            ) : (
              totalBudget > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleFillRemainder}
                    className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-black transition-colors cursor-pointer"
                  >
                    توزيع المتبقي تلقائياً ({displayMoney(allocationSummary.unallocated)})
                  </button>
                  {allocationSummary.totalAllocated > 0 && (
                    <button
                      type="button"
                      onClick={handleMatchTotalToAllocated}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-black transition-colors cursor-pointer"
                    >
                      ضبط الإجمالي على الموزّع
                    </button>
                  )}
                </div>
              )
            )}
          </div>
        </div>
      </div>

      {/* 50 / 30 / 20 Bucket Breakdown */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          {
            key: 'need' as const,
            title: 'الأساسيات والضروريات',
            targetPct: 50,
            amount: allocationSummary.need,
            pct: needPct,
            barColor: 'bg-sky-500',
            textColor: 'text-sky-700 dark:text-sky-300',
            bgColor: 'bg-sky-50/70 dark:bg-sky-950/25 border-sky-200/70 dark:border-sky-900/50',
          },
          {
            key: 'want' as const,
            title: 'الرغبات والكماليات',
            targetPct: 30,
            amount: allocationSummary.want,
            pct: wantPct,
            barColor: 'bg-violet-500',
            textColor: 'text-violet-700 dark:text-violet-300',
            bgColor: 'bg-violet-50/70 dark:bg-violet-950/25 border-violet-200/70 dark:border-violet-900/50',
          },
          {
            key: 'saving' as const,
            title: 'الادخار والأهداف',
            targetPct: 20,
            amount: allocationSummary.saving,
            pct: savingPct,
            barColor: 'bg-emerald-500',
            textColor: 'text-emerald-700 dark:text-emerald-300',
            bgColor: 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200/70 dark:border-emerald-900/50',
          },
        ].map((bucket) => (
          <button
            key={bucket.key}
            type="button"
            onClick={() => {
              hapticFeedback('light');
              setFilterMode((prev) => (prev === bucket.key ? 'all' : bucket.key));
            }}
            className={cn(
              'p-4 rounded-2xl border text-right transition-colors cursor-pointer space-y-2',
              bucket.bgColor,
              filterMode === bucket.key && 'ring-2 ring-offset-1 ring-slate-900/20 dark:ring-white/30'
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-slate-900 dark:text-white">{bucket.title}</span>
              <span className={cn('text-[10px] font-black font-mono tabular-nums', bucket.textColor)} dir="ltr">
                {bucket.pct}% / {bucket.targetPct}%
              </span>
            </div>
            <div className="text-base font-black font-mono tabular-nums text-slate-900 dark:text-white" dir="ltr">
              {displayMoney(bucket.amount)}
            </div>
            <div className="relative h-1.5 w-full rounded-full bg-white/80 dark:bg-slate-900/70 overflow-hidden">
              <div
                className={cn('h-full rounded-full transition-all duration-200', bucket.barColor)}
                style={{ width: `${Math.min(100, (bucket.pct / Math.max(bucket.targetPct, 1)) * 100)}%` }}
              />
            </div>
          </button>
        ))}
      </div>

      {/* Smart Distribution Toolbar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-indigo-500" />
            <h2 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
              استراتيجيات التوزيع الذكي بنقرة واحدة
            </h2>
          </div>

          {lockedIds.size > 0 && (
            <button
              type="button"
              onClick={() => {
                hapticFeedback('light');
                setLockedIds(new Set());
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70 text-[11px] font-black cursor-pointer"
            >
              <Lock size={12} />
              <span>{lockedIds.size} فئات مثبّتة (فك التثبيت)</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={apply503020}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/70 text-xs font-black transition-colors cursor-pointer"
          >
            <Scale size={14} />
            <span>قاعدة 50/30/20</span>
          </button>

          <button
            type="button"
            onClick={applyByHistory}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/40 dark:hover:bg-sky-950/70 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-800/70 text-xs font-black transition-colors cursor-pointer"
          >
            <History size={14} />
            <span>حسب متوسط 3 أشهر</span>
          </button>

          <button
            type="button"
            onClick={applyEvenly}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/70 text-xs font-black transition-colors cursor-pointer"
          >
            <SlidersHorizontal size={14} />
            <span>توزيع متساوٍ</span>
          </button>

          {sourceBudgetToCopy && (
            <button
              type="button"
              onClick={applyCopyPrevious}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-slate-700 text-xs font-bold transition-colors cursor-pointer"
            >
              <Copy size={14} />
              <span>نسخ {sourceBudgetToCopy.isExactPrevious ? 'الشهر السابق' : sourceBudgetToCopy.label}</span>
            </button>
          )}

          <button
            type="button"
            onClick={applyClearUnlocked}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/35 dark:hover:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-900/60 text-xs font-bold transition-colors cursor-pointer mr-auto"
          >
            <Eraser size={14} />
            <span>تصفير الكل</span>
          </button>
        </div>
      </div>

      {/* Filters & Search Bar */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث عن فئة مصاريف..."
              className="w-full h-11 pr-10 pl-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ArrowDownUp size={15} className="text-slate-400" />
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              aria-label="ترتيب الفئات"
              className="h-11 px-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="default">الترتيب الافتراضي</option>
              <option value="allocated_desc">الأعلى تخصيصاً</option>
              <option value="spent_desc">الأعلى إنفاقاً هذا الشهر</option>
              <option value="avg_desc">الأعلى في متوسط 3 أشهر</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: `الكل (${categories.length})` },
              { id: 'need', label: 'أساسيات' },
              { id: 'want', label: 'رغبات' },
              { id: 'saving', label: 'ادخار' },
              { id: 'allocated', label: `مخصصة (${allocationSummary.allocatedCount})` },
              { id: 'unallocated', label: `غير مخصصة (${categories.length - allocationSummary.allocatedCount})` },
            ] as { id: FilterMode; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                hapticFeedback('light');
                setFilterMode(tab.id);
              }}
              className={cn(
                'px-3 py-1.5 rounded-xl text-[11px] font-black border transition-colors cursor-pointer',
                filterMode === tab.id
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Category Allocation Grid */}
      {visibleCategories.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-8 text-center space-y-2">
          <p className="text-sm font-black text-slate-900 dark:text-white">لا توجد فئات مطابقة للبحث أو الفلتر</p>
          <p className="text-xs text-slate-400 font-semibold">جرّب تغيير خيار التصفية أو إضافة فئة جديدة من الإعدادات</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {visibleCategories.map((cat) => (
            <CategoryAllocationRow
              key={cat.id}
              category={cat}
              allocated={draftBudgets[cat.id] || 0}
              totalBudget={totalBudget}
              spent={categorySpentMap[cat.id] || 0}
              avg3Month={historyStats.byCategory[cat.id] || 0}
              isLocked={lockedIds.has(cat.id)}
              step={step}
              currency={currency}
              hideBalances={hideBalances}
              onChangeAmount={handleAmountChange}
              onToggleLock={handleToggleLock}
            />
          ))}
        </div>
      )}

      {/* Sticky Bottom Save Action Bar */}
      <div className="fixed bottom-[4.5rem] md:bottom-5 left-3 right-3 md:left-auto md:right-auto md:w-[calc(100%-19rem)] max-w-5xl md:mx-auto z-30 pointer-events-none flex justify-center">
        <div className="w-full pointer-events-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl p-3 sm:px-4 sm:py-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 text-xs font-bold min-w-0">
            <div className="hidden sm:block">
              <span className="text-[10px] text-slate-400 block">الموزّع / الإجمالي</span>
              <span className="font-mono tabular-nums font-black text-slate-900 dark:text-white" dir="ltr">
                {displayMoney(allocationSummary.totalAllocated)} / {displayMoney(totalBudget)}
              </span>
            </div>

            <div className="text-[11px] font-black">
              {allocationSummary.isOver ? (
                <span className="text-rose-600 dark:text-rose-400">
                  زيادة: <span className="font-mono tabular-nums" dir="ltr">{displayMoney(allocationSummary.overAllocated)}</span>
                </span>
              ) : allocationSummary.isBalanced ? (
                <span className="text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                  <CheckCircle2 size={14} />
                  <span>توزيع متوازن</span>
                </span>
              ) : (
                <span className="text-amber-700 dark:text-amber-300">
                  متبقٍ: <span className="font-mono tabular-nums" dir="ltr">{displayMoney(allocationSummary.unallocated)}</span>
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 mr-auto">
            {hasUnsavedChanges && savedBudget && (
              <button
                type="button"
                onClick={handleRevertDraft}
                className="h-10 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw size={14} />
                <span className="hidden sm:inline">تراجع</span>
              </button>
            )}

            <button
              type="button"
              disabled={isSaving || totalBudget <= 0}
              onClick={handleSave}
              className="h-10 px-5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 text-white text-xs sm:text-sm font-black shadow-md shadow-emerald-600/20 inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Save size={16} />
              <span>{isSaving ? 'جارٍ الحفظ...' : 'حفظ الميزانية والتوزيع'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BudgetSetup;
