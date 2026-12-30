import { subDays, subMonths, format, differenceInCalendarDays } from 'date-fns';
import {
  Budget,
  Category,
  CategoryConsumptionStat,
  Expense,
  HabitsTimeframe,
  Mood,
  PaymentMethod,
  SpendingHabitsMetrics,
  WeekdaySpendingStat,
} from '../types';
import { formatCurrency, getBudgetMonth, getBudgetRange, safeParseISO } from './index';

const ARABIC_DAYS = [
  { name: 'الأحد', short: 'أحد', isWeekend: true },
  { name: 'الإثنين', short: 'إثن', isWeekend: false },
  { name: 'الثلاثاء', short: 'ثلا', isWeekend: false },
  { name: 'الأربعاء', short: 'أرب', isWeekend: false },
  { name: 'الخميس', short: 'خمي', isWeekend: false },
  { name: 'الجمعة', short: 'جمع', isWeekend: false },
  { name: 'السبت', short: 'سبت', isWeekend: true },
];

// Display order starting Monday (Tunisia work week)
const WEEKDAY_DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'نقداً (كاش)',
  card: 'بطاقة بنكية',
  transfer: 'تحويل بنكي',
};

const MOOD_LABELS: Record<Mood, string> = {
  happy: 'سعيد',
  neutral: 'عادي',
  sad: 'حزين',
  stressed: 'متوتر',
  excited: 'متحمس',
};

const TIMEFRAME_LABELS: Record<HabitsTimeframe, string> = {
  month: 'هذا الشهر',
  '30d': 'آخر 30 يوماً',
  '90d': 'آخر 90 يوماً',
  all: 'كامل السجل',
};

const round3 = (n: number) => Number((isFinite(n) ? n : 0).toFixed(3));
const round1 = (n: number) => Number((isFinite(n) ? n : 0).toFixed(1));

export function getMicroSpendThreshold(currency: string): number {
  switch (currency) {
    case 'USD':
    case 'EUR':
      return 10;
    case 'SAR':
    case 'AED':
      return 35;
    case 'TND':
    default:
      return 15;
  }
}

function getPeriodRanges(
  timeframe: HabitsTimeframe,
  firstDayOfMonth: number
): { start: Date | null; end: Date; prevStart: Date | null; prevEnd: Date | null; days: number } {
  const now = new Date();
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);

  if (timeframe === 'month') {
    const currentMonth = getBudgetMonth(now, firstDayOfMonth || 1);
    const currentRange = getBudgetRange(currentMonth, firstDayOfMonth || 1);
    const [y, m] = currentMonth.split('-').map(Number);
    const prevMonthStr = format(subMonths(new Date(y, m - 1, 1), 1), 'yyyy-MM');
    const prevRange = getBudgetRange(prevMonthStr, firstDayOfMonth || 1);
    const elapsedDays = Math.max(1, differenceInCalendarDays(now, currentRange.start) + 1);
    return {
      start: currentRange.start,
      end: currentRange.end,
      prevStart: prevRange.start,
      prevEnd: prevRange.end,
      days: elapsedDays,
    };
  }

  if (timeframe === '30d' || timeframe === '90d') {
    const windowDays = timeframe === '30d' ? 30 : 90;
    const start = subDays(now, windowDays - 1);
    start.setHours(0, 0, 0, 0);
    const prevEnd = new Date(start.getTime() - 1);
    const prevStart = subDays(start, windowDays);
    prevStart.setHours(0, 0, 0, 0);
    return { start, end, prevStart, prevEnd, days: windowDays };
  }

  return { start: null, end, prevStart: null, prevEnd: null, days: 30 };
}

function normalizeNote(note?: string): string {
  if (!note) return '';
  return note.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function computeSpendingHabits(
  expenses: Expense[],
  categories: Category[],
  budget: Budget | null,
  firstDayOfMonth: number = 1,
  timeframe: HabitsTimeframe = 'month',
  currency: string = 'TND'
): SpendingHabitsMetrics {
  const validExpenses = (expenses || []).filter(
    (e) => e && !e.isTransfer && typeof e.amount === 'number' && e.amount > 0
  );

  const ranges = getPeriodRanges(timeframe, firstDayOfMonth);
  const categoryMap = new Map<string, Category>();
  (categories || []).forEach((c) => categoryMap.set(c.id, c));

  const currentExpenses: { expense: Expense; date: Date }[] = [];
  const previousExpenses: { expense: Expense; date: Date }[] = [];

  for (const expense of validExpenses) {
    const parsed =
      expense.parsedDate instanceof Date && !isNaN(expense.parsedDate.getTime())
        ? expense.parsedDate
        : safeParseISO(expense.date);

    if (!ranges.start || (parsed >= ranges.start && parsed <= ranges.end)) {
      currentExpenses.push({ expense, date: parsed });
    } else if (ranges.prevStart && ranges.prevEnd && parsed >= ranges.prevStart && parsed <= ranges.prevEnd) {
      previousExpenses.push({ expense, date: parsed });
    }
  }

  const totalSpent = round3(currentExpenses.reduce((sum, x) => sum + x.expense.amount, 0));
  const previousPeriodSpent = round3(previousExpenses.reduce((sum, x) => sum + x.expense.amount, 0));
  const overallChangePercent =
    previousPeriodSpent > 0
      ? round1(((totalSpent - previousPeriodSpent) / previousPeriodSpent) * 100)
      : null;

  const transactionCount = currentExpenses.length;
  const activeDayKeys = new Set(currentExpenses.map((x) => format(x.date, 'yyyy-MM-dd')));
  const activeDaysCount = activeDayKeys.size;

  let periodDays = ranges.days;
  if (timeframe === 'all' && currentExpenses.length > 0) {
    let minTs = Infinity;
    let maxTs = -Infinity;
    for (const x of currentExpenses) {
      const ts = x.date.getTime();
      if (!Number.isFinite(ts)) continue;
      if (ts < minTs) minTs = ts;
      if (ts > maxTs) maxTs = ts;
    }
    if (Number.isFinite(minTs) && Number.isFinite(maxTs)) {
      periodDays = Math.max(1, differenceInCalendarDays(new Date(maxTs), new Date(minTs)) + 1);
    }
  }

  const dailyAverage = totalSpent > 0 ? round3(totalSpent / Math.max(1, periodDays)) : 0;
  const averageTransaction = transactionCount > 0 ? round3(totalSpent / transactionCount) : 0;

  // Previous spend by category
  const prevByCat = new Map<string, number>();
  for (const { expense } of previousExpenses) {
    const key = expense.categoryId || 'uncategorized';
    prevByCat.set(key, (prevByCat.get(key) || 0) + expense.amount);
  }

  // Current spend by category + notes
  const catAccum = new Map<
    string,
    {
      total: number;
      count: number;
      notes: Map<string, { label: string; count: number; total: number }>;
    }
  >();

  // Weekday accumulators (0..6)
  const weekdayAccum = ARABIC_DAYS.map((d, idx) => ({
    dayIndex: idx,
    dayName: d.name,
    shortName: d.short,
    totalSpent: 0,
    transactionCount: 0,
    isWeekend: d.isWeekend,
  }));

  // Needs / Wants / Saving
  const typeTotals = { need: 0, want: 0, saving: 0 };

  // Micro-spending
  const microThreshold = getMicroSpendThreshold(currency);
  let microCount = 0;
  let microTotal = 0;
  const microByCat = new Map<string, number>();

  // Repeated notes across all categories
  const globalNotes = new Map<
    string,
    { label: string; categoryName: string; count: number; total: number }
  >();

  // Payment methods
  const paymentAccum = new Map<PaymentMethod, { total: number; count: number }>();

  // Moods
  const moodAccum = new Map<Mood, { total: number; count: number }>();

  for (const { expense, date } of currentExpenses) {
    const catId = expense.categoryId || 'uncategorized';
    const cat = categoryMap.get(catId);
    const catName = cat?.name || 'أخرى';
    const catType: 'need' | 'want' | 'saving' =
      cat?.type === 'want' || cat?.type === 'saving' || cat?.type === 'need' ? cat.type : 'need';

    typeTotals[catType] += expense.amount;

    let entry = catAccum.get(catId);
    if (!entry) {
      entry = { total: 0, count: 0, notes: new Map() };
      catAccum.set(catId, entry);
    }
    entry.total += expense.amount;
    entry.count += 1;

    const normNote = normalizeNote(expense.note);
    if (normNote.length >= 2) {
      const displayNote = expense.note.trim();
      const cnEntry = entry.notes.get(normNote) || { label: displayNote, count: 0, total: 0 };
      cnEntry.count += 1;
      cnEntry.total += expense.amount;
      entry.notes.set(normNote, cnEntry);

      const gKey = `${catId}::${normNote}`;
      const gEntry = globalNotes.get(gKey) || { label: displayNote, categoryName: catName, count: 0, total: 0 };
      gEntry.count += 1;
      gEntry.total += expense.amount;
      globalNotes.set(gKey, gEntry);
    }

    const dow = date.getDay();
    weekdayAccum[dow].totalSpent += expense.amount;
    weekdayAccum[dow].transactionCount += 1;

    if (expense.amount <= microThreshold) {
      microCount += 1;
      microTotal += expense.amount;
      microByCat.set(catName, (microByCat.get(catName) || 0) + expense.amount);
    }

    const method: PaymentMethod = expense.paymentMethod || 'cash';
    const pEntry = paymentAccum.get(method) || { total: 0, count: 0 };
    pEntry.total += expense.amount;
    pEntry.count += 1;
    paymentAccum.set(method, pEntry);

    if (expense.mood) {
      const mEntry = moodAccum.get(expense.mood) || { total: 0, count: 0 };
      mEntry.total += expense.amount;
      mEntry.count += 1;
      moodAccum.set(expense.mood, mEntry);
    }
  }

  const categoryBudgets = timeframe === 'month' ? budget?.categoryBudgets || {} : {};
  const topCategories: CategoryConsumptionStat[] = Array.from(catAccum.entries())
    .map(([catId, data]) => {
      const cat = categoryMap.get(catId);
      const prev = round3(prevByCat.get(catId) || 0);
      const spent = round3(data.total);
      const limit = categoryBudgets[catId];
      const topNotes = Array.from(data.notes.values())
        .sort((a, b) => b.total - a.total)
        .slice(0, 3)
        .map((n) => ({ note: n.label, count: n.count, total: round3(n.total) }));

      return {
        categoryId: catId,
        categoryName: cat?.name || 'أخرى',
        categoryColor: cat?.color || '#64748b',
        categoryIcon: cat?.icon || 'Tag',
        categoryType:
          cat?.type === 'want' || cat?.type === 'saving' || cat?.type === 'need' ? cat.type : 'need',
        totalSpent: spent,
        previousPeriodSpent: prev,
        sharePercent: totalSpent > 0 ? round1((spent / totalSpent) * 100) : 0,
        changePercent: prev > 0 ? round1(((spent - prev) / prev) * 100) : null,
        transactionCount: data.count,
        averageTransaction: round3(spent / Math.max(1, data.count)),
        budgetLimit: typeof limit === 'number' && limit > 0 ? limit : undefined,
        budgetUsagePercent:
          typeof limit === 'number' && limit > 0 ? round1((spent / limit) * 100) : undefined,
        topNotes,
      };
    })
    .sort((a, b) => b.totalSpent - a.totalSpent);

  const weekdayBreakdown: WeekdaySpendingStat[] = WEEKDAY_DISPLAY_ORDER.map((idx) => {
    const d = weekdayAccum[idx];
    return {
      dayIndex: d.dayIndex,
      dayName: d.dayName,
      shortName: d.shortName,
      totalSpent: round3(d.totalSpent),
      transactionCount: d.transactionCount,
      averagePerTx: d.transactionCount > 0 ? round3(d.totalSpent / d.transactionCount) : 0,
      isWeekend: d.isWeekend,
    };
  });

  const peakDay =
    weekdayBreakdown.reduce<WeekdaySpendingStat | null>((best, day) => {
      if (day.totalSpent <= 0) return best;
      if (!best || day.totalSpent > best.totalSpent) return day;
      return best;
    }, null);

  const weekendTotal = weekdayBreakdown
    .filter((d) => d.isWeekend)
    .reduce((sum, d) => sum + d.totalSpent, 0);
  const weekendSharePercent = totalSpent > 0 ? round1((weekendTotal / totalSpent) * 100) : 0;
  const weekdaySharePercent = totalSpent > 0 ? round1(100 - weekendSharePercent) : 0;

  let topMicroCategory: string | undefined;
  let topMicroVal = 0;
  microByCat.forEach((val, name) => {
    if (val > topMicroVal) {
      topMicroVal = val;
      topMicroCategory = name;
    }
  });

  const repeatedItems = Array.from(globalNotes.values())
    .filter((n) => n.count >= 2)
    .sort((a, b) => b.total - a.total)
    .slice(0, 6)
    .map((n) => ({
      note: n.label,
      categoryName: n.categoryName,
      count: n.count,
      total: round3(n.total),
    }));

  const paymentMethods = Array.from(paymentAccum.entries())
    .map(([method, data]) => ({
      method,
      label: PAYMENT_LABELS[method] || method,
      total: round3(data.total),
      sharePercent: totalSpent > 0 ? round1((data.total / totalSpent) * 100) : 0,
      count: data.count,
    }))
    .sort((a, b) => b.total - a.total);

  const moodPatterns = Array.from(moodAccum.entries())
    .map(([mood, data]) => ({
      mood,
      label: MOOD_LABELS[mood] || mood,
      total: round3(data.total),
      count: data.count,
      average: round3(data.total / Math.max(1, data.count)),
    }))
    .sort((a, b) => b.total - a.total);

  const budgetOverruns = topCategories
    .filter((c) => typeof c.budgetLimit === 'number' && c.totalSpent > c.budgetLimit)
    .map((c) => ({
      categoryId: c.categoryId,
      categoryName: c.categoryName,
      spent: c.totalSpent,
      limit: c.budgetLimit!,
      excess: round3(c.totalSpent - c.budgetLimit!),
    }))
    .sort((a, b) => b.excess - a.excess);

  return {
    timeframe,
    periodLabel: TIMEFRAME_LABELS[timeframe],
    totalSpent,
    previousPeriodSpent,
    overallChangePercent,
    transactionCount,
    activeDaysCount,
    dailyAverage,
    averageTransaction,
    periodDays,
    topCategories,
    weekdayBreakdown,
    peakDay,
    weekendSharePercent,
    weekdaySharePercent,
    needsVsWants: {
      need: round3(typeTotals.need),
      want: round3(typeTotals.want),
      saving: round3(typeTotals.saving),
      needPercent: totalSpent > 0 ? round1((typeTotals.need / totalSpent) * 100) : 0,
      wantPercent: totalSpent > 0 ? round1((typeTotals.want / totalSpent) * 100) : 0,
      savingPercent: totalSpent > 0 ? round1((typeTotals.saving / totalSpent) * 100) : 0,
    },
    microSpending: {
      threshold: microThreshold,
      count: microCount,
      total: round3(microTotal),
      sharePercent: totalSpent > 0 ? round1((microTotal / totalSpent) * 100) : 0,
      topCategory: topMicroCategory,
    },
    repeatedItems,
    paymentMethods,
    moodPatterns,
    budgetOverruns,
  };
}

export function buildHabitsContextSummary(metrics: SpendingHabitsMetrics, currency: string): string {
  if (metrics.transactionCount === 0) {
    return `لا توجد مصاريف مسجلة في فترة "${metrics.periodLabel}" بعد.`;
  }

  const lines: string[] = [
    `ملخص عادات الإنفاق (${metrics.periodLabel}):`,
    `- الإجمالي: ${formatCurrency(metrics.totalSpent, currency)} خلال ${metrics.transactionCount} عملية (متوسط يومي: ${formatCurrency(metrics.dailyAverage, currency)}، متوسط العملية: ${formatCurrency(metrics.averageTransaction, currency)}).`,
  ];

  if (metrics.overallChangePercent !== null) {
    lines.push(
      `- المقارنة بالفترة السابقة (${formatCurrency(metrics.previousPeriodSpent, currency)}): ${metrics.overallChangePercent >= 0 ? 'ارتفاع' : 'انخفاض'} بنسبة ${Math.abs(metrics.overallChangePercent)}%.`
    );
  }

  lines.push(
    `- توزيع طبيعة الإنفاق: ضروريات ${metrics.needsVsWants.needPercent}% | كماليات ${metrics.needsVsWants.wantPercent}% | ادخار ${metrics.needsVsWants.savingPercent}%.`
  );

  lines.push('- الفئات الأكثر استهلاكاً:');
  metrics.topCategories.slice(0, 6).forEach((c, idx) => {
    const trend =
      c.changePercent !== null
        ? ` | تغير: ${c.changePercent >= 0 ? '+' : ''}${c.changePercent}%`
        : '';
    const budgetNote =
      c.budgetLimit !== undefined
        ? ` | سقف الميزانية: ${formatCurrency(c.budgetLimit, currency)} (${c.budgetUsagePercent}%)`
        : '';
    const notesStr =
      c.topNotes.length > 0
        ? ` | أبرز الملاحظات: ${c.topNotes.map((n) => `${n.note} (${n.count}x = ${formatCurrency(n.total, currency)})`).join('، ')}`
        : '';
    lines.push(
      `  ${idx + 1}. ${c.categoryName} [${c.categoryType}]: ${formatCurrency(c.totalSpent, currency)} (${c.sharePercent}%، ${c.transactionCount} عملية، متوسط ${formatCurrency(c.averageTransaction, currency)})${trend}${budgetNote}${notesStr}`
    );
  });

  if (metrics.peakDay) {
    lines.push(
      `- أكثر يوم إنفاقاً: ${metrics.peakDay.dayName} (${formatCurrency(metrics.peakDay.totalSpent, currency)} عبر ${metrics.peakDay.transactionCount} عملية). نسبة عطلة نهاية الأسبوع: ${metrics.weekendSharePercent}%.`
    );
  }

  if (metrics.microSpending.count > 0) {
    lines.push(
      `- المصاريف الصغيرة المتكررة (≤ ${formatCurrency(metrics.microSpending.threshold, currency)}): ${metrics.microSpending.count} عملية بإجمالي ${formatCurrency(metrics.microSpending.total, currency)} (${metrics.microSpending.sharePercent}%)${metrics.microSpending.topCategory ? ` — تتركز في "${metrics.microSpending.topCategory}"` : ''}.`
    );
  }

  if (metrics.repeatedItems.length > 0) {
    lines.push(
      `- بنود متكررة: ${metrics.repeatedItems.map((r) => `${r.note} في ${r.categoryName} (${r.count} مرات، ${formatCurrency(r.total, currency)})`).join(' | ')}.`
    );
  }

  if (metrics.budgetOverruns.length > 0) {
    lines.push(
      `- تجاوزات الميزانية: ${metrics.budgetOverruns.map((b) => `${b.categoryName} (+${formatCurrency(b.excess, currency)} فوق السقف ${formatCurrency(b.limit, currency)})`).join(' | ')}.`
    );
  }

  if (metrics.moodPatterns.length > 0) {
    lines.push(
      `- ارتباط الإنفاق بالحالة المزاجية: ${metrics.moodPatterns.map((m) => `${m.label}: ${formatCurrency(m.total, currency)} (${m.count} عملية)`).join(' | ')}.`
    );
  }

  return lines.join('\n');
}

export function buildDynamicQuickPrompts(
  metrics: SpendingHabitsMetrics,
  currency: string
): { label: string; prompt: string; action?: 'habits' | 'audit' }[] {
  const prompts: { label: string; prompt: string; action?: 'habits' | 'audit' }[] = [
    {
      label: 'تحليل عادات الإنفاق',
      prompt: 'حلل عادات إنفاقي الشخصية بالتفصيل واقترح نصائح مخصصة للتوفير بناءً على الفئات الأكثر استهلاكاً.',
      action: 'habits',
    },
  ];

  const top1 = metrics.topCategories[0];
  const top2 = metrics.topCategories[1];

  if (top1) {
    prompts.push({
      label: `توفير في ${top1.categoryName}`,
      prompt: `فئة "${top1.categoryName}" هي الأعلى استهلاكاً لدي (${formatCurrency(top1.totalSpent, currency)} بنسبة ${top1.sharePercent}%). حلل سبب ارتفاعها من عملياتي واقترح خطة عملية لتقليصها.`,
    });
  }

  if (metrics.budgetOverruns[0]) {
    const over = metrics.budgetOverruns[0];
    prompts.push({
      label: `تجاوز ${over.categoryName}`,
      prompt: `تجاوزت ميزانية فئة "${over.categoryName}" بمقدار ${formatCurrency(over.excess, currency)}. كيف أضبط صرفي فيها لبقية الشهر؟`,
    });
  } else if (top2) {
    prompts.push({
      label: `مراجعة ${top2.categoryName}`,
      prompt: `كيف أرشد مصاريف فئة "${top2.categoryName}" (${formatCurrency(top2.totalSpent, currency)}) دون التأثير على جودة حياتي اليومية؟`,
    });
  }

  if (metrics.microSpending.count >= 3) {
    prompts.push({
      label: `المصاريف الصغيرة (${metrics.microSpending.count})`,
      prompt: `لدي ${metrics.microSpending.count} عملية صغيرة بإجمالي ${formatCurrency(metrics.microSpending.total, currency)}. هل هناك تسرب مالي غير منتبه له وكيف أوقفه؟`,
    });
  }

  if (metrics.peakDay && metrics.transactionCount >= 3) {
    prompts.push({
      label: `ذروة يوم ${metrics.peakDay.dayName}`,
      prompt: `ألاحظ أن يوم ${metrics.peakDay.dayName} هو الأكثر إنفاقاً لدي (${formatCurrency(metrics.peakDay.totalSpent, currency)}). ما النصائح لتنظيم مصاريفي في هذا اليوم؟`,
    });
  }

  if (prompts.length < 4) {
    prompts.push(
      {
        label: 'ترشيد قفة الأسبوع',
        prompt: 'كيف يمكنني تنظيم وتقليص نفقات قفة الأسبوع والمشتريات اليومية بنسبة 15% عملياً؟',
      },
      {
        label: 'خطة ادخار 300 د.ت',
        prompt: 'أريد خطة ادخار ذكية لتوفير 300 دينار خلال 3 أشهر. من أي فئات يمكنني الاقتطاع؟',
      }
    );
  }

  prompts.push({
    label: 'فحص الصحة المالية',
    prompt: 'قم بإجراء فحص شامل وتدقيق للصحة المالية الحالية مع تحديد الدرجة وخطة العمل.',
    action: 'audit',
  });

  return prompts.slice(0, 6);
}
