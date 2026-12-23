import React, { useState, useMemo, useEffect } from 'react';
import toast from 'react-hot-toast';
import {
  Bell,
  BellOff,
  Clock,
  Sliders,
  Zap,
  ShieldCheck,
  AlertTriangle,
  CalendarClock,
  HandCoins,
} from 'lucide-react';
import { differenceInDays, startOfDay } from 'date-fns';
import { useAppContext } from '../../store/AppContext';
import { cn, formatCurrency, hapticFeedback, safeParseISO, safeStorage } from '../../utils';
import {
  BUDGET_ALERT_THRESHOLD_OPTIONS,
  CategoryBudgetAlertSettings,
  getBrowserNotificationPermission,
  getCategoryBudgetAlertSettings,
  requestBrowserNotificationPermission,
  saveCategoryBudgetAlertSettings,
} from '../../utils/budgetAlerts';

const LEAD_DAYS_OPTIONS = [
  { days: 0, label: 'نفس اليوم' },
  { days: 1, label: 'قبل يوم' },
  { days: 2, label: 'قبل يومين' },
  { days: 3, label: 'قبل 3 أيام' },
  { days: 5, label: 'قبل 5 أيام' },
  { days: 7, label: 'قبل أسبوع' },
] as const;

const emitRecurringSettingsChanged = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('masarifi:recurringSettingsChanged'));
  }
};

const AlertsManager: React.FC = () => {
  const { recurringExpenses = [], debts = [], currency } = useAppContext();

  const [budgetSettings, setBudgetSettings] = useState<CategoryBudgetAlertSettings>(() =>
    getCategoryBudgetAlertSettings()
  );
  const [recurringEnabled, setRecurringEnabled] = useState<boolean>(
    () => safeStorage.getItem('masarifi_recurring_notifications_enabled') !== 'false'
  );
  const [paceEnabled, setPaceEnabled] = useState<boolean>(
    () => safeStorage.getItem('masarifi_pace_alerts_enabled') !== 'false'
  );
  const [noticeDays, setNoticeDays] = useState<number>(() => {
    const raw = safeStorage.getItem('masarifi_recurring_notice_days');
    const parsed = raw !== null ? parseInt(raw, 10) : 3;
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 3;
  });
  const [permission, setPermission] = useState(() => getBrowserNotificationPermission());

  useEffect(() => {
    setPermission(getBrowserNotificationPermission());
  }, []);

  const updateBudgetSettings = (updates: Partial<CategoryBudgetAlertSettings>, message?: string) => {
    hapticFeedback('light');
    const next = saveCategoryBudgetAlertSettings(updates);
    setBudgetSettings(next);
    if (message) toast.success(message);
  };

  const handleNoticeDaysChange = (days: number) => {
    hapticFeedback('light');
    setNoticeDays(days);
    safeStorage.setItem('masarifi_recurring_notice_days', String(days));
    emitRecurringSettingsChanged();
    const label = LEAD_DAYS_OPTIONS.find((o) => o.days === days)?.label || `قبل ${days} أيام`;
    toast.success(`سيتم التذكير بالاستحقاقات: ${label}`);
  };

  const handleToggleRecurring = (enabled: boolean) => {
    hapticFeedback('light');
    setRecurringEnabled(enabled);
    safeStorage.setItem('masarifi_recurring_notifications_enabled', enabled ? 'true' : 'false');
    emitRecurringSettingsChanged();
    toast.success(enabled ? 'تم تفعيل تذكيرات الفواتير والديون' : 'تم إيقاف تذكيرات الفواتير والديون');
  };

  const handleTogglePace = (enabled: boolean) => {
    hapticFeedback('light');
    setPaceEnabled(enabled);
    safeStorage.setItem('masarifi_pace_alerts_enabled', enabled ? 'true' : 'false');
    emitRecurringSettingsChanged();
    toast.success(enabled ? 'تم تفعيل تنبيهات وتيرة الإنفاق اليومي' : 'تم إيقاف تنبيهات وتيرة الإنفاق');
  };

  const handleRequestPermission = async () => {
    hapticFeedback('medium');
    const res = await requestBrowserNotificationPermission();
    setPermission(res);
    if (res === 'granted') {
      updateBudgetSettings({ browserNotifications: true }, 'تم تفعيل إشعارات المتصفح بنجاح');
    } else if (res === 'denied') {
      toast.error('تم رفض إذن الإشعارات، يمكنك السماح به من إعدادات المتصفح');
    } else {
      toast.error('متصفحك لا يدعم إشعارات المتصفح');
    }
  };

  const upcomingSummary = useMemo(() => {
    const today = startOfDay(new Date());
    const bills = recurringExpenses.filter((re) => {
      if (!re.nextDate) return false;
      const diff = differenceInDays(startOfDay(safeParseISO(re.nextDate)), today);
      return diff >= 0 && diff <= noticeDays;
    });
    const dueDebts = debts.filter((d) => {
      if (d.isSettled || !d.dueDate) return false;
      const diff = differenceInDays(startOfDay(safeParseISO(d.dueDate)), today);
      return diff >= 0 && diff <= noticeDays;
    });
    const totalBills = bills.reduce((s, b) => s + (Number(b.amount) || 0), 0);
    const totalDebts = dueDebts.reduce((s, d) => {
      return s + Math.max(0, Number(d.remainingAmount) || 0);
    }, 0);
    return { billsCount: bills.length, debtsCount: dueDebts.length, totalBills, totalDebts };
  }, [recurringExpenses, debts, noticeDays]);

  return (
    <div className="space-y-5 text-right" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Bell size={20} />
          </div>
          <div>
            <h2 className="text-base font-black text-slate-900 dark:text-white">التنبيهات والتذكير الذكي</h2>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              تحكم بدقة في نسب تنبيه الميزانية وعدد أيام التذكير قبل مواعيد الفواتير والديون.
            </p>
          </div>
        </div>
        {permission !== 'granted' && permission !== 'unsupported' && (
          <button
            type="button"
            onClick={handleRequestPermission}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/20 text-xs font-black cursor-pointer shrink-0"
          >
            <AlertTriangle size={14} />
            <span>السماح بإشعارات المتصفح</span>
          </button>
        )}
      </div>

      {/* Section 1: Budget Alert Thresholds */}
      <section className="p-4 sm:p-5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/70 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Sliders size={18} />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">نسبة تنبيه الميزانية</h3>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                ينبّهك التطبيق فور وصول مصاريف أي فئة إلى هذه النسبة من سقفها المحدد
              </p>
            </div>
          </div>

          <label className="relative inline-flex items-center cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={budgetSettings.enabled}
              onChange={(e) =>
                updateBudgetSettings(
                  { enabled: e.target.checked },
                  e.target.checked ? 'تم تفعيل تنبيهات الميزانية' : 'تم إيقاف تنبيهات الميزانية'
                )
              }
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-300 dark:bg-slate-700 rounded-full peer peer-checked:after:-translate-x-full after:content-[''] after:absolute after:top-[2px] after:end-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500" />
          </label>
        </div>

        <div className={cn('space-y-3 transition-opacity', !budgetSettings.enabled && 'opacity-50 pointer-events-none')}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">النسبة المفعّلة حالياً</span>
            <span
              dir="ltr"
              className="text-sm font-black font-mono tabular-nums px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
            >
              {budgetSettings.thresholdPercent}%
            </span>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
            {BUDGET_ALERT_THRESHOLD_OPTIONS.map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => updateBudgetSettings({ thresholdPercent: pct }, `تم ضبط التنبيه عند ${pct}%`)}
                className={cn(
                  'py-2 rounded-xl text-xs font-black border transition-all cursor-pointer font-mono tabular-nums',
                  budgetSettings.thresholdPercent === pct
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                )}
              >
                <span dir="ltr">{pct}%</span>
              </button>
            ))}
          </div>

          <div className="pt-1 space-y-1">
            <input
              type="range"
              min={50}
              max={95}
              step={1}
              value={budgetSettings.thresholdPercent}
              onChange={(e) => updateBudgetSettings({ thresholdPercent: Number(e.target.value) })}
              className="w-full accent-emerald-600 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] font-bold text-slate-400 font-mono" dir="ltr">
              <span>50%</span>
              <span>75%</span>
              <span>95%</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
            <label className="flex items-center justify-between gap-2 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700 cursor-pointer">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">إشعار فوري داخل التطبيق</span>
              <input
                type="checkbox"
                checked={budgetSettings.toastAlerts}
                onChange={(e) => updateBudgetSettings({ toastAlerts: e.target.checked })}
                className="size-4 accent-emerald-600 rounded cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between gap-2 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700 cursor-pointer">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">إشعارات المتصفح الخارجية</span>
              <input
                type="checkbox"
                checked={budgetSettings.browserNotifications}
                onChange={(e) => updateBudgetSettings({ browserNotifications: e.target.checked })}
                className="size-4 accent-emerald-600 rounded cursor-pointer"
              />
            </label>
          </div>
        </div>
      </section>

      {/* Section 2: Upcoming Bills & Debts Lead Days */}
      <section className="p-4 sm:p-5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/70 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Clock size={18} />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">التذكير قبل موعد الاستحقاق</h3>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                اختر عدد الأيام قبل موعد الفواتير المتكررة والديون لتصلك إشعارات الجرس والتذكير
              </p>
            </div>
          </div>

          <label className="relative inline-flex items-center cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={recurringEnabled}
              onChange={(e) => handleToggleRecurring(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-300 dark:bg-slate-700 rounded-full peer peer-checked:after:-translate-x-full after:content-[''] after:absolute after:top-[2px] after:end-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-500" />
          </label>
        </div>

        <div className={cn('space-y-3 transition-opacity', !recurringEnabled && 'opacity-50 pointer-events-none')}>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {LEAD_DAYS_OPTIONS.map((opt) => (
              <button
                key={opt.days}
                type="button"
                onClick={() => handleNoticeDaysChange(opt.days)}
                className={cn(
                  'py-2.5 px-3 rounded-xl text-xs font-black border transition-all cursor-pointer',
                  noticeDays === opt.days
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Preview of items matching selected window */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                <CalendarClock size={16} className="text-blue-500 shrink-0" />
                <span>فواتير ضمن هذه المدة</span>
              </div>
              <div className="text-left">
                <span dir="ltr" className="text-xs font-black font-mono tabular-nums text-slate-900 dark:text-white">
                  {upcomingSummary.billsCount}
                </span>
                {upcomingSummary.totalBills > 0 && (
                  <p dir="ltr" className="text-[10px] font-mono tabular-nums text-slate-500">
                    {formatCurrency(upcomingSummary.totalBills, currency)}
                  </p>
                )}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                <HandCoins size={16} className="text-orange-500 shrink-0" />
                <span>ديون مستحقة ضمن المدة</span>
              </div>
              <div className="text-left">
                <span dir="ltr" className="text-xs font-black font-mono tabular-nums text-slate-900 dark:text-white">
                  {upcomingSummary.debtsCount}
                </span>
                {upcomingSummary.totalDebts > 0 && (
                  <p dir="ltr" className="text-[10px] font-mono tabular-nums text-slate-500">
                    {formatCurrency(upcomingSummary.totalDebts, currency)}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Daily Spending Pace Alert Toggle */}
      <section className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            {paceEnabled ? <Zap size={18} /> : <BellOff size={18} />}
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white">تنبيهات وتيرة الإنفاق اليومي</h3>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              ينبّهك عند تسارع صرفك اليومي بمعدل قد يستهلك ميزانيتك قبل نهاية الشهر
            </p>
          </div>
        </div>

        <label className="relative inline-flex items-center cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={paceEnabled}
            onChange={(e) => handleTogglePace(e.target.checked)}
            className="sr-only peer"
          />
          <div className="w-11 h-6 bg-slate-300 dark:bg-slate-700 rounded-full peer peer-checked:after:-translate-x-full after:content-[''] after:absolute after:top-[2px] after:end-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500" />
        </label>
      </section>

      {/* Browser Permission Status */}
      <div className="px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 flex items-center justify-between text-xs font-bold">
        <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
          <ShieldCheck size={15} className="text-emerald-500" />
          حالة إذن إشعارات المتصفح
        </span>
        <span
          className={cn(
            permission === 'granted'
              ? 'text-emerald-600 dark:text-emerald-400'
              : permission === 'denied'
              ? 'text-rose-600 dark:text-rose-400'
              : 'text-amber-600 dark:text-amber-400'
          )}
        >
          {permission === 'granted'
            ? 'مفعّل'
            : permission === 'denied'
            ? 'مرفوض من المتصفح'
            : permission === 'unsupported'
            ? 'غير مدعوم'
            : 'غير محدد'}
        </span>
      </div>
    </div>
  );
};

export default AlertsManager;
