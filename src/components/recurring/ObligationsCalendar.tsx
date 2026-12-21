import React, { useMemo, useState } from 'react';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  subMonths,
} from 'date-fns';
import { ar } from 'date-fns/locale';
import { motion, AnimatePresence } from 'motion/react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Receipt,
  HandCoins,
  Coins,
  Check,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { useAppContext } from '../../store/AppContext';
import { cn, formatCurrency, hapticFeedback } from '../../utils';

type CalendarEventKind = 'bill' | 'debt' | 'gamaeya_pay' | 'gamaeya_payout';

interface CalendarEvent {
  id: string;
  kind: CalendarEventKind;
  title: string;
  subtitle: string;
  amount: number;
  dateStr: string; // YYYY-MM-DD
  isDone?: boolean;
  isOverdue?: boolean;
  // Payload refs for 1-tap actions
  recurringId?: string;
  debtId?: string;
  gamaeyaId?: string;
  gamaeyaMonthIndex?: number;
}

const WEEKDAYS = ['السبت', 'الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'جمعة'];

const toDateKey = (raw?: string): string | null => {
  if (!raw) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  try {
    const parsed = parseISO(raw);
    if (!isNaN(parsed.getTime())) return format(parsed, 'yyyy-MM-dd');
  } catch {}
  return null;
};

export const ObligationsCalendar: React.FC = () => {
  const {
    recurringExpenses = [],
    debts = [],
    gamaeyaList = [],
    categories = [],
    currency,
    hideBalances,
    payRecurringExpenseNow,
    addDebtPayment,
    payGamaeyaMonth,
    receiveGamaeyaPayout,
  } = useAppContext();

  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => format(today, 'yyyy-MM-dd'), [today]);

  const [viewMonth, setViewMonth] = useState<Date>(() => startOfMonth(new Date()));
  const [selectedDayKey, setSelectedDayKey] = useState<string>(() => format(new Date(), 'yyyy-MM-dd'));

  const monthKey = useMemo(() => format(viewMonth, 'yyyy-MM'), [viewMonth]);
  const monthLabel = useMemo(() => format(viewMonth, 'MMMM yyyy', { locale: ar }), [viewMonth]);
  const fmt = (val: number) => (hideBalances ? '•••••' : formatCurrency(val, currency));

  // Collect all obligations falling in the viewed month
  const monthEvents = useMemo<CalendarEvent[]>(() => {
    const items: CalendarEvent[] = [];

    // 1. Recurring bills
    for (const rec of recurringExpenses) {
      const dk = toDateKey(rec.nextDate);
      if (!dk || !dk.startsWith(monthKey)) continue;
      const cat = categories.find((c) => c.id === rec.categoryId);
      items.push({
        id: `bill-${rec.id}`,
        kind: 'bill',
        title: rec.note || cat?.name || 'فاتورة متكررة',
        subtitle: cat?.name ? `فاتورة • ${cat.name}` : 'فاتورة متكررة',
        amount: Number(rec.amount || 0),
        dateStr: dk,
        isOverdue: dk < todayKey,
        recurringId: rec.id,
      });
    }

    // 2. Debts with due dates in viewed month
    for (const d of debts) {
      if (d.isSettled) continue;
      const dk = toDateKey(d.dueDate);
      if (!dk || !dk.startsWith(monthKey)) continue;
      const rem = Number(d.remainingAmount ?? d.totalAmount ?? 0);
      if (rem <= 0) continue;
      items.push({
        id: `debt-${d.id}`,
        kind: 'debt',
        title: d.personName,
        subtitle: d.direction === 'i_owe' ? 'دين عليك (مستحق السداد)' : 'دين لك (موعد التحصيل)',
        amount: rem,
        dateStr: dk,
        isOverdue: dk < todayKey,
        debtId: d.id,
      });
    }

    // 3. Gamaeya payments & payouts matching viewed YYYY-MM
    for (const g of gamaeyaList) {
      if (!g.startDate || !g.memberCount || !g.monthlyAmount) continue;
      const startDate = parseISO(`${g.startDate.slice(0, 7)}-01`);
      if (isNaN(startDate.getTime())) continue;
      const startDay = 1;
      for (let idx = 1; idx <= g.memberCount; idx++) {
        const payDate = addMonths(startDate, idx - 1);
        const payMonthKey = format(payDate, 'yyyy-MM');
        if (payMonthKey !== monthKey) continue;

        const dk = `${payMonthKey}-${String(startDay).padStart(2, '0')}`;
        const paymentObj = g.payments?.find((p) => p.monthIndex === idx);
        const isPaid = Boolean(paymentObj?.paid);
        const isPayoutMonth = g.payoutMonth === idx;
        const payoutReceived = Boolean(paymentObj?.payoutReceived);

        items.push({
          id: `gam-pay-${g.id}-${idx}`,
          kind: 'gamaeya_pay',
          title: g.name,
          subtitle: `قسط الجمعية (${idx} من ${g.memberCount})`,
          amount: Number(g.monthlyAmount),
          dateStr: dk,
          isDone: isPaid,
          isOverdue: !isPaid && dk < todayKey,
          gamaeyaId: g.id,
          gamaeyaMonthIndex: idx,
        });

        if (isPayoutMonth) {
          items.push({
            id: `gam-payout-${g.id}-${idx}`,
            kind: 'gamaeya_payout',
            title: `قبض ${g.name}`,
            subtitle: `موعد استلام الجمعية (شهر ${idx})`,
            amount: Number(g.monthlyAmount) * g.memberCount,
            dateStr: dk,
            isDone: payoutReceived,
            gamaeyaId: g.id,
            gamaeyaMonthIndex: idx,
          });
        }
      }
    }

    return items.sort((a, b) => a.dateStr.localeCompare(b.dateStr));
  }, [recurringExpenses, debts, gamaeyaList, categories, monthKey, todayKey]);

  const eventsByDay = useMemo(() => {
    const map: Record<string, CalendarEvent[]> = {};
    for (const ev of monthEvents) {
      if (!map[ev.dateStr]) map[ev.dateStr] = [];
      map[ev.dateStr].push(ev);
    }
    return map;
  }, [monthEvents]);

  const monthStats = useMemo(() => {
    let bills = 0;
    let debtsSum = 0;
    let gamaeyaSum = 0;
    let totalDue = 0;
    for (const ev of monthEvents) {
      if (ev.isDone) continue;
      if (ev.kind === 'bill') {
        bills += ev.amount;
        totalDue += ev.amount;
      } else if (ev.kind === 'debt') {
        debtsSum += ev.amount;
        totalDue += ev.amount;
      } else if (ev.kind === 'gamaeya_pay') {
        gamaeyaSum += ev.amount;
        totalDue += ev.amount;
      }
    }
    return { bills, debtsSum, gamaeyaSum, totalDue, count: monthEvents.filter((e) => !e.isDone).length };
  }, [monthEvents]);

  // Build calendar cells starting on Saturday (Arabic week)
  const calendarCells = useMemo(() => {
    const first = startOfMonth(viewMonth);
    const last = endOfMonth(viewMonth);
    // Saturday = 6 in JS getDay() (Sun=0..Sat=6). Map Sat->0, Sun->1, ..., Fri->6
    const offset = (first.getDay() + 1) % 7;
    const days = eachDayOfInterval({ start: first, end: last });
    const cells: (Date | null)[] = Array(offset).fill(null);
    cells.push(...days);
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [viewMonth]);

  const selectedDayEvents = useMemo(
    () => eventsByDay[selectedDayKey] || [],
    [eventsByDay, selectedDayKey]
  );

  const selectedDayLabel = useMemo(() => {
    try {
      return format(parseISO(selectedDayKey), 'EEEE d MMMM', { locale: ar });
    } catch {
      return selectedDayKey;
    }
  }, [selectedDayKey]);

  const jumpToToday = () => {
    hapticFeedback('light');
    setViewMonth(startOfMonth(today));
    setSelectedDayKey(todayKey);
  };

  return (
    <div className="space-y-4 font-tajawal" dir="rtl">
      {/* Month Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-2xl bg-slate-900 dark:bg-slate-800 text-white p-3.5 space-y-1">
          <span className="text-[10px] font-bold text-slate-300 block">إجمالي مستحق الشهر</span>
          <p className="text-sm sm:text-base font-black font-mono tabular-nums" dir="ltr">
            {fmt(monthStats.totalDue)}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-1">
          <span className="flex items-center gap-1 text-[10px] font-bold text-rose-500">
            <Receipt size={11} />
            <span>فواتير</span>
          </span>
          <p className="text-sm font-black font-mono tabular-nums text-slate-900 dark:text-white" dir="ltr">
            {fmt(monthStats.bills)}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-1">
          <span className="flex items-center gap-1 text-[10px] font-bold text-amber-500">
            <HandCoins size={11} />
            <span>ديون مستحقة</span>
          </span>
          <p className="text-sm font-black font-mono tabular-nums text-slate-900 dark:text-white" dir="ltr">
            {fmt(monthStats.debtsSum)}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-1">
          <span className="flex items-center gap-1 text-[10px] font-bold text-indigo-500">
            <Coins size={11} />
            <span>أقساط جمعيات</span>
          </span>
          <p className="text-sm font-black font-mono tabular-nums text-slate-900 dark:text-white" dir="ltr">
            {fmt(monthStats.gamaeyaSum)}
          </p>
        </div>
      </div>

      {/* Calendar Card */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-primary-50 dark:bg-primary-950/40 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0">
              <CalendarIcon size={18} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">{monthLabel}</h3>
              <p className="text-[10px] font-bold text-slate-400">
                {monthStats.count > 0 ? `${monthStats.count} التزام غير مدفوع` : 'لا توجد التزامات معلّقة هذا الشهر'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {!isSameMonth(viewMonth, today) && (
              <button
                type="button"
                onClick={jumpToToday}
                className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-black cursor-pointer"
              >
                اليوم
              </button>
            )}
            <button
              type="button"
              aria-label="الشهر السابق"
              onClick={() => {
                hapticFeedback('light');
                setViewMonth((m) => subMonths(m, 1));
              }}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
            <button
              type="button"
              aria-label="الشهر التالي"
              onClick={() => {
                hapticFeedback('light');
                setViewMonth((m) => addMonths(m, 1));
              }}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>
          </div>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS.map((day) => (
            <span key={day} className="text-[10px] font-bold text-slate-400 py-1">
              {day}
            </span>
          ))}
        </div>

        {/* Day Grid */}
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {calendarCells.map((day, idx) => {
            if (!day) {
              return <div key={`empty-${idx}`} className="aspect-square rounded-xl" />;
            }
            const dk = format(day, 'yyyy-MM-dd');
            const events = eventsByDay[dk] || [];
            const isSelected = selectedDayKey === dk;
            const isTodayCell = isSameDay(day, today);
            const hasBill = events.some((e) => e.kind === 'bill');
            const hasDebt = events.some((e) => e.kind === 'debt');
            const hasGamaeya = events.some((e) => e.kind === 'gamaeya_pay' || e.kind === 'gamaeya_payout');
            const hasOverdue = events.some((e) => e.isOverdue && !e.isDone);

            return (
              <button
                key={dk}
                type="button"
                onClick={() => {
                  hapticFeedback('light');
                  setSelectedDayKey(dk);
                }}
                className={cn(
                  'aspect-square rounded-xl sm:rounded-2xl flex flex-col items-center justify-center gap-1 border transition-all cursor-pointer relative',
                  isSelected
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                    : isTodayCell
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                    : hasOverdue
                    ? 'bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/70'
                    : events.length > 0
                    ? 'bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-white border-slate-200/80 dark:border-slate-700'
                    : 'bg-transparent text-slate-600 dark:text-slate-400 border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/40'
                )}
              >
                <span className="text-xs sm:text-sm font-black font-mono tabular-nums leading-none">
                  {format(day, 'd')}
                </span>
                {events.length > 0 && (
                  <span className="flex items-center gap-0.5">
                    {hasBill && (
                      <span
                        className={cn('w-1.5 h-1.5 rounded-full', isSelected ? 'bg-white' : 'bg-rose-500')}
                      />
                    )}
                    {hasDebt && (
                      <span
                        className={cn('w-1.5 h-1.5 rounded-full', isSelected ? 'bg-amber-200' : 'bg-amber-500')}
                      />
                    )}
                    {hasGamaeya && (
                      <span
                        className={cn('w-1.5 h-1.5 rounded-full', isSelected ? 'bg-indigo-200' : 'bg-indigo-500')}
                      />
                    )}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center justify-center gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 text-[10px] font-bold text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            فواتير متكررة
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            ديون مستحقة
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-indigo-500" />
            جمعيات
          </span>
        </div>
      </div>

      {/* Selected Day Obligations List with 1-Tap Pay */}
      <AnimatePresence mode="wait">
        <motion.div
          key={selectedDayKey}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.15 }}
          className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">{selectedDayLabel}</h4>
            <span className="text-[11px] font-bold text-slate-400">
              {selectedDayEvents.length === 0
                ? 'يوم خالٍ من الالتزامات'
                : `${selectedDayEvents.length} التزام`}
            </span>
          </div>

          {selectedDayEvents.length === 0 ? (
            <div className="py-6 text-center rounded-2xl bg-slate-50 dark:bg-slate-800/40 text-xs font-bold text-slate-400">
              لا توجد فواتير أو ديون أو أقساط جمعيات في هذا اليوم
            </div>
          ) : (
            <div className="space-y-2.5">
              {selectedDayEvents.map((ev) => {
                const isPayout = ev.kind === 'gamaeya_payout';
                return (
                  <div
                    key={ev.id}
                    className={cn(
                      'p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3',
                      ev.isDone
                        ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200/60 dark:border-emerald-800/50'
                        : ev.isOverdue
                        ? 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200/80 dark:border-rose-800/60'
                        : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200/60 dark:border-slate-700/60'
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={cn(
                          'w-9 h-9 rounded-xl flex items-center justify-center shrink-0',
                          ev.kind === 'bill'
                            ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                            : ev.kind === 'debt'
                            ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                            : isPayout
                            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                            : 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400'
                        )}
                      >
                        {ev.kind === 'bill' ? (
                          <Receipt size={16} />
                        ) : ev.kind === 'debt' ? (
                          <HandCoins size={16} />
                        ) : (
                          <Coins size={16} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-xs font-black text-slate-900 dark:text-white truncate">{ev.title}</p>
                          {ev.isOverdue && !ev.isDone && (
                            <span className="inline-flex items-center gap-0.5 text-[9px] font-black px-1.5 py-0.5 rounded-full bg-rose-500 text-white">
                              <AlertTriangle size={9} />
                              <span>متأخر</span>
                            </span>
                          )}
                          {ev.isDone && (
                            <span className="inline-flex items-center gap-0.5 text-[9px] font-black px-1.5 py-0.5 rounded-full bg-emerald-600 text-white">
                              <CheckCircle2 size={9} />
                              <span>{isPayout ? 'تم القبض' : 'مدفوع'}</span>
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                          {ev.subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                      <span
                        dir="ltr"
                        className={cn(
                          'text-xs sm:text-sm font-black font-mono tabular-nums',
                          isPayout ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-white'
                        )}
                      >
                        {isPayout ? '+' : ''}
                        {fmt(ev.amount)}
                      </span>

                      {!ev.isDone && (
                        <button
                          type="button"
                          onClick={async () => {
                            hapticFeedback('medium');
                            if (ev.kind === 'bill' && ev.recurringId) {
                              await payRecurringExpenseNow(ev.recurringId);
                            } else if (ev.kind === 'debt' && ev.debtId) {
                              await addDebtPayment(ev.debtId, ev.amount, 'سداد سريع من التقويم');
                            } else if (ev.kind === 'gamaeya_pay' && ev.gamaeyaId && ev.gamaeyaMonthIndex) {
                              await payGamaeyaMonth(ev.gamaeyaId, ev.gamaeyaMonthIndex);
                            } else if (ev.kind === 'gamaeya_payout' && ev.gamaeyaId) {
                              await receiveGamaeyaPayout(ev.gamaeyaId);
                            }
                          }}
                          className={cn(
                            'inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-black text-white transition-all cursor-pointer active:scale-95',
                            isPayout
                              ? 'bg-emerald-600 hover:bg-emerald-500'
                              : ev.kind === 'bill'
                              ? 'bg-rose-600 hover:bg-rose-500'
                              : ev.kind === 'debt'
                              ? 'bg-amber-600 hover:bg-amber-500'
                              : 'bg-indigo-600 hover:bg-indigo-500'
                          )}
                        >
                          <Check size={13} />
                          <span>{isPayout ? 'تأكيد القبض' : 'دفع الآن'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

export default ObligationsCalendar;
