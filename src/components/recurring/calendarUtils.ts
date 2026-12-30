import {
  addDays,
  addMonths,
  endOfMonth,
  format,
  parseISO,
  startOfMonth,
} from 'date-fns';
import { Category, Debt, Gamaeya, RecurringExpense } from '../../types';

export type CalendarEventKind = 'bill' | 'debt' | 'gamaeya_pay' | 'gamaeya_payout';
export type CalendarFilter = 'all' | 'bill' | 'debt' | 'gamaeya' | 'overdue';

export interface CalendarEvent {
  id: string;
  kind: CalendarEventKind;
  title: string;
  subtitle: string;
  amount: number;
  dateStr: string; // YYYY-MM-DD
  isDone?: boolean;
  isOverdue?: boolean;
  isProjected?: boolean;
  isReceivable?: boolean; // debt owed_to_me or gamaeya payout
  defaultAccountId?: string;
  recurringId?: string;
  debtId?: string;
  gamaeyaId?: string;
  gamaeyaMonthIndex?: number;
}

export const toDateKey = (raw?: string): string | null => {
  if (!raw) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  try {
    const parsed = parseISO(raw);
    if (!isNaN(parsed.getTime())) return format(parsed, 'yyyy-MM-dd');
  } catch {}
  return null;
};

function clampDay(year: number, monthIndex0: number, desiredDay: number): string {
  const maxDay = new Date(year, monthIndex0 + 1, 0).getDate();
  const safeDay = Math.min(Math.max(1, desiredDay), maxDay);
  const mm = String(monthIndex0 + 1).padStart(2, '0');
  const dd = String(safeDay).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function getRecurringOccurrencesInMonth(
  rec: RecurringExpense,
  viewMonth: Date
): { dateStr: string; isProjected: boolean }[] {
  const nextKey = toDateKey(rec.nextDate);
  if (!nextKey) return [];

  const monthKey = format(viewMonth, 'yyyy-MM');
  const monthStart = startOfMonth(viewMonth);
  const monthEnd = endOfMonth(viewMonth);
  const year = viewMonth.getFullYear();
  const monthIndex0 = viewMonth.getMonth();

  const nextDate = parseISO(nextKey);
  if (isNaN(nextDate.getTime())) return [];

  const results: { dateStr: string; isProjected: boolean }[] = [];

  if (rec.interval === 'daily') {
    if (nextKey.startsWith(monthKey)) {
      results.push({ dateStr: nextKey, isProjected: false });
    }
    return results;
  }

  if (rec.interval === 'weekly') {
    if (nextDate > monthEnd) return results;
    let cursor = new Date(nextDate);
    if (cursor < monthStart) {
      const diffDays = Math.ceil((monthStart.getTime() - cursor.getTime()) / (24 * 60 * 60 * 1000));
      const weeksToSkip = Math.floor(diffDays / 7);
      cursor = addDays(cursor, weeksToSkip * 7);
      let skipGuard = 0;
      while (cursor < monthStart && skipGuard < 10) {
        cursor = addDays(cursor, 7);
        skipGuard += 1;
      }
    }
    let guard = 0;
    while (cursor <= monthEnd && guard < 6) {
      const key = format(cursor, 'yyyy-MM-dd');
      results.push({ dateStr: key, isProjected: key !== nextKey });
      cursor = addDays(cursor, 7);
      guard += 1;
    }
    return results;
  }

  if (rec.interval === 'monthly') {
    const targetMonthKey = format(viewMonth, 'yyyy-MM');
    const nextMonthKey = nextKey.slice(0, 7);
    if (targetMonthKey < nextMonthKey) return results;

    if (targetMonthKey === nextMonthKey) {
      results.push({ dateStr: nextKey, isProjected: false });
    } else {
      const anchorKey = toDateKey(rec.startDate) || nextKey;
      const desiredDay = Number(anchorKey.slice(8, 10)) || nextDate.getDate();
      results.push({ dateStr: clampDay(year, monthIndex0, desiredDay), isProjected: true });
    }
    return results;
  }

  if (rec.interval === 'yearly') {
    const nextYear = nextDate.getFullYear();
    if (year < nextYear) return results;
    if (monthIndex0 !== nextDate.getMonth()) return results;
    const key = clampDay(year, monthIndex0, nextDate.getDate());
    results.push({ dateStr: key, isProjected: year !== nextYear });
    return results;
  }

  if (nextKey.startsWith(monthKey)) {
    results.push({ dateStr: nextKey, isProjected: false });
  }
  return results;
}

export function buildObligationsForMonth({
  recurringExpenses,
  debts,
  gamaeyaList,
  categories,
  viewMonth,
  todayKey,
}: {
  recurringExpenses: RecurringExpense[];
  debts: Debt[];
  gamaeyaList: Gamaeya[];
  categories: Category[];
  viewMonth: Date;
  todayKey: string;
}): CalendarEvent[] {
  const monthKey = format(viewMonth, 'yyyy-MM');
  const items: CalendarEvent[] = [];
  const catMap = new Map(categories.map((c) => [c.id, c]));

  // 1. Recurring bills (actual nextDate + future occurrences in month)
  for (const rec of recurringExpenses) {
    const occurrences = getRecurringOccurrencesInMonth(rec, viewMonth);
    const cat = catMap.get(rec.categoryId);
    for (const occ of occurrences) {
      items.push({
        id: `bill-${rec.id}-${occ.dateStr}`,
        kind: 'bill',
        title: rec.note || cat?.name || 'فاتورة متكررة',
        subtitle: occ.isProjected
          ? `موعد مجدول قادم${cat?.name ? ` • ${cat.name}` : ''}`
          : cat?.name
          ? `فاتورة • ${cat.name}`
          : 'فاتورة متكررة',
        amount: Number(rec.amount || 0),
        dateStr: occ.dateStr,
        isProjected: occ.isProjected,
        isOverdue: !occ.isProjected && occ.dateStr < todayKey,
        defaultAccountId: rec.accountId,
        recurringId: rec.id,
      });
    }
  }

  // 2. Active debts with due dates in viewed month
  for (const d of debts) {
    if (d.isSettled) continue;
    const dk = toDateKey(d.dueDate);
    if (!dk || !dk.startsWith(monthKey)) continue;
    const rem = Number(d.remainingAmount ?? d.totalAmount ?? 0);
    if (rem <= 0) continue;
    const isReceivable = d.direction === 'owed_to_me';
    items.push({
      id: `debt-${d.id}`,
      kind: 'debt',
      title: d.personName,
      subtitle: isReceivable ? 'دين لك (موعد التحصيل)' : 'دين عليك (مستحق السداد)',
      amount: rem,
      dateStr: dk,
      isReceivable,
      isOverdue: dk < todayKey,
      defaultAccountId: d.accountId,
      debtId: d.id,
    });
  }

  // 3. Gamaeya installments & payouts matching viewed YYYY-MM
  for (const g of gamaeyaList) {
    const monthly = Number(g.monthlyAmount ?? g.monthlyContribution ?? 0);
    const memberCount = Number(g.memberCount ?? g.monthsCount ?? 0);
    if (!g.startDate || memberCount <= 0 || monthly <= 0) continue;

    const startDate = parseISO(`${g.startDate.slice(0, 7)}-01`);
    if (isNaN(startDate.getTime())) continue;
    const dayRaw = g.startDate.length >= 10 ? Number(g.startDate.slice(8, 10)) : 1;
    const dueDay = Number.isFinite(dayRaw) && dayRaw >= 1 && dayRaw <= 31 ? dayRaw : 1;

    for (let idx = 1; idx <= memberCount; idx++) {
      const payDate = addMonths(startDate, idx - 1);
      const payMonthKey = format(payDate, 'yyyy-MM');
      if (payMonthKey !== monthKey) continue;

      const dk = clampDay(payDate.getFullYear(), payDate.getMonth(), dueDay);
      const paymentObj = g.payments?.find((p) => p.monthIndex === idx);
      const isPaid = Boolean(paymentObj?.paid || g.paidMonths?.includes(idx));
      const isPayoutMonth = g.payoutMonth === idx;
      const payoutReceived = Boolean(paymentObj?.payoutReceived);

      items.push({
        id: `gam-pay-${g.id}-${idx}`,
        kind: 'gamaeya_pay',
        title: g.name,
        subtitle: `قسط الجمعية (${idx} من ${memberCount})`,
        amount: monthly,
        dateStr: dk,
        isDone: isPaid,
        isOverdue: !isPaid && dk < todayKey,
        defaultAccountId: g.accountId,
        gamaeyaId: g.id,
        gamaeyaMonthIndex: idx,
      });

      if (isPayoutMonth) {
        items.push({
          id: `gam-payout-${g.id}-${idx}`,
          kind: 'gamaeya_payout',
          title: `قبض ${g.name}`,
          subtitle: `موعد استلام الجمعية (شهر ${idx})`,
          amount: monthly * memberCount,
          dateStr: dk,
          isDone: payoutReceived,
          isReceivable: true,
          defaultAccountId: g.accountId,
          gamaeyaId: g.id,
          gamaeyaMonthIndex: idx,
        });
      }
    }
  }

  return items.sort((a, b) => a.dateStr.localeCompare(b.dateStr));
}

export function isDirectlyPayable(ev: CalendarEvent): boolean {
  if (ev.isDone || ev.isProjected || ev.isReceivable) return false;
  return ev.kind === 'bill' || ev.kind === 'debt' || ev.kind === 'gamaeya_pay';
}

export function eventMatchesFilter(ev: CalendarEvent, filter: CalendarFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'bill') return ev.kind === 'bill';
  if (filter === 'debt') return ev.kind === 'debt';
  if (filter === 'gamaeya') return ev.kind === 'gamaeya_pay' || ev.kind === 'gamaeya_payout';
  if (filter === 'overdue') return Boolean(ev.isOverdue && !ev.isDone);
  return true;
}
