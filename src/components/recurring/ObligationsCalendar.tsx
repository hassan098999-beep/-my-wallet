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
  Wallet,
  X,
  ArrowDownLeft,
  CalendarClock,
  CheckCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAppContext } from '../../store/AppContext';
import { cn, formatCurrency, hapticFeedback } from '../../utils';
import {
  CalendarEvent,
  CalendarFilter,
  buildObligationsForMonth,
  eventMatchesFilter,
  isDirectlyPayable,
} from './calendarUtils';

const WEEKDAYS = ['السبت', 'الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];

export const ObligationsCalendar: React.FC = () => {
  const {
    recurringExpenses = [],
    debts = [],
    gamaeyaList = [],
    categories = [],
    accounts = [],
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
  const [filter, setFilter] = useState<CalendarFilter>('all');
  const [busyEventId, setBusyEventId] = useState<string | null>(null);
  const [isPayingAll, setIsPayingAll] = useState(false);

  // Inline quick-pay state for debts (supports full or partial + account picker)
  const [activeDebtPayId, setActiveDebtPayId] = useState<string | null>(null);
  const [debtPayAmount, setDebtPayAmount] = useState('');
  const [debtPayAccountId, setDebtPayAccountId] = useState('');

  // Optional per-bill account selection override
  const [billAccountMap, setBillAccountMap] = useState<Record<string, string>>({});

  const monthLabel = useMemo(() => format(viewMonth, 'MMMM yyyy', { locale: ar }), [viewMonth]);
  const fmt = (val: number) => (hideBalances ? '•••••' : formatCurrency(val, currency));

  const allMonthEvents = useMemo(
    () =>
      buildObligationsForMonth({
        recurringExpenses,
        debts,
        gamaeyaList,
        categories,
        viewMonth,
        todayKey,
      }),
    [recurringExpenses, debts, gamaeyaList, categories, viewMonth, todayKey]
  );

  const filteredEvents = useMemo(
    () => allMonthEvents.filter((ev) => eventMatchesFilter(ev, filter)),
    [allMonthEvents, filter]
  );

  const eventsByDay = useMemo(() => {
    const map: Record<string, CalendarEvent[]> = {};
    for (const ev of filteredEvents) {
      if (!map[ev.dateStr]) map[ev.dateStr] = [];
      map[ev.dateStr].push(ev);
    }
    return map;
  }, [filteredEvents]);

  const filterCounts = useMemo(() => {
    let bill = 0;
    let debt = 0;
    let gamaeya = 0;
    let overdue = 0;
    for (const ev of allMonthEvents) {
      if (ev.kind === 'bill') bill += 1;
      else if (ev.kind === 'debt') debt += 1;
      else gamaeya += 1;
      if (ev.isOverdue && !ev.isDone) overdue += 1;
    }
    return { all: allMonthEvents.length, bill, debt, gamaeya, overdue };
  }, [allMonthEvents]);

  const monthStats = useMemo(() => {
    let bills = 0;
    let debtsOwed = 0;
    let gamaeyaPay = 0;
    let receivables = 0;
    let pendingPayCount = 0;

    for (const ev of allMonthEvents) {
      if (ev.isDone) continue;
      if (ev.kind === 'bill') {
        bills += ev.amount;
        pendingPayCount += 1;
      } else if (ev.kind === 'debt') {
        if (ev.isReceivable) {
          receivables += ev.amount;
        } else {
          debtsOwed += ev.amount;
          pendingPayCount += 1;
        }
      } else if (ev.kind === 'gamaeya_pay') {
        gamaeyaPay += ev.amount;
        pendingPayCount += 1;
      } else if (ev.kind === 'gamaeya_payout') {
        receivables += ev.amount;
      }
    }

    return {
      bills,
      debtsOwed,
      gamaeyaPay,
      receivables,
      totalPayable: bills + debtsOwed + gamaeyaPay,
      pendingPayCount,
    };
  }, [allMonthEvents]);

  // Quick-jump chips for overdue and upcoming due days in this month
  const quickJumpDays = useMemo(() => {
    const byDate: Record<string, { dateStr: string; count: number; total: number; hasOverdue: boolean }> = {};
    for (const ev of filteredEvents) {
      if (ev.isDone || ev.isProjected) continue;
      if (!byDate[ev.dateStr]) {
        byDate[ev.dateStr] = { dateStr: ev.dateStr, count: 0, total: 0, hasOverdue: false };
      }
      byDate[ev.dateStr].count += 1;
      if (!ev.isReceivable) byDate[ev.dateStr].total += ev.amount;
      if (ev.isOverdue) byDate[ev.dateStr].hasOverdue = true;
    }
    return Object.values(byDate).sort((a, b) => a.dateStr.localeCompare(b.dateStr)).slice(0, 8);
  }, [filteredEvents]);

  // Calendar cells starting Saturday (Sat=0 .. Fri=6)
  const calendarCells = useMemo(() => {
    const first = startOfMonth(viewMonth);
    const last = endOfMonth(viewMonth);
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

  const selectedDayPayable = useMemo(
    () => selectedDayEvents.filter(isDirectlyPayable),
    [selectedDayEvents]
  );

  const selectedDayTotalDue = useMemo(
    () => selectedDayPayable.reduce((sum, ev) => sum + ev.amount, 0),
    [selectedDayPayable]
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

  const openDebtPayInline = (ev: CalendarEvent) => {
    hapticFeedback('light');
    setActiveDebtPayId(ev.id);
    setDebtPayAmount(String(ev.amount));
    setDebtPayAccountId(ev.defaultAccountId || accounts[0]?.id || '');
  };

  const executeSingleEvent = async (ev: CalendarEvent, customAmount?: number, accountId?: string) => {
    setBusyEventId(ev.id);
    try {
      hapticFeedback('medium');
      if (ev.kind === 'bill' && ev.recurringId) {
        const chosenAcc = accountId ?? billAccountMap[ev.id] ?? ev.defaultAccountId;
        await payRecurringExpenseNow(ev.recurringId, chosenAcc || undefined);
      } else if (ev.kind === 'debt' && ev.debtId) {
        const payVal = customAmount ?? ev.amount;
        if (!Number.isFinite(payVal) || payVal <= 0) {
          toast.error('أدخل مبلغ سداد صحيح');
          return;
        }
        if (payVal > ev.amount + 0.001) {
          toast.error('المبلغ أكبر من المتبقي');
          return;
        }
        const chosenAcc = accountId || ev.defaultAccountId || undefined;
        await addDebtPayment(
          ev.debtId,
          payVal,
          ev.isReceivable ? 'تحصيل من التقويم' : 'سداد من التقويم',
          chosenAcc
        );
        setActiveDebtPayId(null);
      } else if (ev.kind === 'gamaeya_pay' && ev.gamaeyaId && ev.gamaeyaMonthIndex) {
        await payGamaeyaMonth(ev.gamaeyaId, ev.gamaeyaMonthIndex);
      } else if (ev.kind === 'gamaeya_payout' && ev.gamaeyaId) {
        await receiveGamaeyaPayout(ev.gamaeyaId);
      }
    } finally {
      setBusyEventId(null);
    }
  };

  const handlePayAllSelectedDay = async () => {
    if (selectedDayPayable.length === 0 || isPayingAll) return;
    setIsPayingAll(true);
    try {
      hapticFeedback('medium');
      for (const ev of selectedDayPayable) {
        await executeSingleEvent(ev);
      }
      toast.success(`تم سداد ${selectedDayPayable.length} التزامات لهذا اليوم`);
    } finally {
      setIsPayingAll(false);
    }
  };

  const filterOptions: { id: CalendarFilter; label: string; count: number }[] = [
    { id: 'all', label: 'الكل', count: filterCounts.all },
    { id: 'bill', label: 'فواتير', count: filterCounts.bill },
    { id: 'debt', label: 'ديون', count: filterCounts.debt },
    { id: 'gamaeya', label: 'جمعيات', count: filterCounts.gamaeya },
    { id: 'overdue', label: 'متأخرة', count: filterCounts.overdue },
  ];

  return (
    <div className="space-y-4 font-tajawal" dir="rtl">
      {/* Month Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-2xl bg-slate-900 dark:bg-slate-800 text-white p-3.5 space-y-1">
          <span className="text-[10px] font-bold text-slate-300 block">إجمالي مستحق عليك</span>
          <p className="text-sm sm:text-base font-black font-mono tabular-nums" dir="ltr">
            {fmt(monthStats.totalPayable)}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-1">
          <span className="flex items-center gap-1 text-[10px] font-bold text-rose-500">
            <Receipt size={11} />
            <span>فواتير متكررة</span>
          </span>
          <p className="text-sm font-black font-mono tabular-nums text-slate-900 dark:text-white" dir="ltr">
            {fmt(monthStats.bills)}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-1">
          <span className="flex items-center gap-1 text-[10px] font-bold text-amber-500">
            <HandCoins size={11} />
            <span>ديون وجمعيات</span>
          </span>
          <p className="text-sm font-black font-mono tabular-nums text-slate-900 dark:text-white" dir="ltr">
            {fmt(monthStats.debtsOwed + monthStats.gamaeyaPay)}
          </p>
        </div>
        <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/70 dark:border-emerald-900/50 p-3.5 space-y-1">
          <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
            <ArrowDownLeft size={11} />
            <span>لك / قبض متوقّع</span>
          </span>
          <p className="text-sm font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-300" dir="ltr">
            {fmt(monthStats.receivables)}
          </p>
        </div>
      </div>

      {/* Filter Chips & Quick-Jump Due Days */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {filterOptions.map((opt) => {
            const active = filter === opt.id;
            const isOverdueChip = opt.id === 'overdue' && opt.count > 0;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  hapticFeedback('light');
                  setFilter(opt.id);
                }}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-black border whitespace-nowrap transition-colors cursor-pointer shrink-0',
                  active
                    ? opt.id === 'overdue'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                    : isOverdueChip
                    ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/60 hover:bg-rose-100'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                )}
              >
                <span>{opt.label}</span>
                <span
                  className={cn(
                    'text-[10px] font-mono tabular-nums px-1.5 py-0.2 rounded-md',
                    active
                      ? 'bg-white/20 text-inherit'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  )}
                >
                  {opt.count}
                </span>
              </button>
            );
          })}
        </div>

        {quickJumpDays.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <span className="text-[10px] font-bold text-slate-400 shrink-0 pl-1">انتقال سريع:</span>
            {quickJumpDays.map((item) => {
              const isSelected = selectedDayKey === item.dateStr;
              let shortDate = item.dateStr;
              try {
                shortDate = format(parseISO(item.dateStr), 'd MMM', { locale: ar });
              } catch {}
              return (
                <button
                  key={item.dateStr}
                  type="button"
                  onClick={() => {
                    hapticFeedback('light');
                    setSelectedDayKey(item.dateStr);
                  }}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold border whitespace-nowrap transition-colors cursor-pointer shrink-0',
                    isSelected
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : item.hasOverdue
                      ? 'bg-rose-50 dark:bg-rose-950/35 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/70'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-800'
                  )}
                >
                  {item.hasOverdue && !isSelected && <AlertTriangle size={10} />}
                  <span>{shortDate}</span>
                  {item.total > 0 && (
                    <span className="font-mono tabular-nums opacity-85" dir="ltr">
                      {fmt(item.total)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Calendar Card */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary-50 dark:bg-primary-950/40 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0">
              <CalendarIcon size={18} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">{monthLabel}</h3>
              <p className="text-[10px] font-bold text-slate-400">
                {monthStats.pendingPayCount > 0
                  ? `${monthStats.pendingPayCount} التزام مستحق للدفع هذا الشهر`
                  : 'لا توجد التزامات معلّقة للدفع هذا الشهر'}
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
            <span key={day} className="text-[10px] font-bold text-slate-400 py-1 truncate">
              {day}
            </span>
          ))}
        </div>

        {/* Day Grid */}
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {calendarCells.map((day, idx) => {
            if (!day) {
              return <div key={`empty-${idx}`} className="aspect-square sm:aspect-[1.15/1] rounded-xl" />;
            }
            const dk = format(day, 'yyyy-MM-dd');
            const events = eventsByDay[dk] || [];
            const isSelected = selectedDayKey === dk;
            const isTodayCell = isSameDay(day, today);
            const hasBill = events.some((e) => e.kind === 'bill');
            const hasDebt = events.some((e) => e.kind === 'debt');
            const hasGamaeya = events.some((e) => e.kind === 'gamaeya_pay' || e.kind === 'gamaeya_payout');
            const hasOverdue = events.some((e) => e.isOverdue && !e.isDone);
            const allDone = events.length > 0 && events.every((e) => e.isDone);
            const pendingSum = events
              .filter((e) => !e.isDone && !e.isReceivable)
              .reduce((s, e) => s + e.amount, 0);

            return (
              <button
                key={dk}
                type="button"
                onClick={() => {
                  hapticFeedback('light');
                  setSelectedDayKey(dk);
                  setActiveDebtPayId(null);
                }}
                className={cn(
                  'aspect-square sm:aspect-[1.15/1] rounded-xl sm:rounded-2xl flex flex-col items-center justify-center gap-0.5 sm:gap-1 border transition-colors cursor-pointer relative p-1',
                  isSelected
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                    : isTodayCell
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                    : hasOverdue
                    ? 'bg-rose-50/75 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/70'
                    : allDone
                    ? 'bg-emerald-50/45 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 border-emerald-200/60 dark:border-emerald-900/50'
                    : events.length > 0
                    ? 'bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-white border-slate-200/80 dark:border-slate-700'
                    : 'bg-transparent text-slate-600 dark:text-slate-400 border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/40'
                )}
              >
                <span className="text-xs sm:text-sm font-black font-mono tabular-nums leading-none">
                  {format(day, 'd')}
                </span>

                {events.length > 0 && (
                  <>
                    <span className="flex items-center gap-0.5">
                      {allDone ? (
                        <CheckCircle2 size={10} className={isSelected ? 'text-white' : 'text-emerald-500'} />
                      ) : (
                        <>
                          {hasBill && (
                            <span className={cn('w-1.5 h-1.5 rounded-full', isSelected ? 'bg-white' : 'bg-rose-500')} />
                          )}
                          {hasDebt && (
                            <span className={cn('w-1.5 h-1.5 rounded-full', isSelected ? 'bg-amber-200' : 'bg-amber-500')} />
                          )}
                          {hasGamaeya && (
                            <span className={cn('w-1.5 h-1.5 rounded-full', isSelected ? 'bg-indigo-200' : 'bg-indigo-500')} />
                          )}
                        </>
                      )}
                    </span>

                    {pendingSum > 0 && !hideBalances && (
                      <span
                        dir="ltr"
                        className={cn(
                          'hidden sm:block text-[9px] font-black font-mono tabular-nums leading-none truncate max-w-full',
                          isSelected ? 'text-white/90' : hasOverdue ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500 dark:text-slate-400'
                        )}
                      >
                        {Math.round(pendingSum)}
                      </span>
                    )}
                  </>
                )}
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-[10px] font-bold text-slate-500 dark:text-slate-400">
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
          <span className="flex items-center gap-1.5">
            <CheckCircle2 size={11} className="text-emerald-500" />
            مكتمل السداد
          </span>
        </div>
      </div>

      {/* Selected Day Obligations List with Direct Payment */}
      <div
        key={selectedDayKey}
        className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-3 animate-page-enter"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-black text-slate-900 dark:text-white">{selectedDayLabel}</h4>
            <p className="text-[11px] font-bold text-slate-400">
              {selectedDayEvents.length === 0
                ? 'يوم خالٍ من الالتزامات المطابقة'
                : `${selectedDayEvents.length} التزام${selectedDayTotalDue > 0 ? ` • مستحق عليك: ${fmt(selectedDayTotalDue)}` : ''}`}
            </p>
          </div>

          {selectedDayPayable.length >= 2 && (
            <button
              type="button"
              disabled={isPayingAll}
              onClick={handlePayAllSelectedDay}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-[11px] font-black transition-colors cursor-pointer"
            >
              <CheckCheck size={14} />
              <span>{isPayingAll ? 'جارٍ السداد...' : `سداد الكل (${selectedDayPayable.length})`}</span>
            </button>
          )}
        </div>

        {selectedDayEvents.length === 0 ? (
          <div className="py-6 text-center rounded-2xl bg-slate-50 dark:bg-slate-800/40 text-xs font-bold text-slate-400">
            لا توجد فواتير أو ديون أو أقساط جمعيات في هذا اليوم
          </div>
        ) : (
          <div className="space-y-2.5">
            {selectedDayEvents.map((ev) => {
              const isPayout = ev.kind === 'gamaeya_payout';
              const isDebtInlineOpen = activeDebtPayId === ev.id;
              const isBusy = busyEventId === ev.id || isPayingAll;

              return (
                <div
                  key={ev.id}
                  className={cn(
                    'p-3.5 rounded-2xl border space-y-3',
                    ev.isDone
                      ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200/60 dark:border-emerald-800/50'
                      : ev.isProjected
                      ? 'bg-slate-50/70 dark:bg-slate-800/30 border-dashed border-slate-300 dark:border-slate-700'
                      : ev.isOverdue
                      ? 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200/80 dark:border-rose-800/60'
                      : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200/60 dark:border-slate-700/60'
                  )}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={cn(
                          'w-9 h-9 rounded-xl flex items-center justify-center shrink-0',
                          ev.kind === 'bill'
                            ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                            : ev.kind === 'debt'
                            ? ev.isReceivable
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                              : 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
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
                          {ev.isProjected && (
                            <span className="inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                              <CalendarClock size={9} />
                              <span>مجدول</span>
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

                    <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0">
                      <span
                        dir="ltr"
                        className={cn(
                          'text-xs sm:text-sm font-black font-mono tabular-nums',
                          ev.isReceivable ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-white'
                        )}
                      >
                        {ev.isReceivable ? '+' : ''}
                        {fmt(ev.amount)}
                      </span>

                      {!ev.isDone && !ev.isProjected && ev.kind === 'bill' && accounts.length > 1 && (
                        <select
                          aria-label="اختيار الحساب للدفع"
                          value={billAccountMap[ev.id] ?? ev.defaultAccountId ?? accounts[0]?.id ?? ''}
                          onChange={(e) =>
                            setBillAccountMap((prev) => ({ ...prev, [ev.id]: e.target.value }))
                          }
                          className="h-8 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer max-w-[100px]"
                        >
                          {accounts.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name}
                            </option>
                          ))}
                        </select>
                      )}

                      {!ev.isDone && !ev.isProjected && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            if (ev.kind === 'debt') {
                              if (isDebtInlineOpen) setActiveDebtPayId(null);
                              else openDebtPayInline(ev);
                            } else {
                              executeSingleEvent(ev);
                            }
                          }}
                          className={cn(
                            'inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-black text-white transition-colors cursor-pointer disabled:opacity-50',
                            ev.isReceivable
                              ? 'bg-emerald-600 hover:bg-emerald-500'
                              : ev.kind === 'bill'
                              ? 'bg-rose-600 hover:bg-rose-500'
                              : ev.kind === 'debt'
                              ? 'bg-amber-600 hover:bg-amber-500'
                              : 'bg-indigo-600 hover:bg-indigo-500'
                          )}
                        >
                          {ev.kind === 'debt' && isDebtInlineOpen ? <X size={13} /> : <Check size={13} />}
                          <span>
                            {ev.kind === 'debt' && isDebtInlineOpen
                              ? 'إغلاق'
                              : isPayout
                              ? 'تأكيد القبض'
                              : ev.isReceivable
                              ? 'تحصيل'
                              : 'دفع الآن'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Inline Quick-Pay Drawer for Debts (Partial / Full + Account) */}
                  {ev.kind === 'debt' && isDebtInlineOpen && !ev.isDone && (
                    <div className="pt-3 border-t border-slate-200/70 dark:border-slate-700/70 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative flex-1 min-w-[140px]">
                          <input
                            type="number"
                            step="any"
                            min="0"
                            max={ev.amount}
                            dir="ltr"
                            value={debtPayAmount}
                            onChange={(e) => setDebtPayAmount(e.target.value)}
                            aria-label="مبلغ السداد"
                            placeholder="المبلغ"
                            className="w-full h-9 px-3 pl-11 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-black font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                          />
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">
                            {currency}
                          </span>
                        </div>

                        {accounts.length > 0 && (
                          <div className="flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-2 h-9">
                            <Wallet size={12} className="text-slate-400 shrink-0" />
                            <select
                              aria-label="الحساب المستخدم للسداد"
                              value={debtPayAccountId}
                              onChange={(e) => setDebtPayAccountId(e.target.value)}
                              className="bg-transparent text-[11px] font-bold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
                            >
                              {accounts.map((a) => (
                                <option key={a.id} value={a.id}>
                                  {a.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDebtPayAmount(String(Number((ev.amount * 0.5).toFixed(3))))}
                            className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-bold text-slate-600 dark:text-slate-300 cursor-pointer hover:bg-slate-100"
                          >
                            50%
                          </button>
                          <button
                            type="button"
                            onClick={() => setDebtPayAmount(String(ev.amount))}
                            className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer hover:bg-emerald-50"
                          >
                            المبلغ كامل ({fmt(ev.amount)})
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            executeSingleEvent(ev, parseFloat(debtPayAmount), debtPayAccountId || undefined)
                          }
                          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-[11px] font-black cursor-pointer"
                        >
                          <Check size={13} />
                          <span>{ev.isReceivable ? 'تأكيد التحصيل' : 'تأكيد السداد'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default ObligationsCalendar;
