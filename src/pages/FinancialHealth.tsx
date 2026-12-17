import React, { useEffect, useMemo, useState } from 'react';
import { addMonths, format, subMonths } from 'date-fns';
import { motion } from 'motion/react';
import {
  ChevronRight,
  ChevronLeft,
  Download,
  Gauge,
  Activity,
  Zap,
  SlidersHorizontal,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAppContext } from '../store/AppContext';
import { cn, getBudgetMonth, hapticFeedback } from '../utils';
import { parseMonthKey } from '../utils/monthlyAnalytics';
import {
  calculateSmartFinancialHealth,
  TipAction,
} from '../utils/smartFinancialHealth';
import PageHeader from '../components/ui/PageHeader';
import ExportReportModal from '../components/ExportReportModal';
import { HealthScoreHero } from '../components/health/HealthScoreHero';
import { HealthDimensionsGrid } from '../components/health/HealthDimensionsGrid';
import { InstantSavingsTips } from '../components/health/InstantSavingsTips';
import { SmartSavingsSimulator } from '../components/health/SmartSavingsSimulator';

const SECTION_LINKS = [
  { id: 'health-assessment', label: 'التقييم الشامل', icon: Gauge },
  { id: 'health-charts', label: 'الرسوم والاتجاه', icon: Activity },
  { id: 'health-tips', label: 'نصائح الادخار الفورية', icon: Zap },
  { id: 'health-simulator', label: 'محاكي التوفير', icon: SlidersHorizontal },
] as const;

const FinancialHealth: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    expenses,
    income,
    categories,
    accounts,
    budgets,
    goals,
    debts,
    gamaeyaList,
    recurringExpenses,
    currency,
    firstDayOfMonth,
    dailyBudget,
    setBudget,
    addGoal,
    setIsAddModalOpen,
  } = useAppContext();

  const currentMonthKey = useMemo(
    () => getBudgetMonth(new Date(), firstDayOfMonth || 1),
    [firstDayOfMonth]
  );
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey);
  const [isExportOpen, setIsExportOpen] = useState(false);

  useEffect(() => {
    const section = searchParams.get('section');
    if (section === 'simulator' || window.location.hash.endsWith('#health-simulator')) {
      const timer = window.setTimeout(() => {
        document.getElementById('health-simulator')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
      return () => window.clearTimeout(timer);
    }
  }, [searchParams]);

  const report = useMemo(
    () =>
      calculateSmartFinancialHealth({
        expenses,
        income,
        categories,
        accounts,
        budgets,
        goals,
        debts,
        gamaeyaList,
        recurringExpenses,
        selectedMonth,
        firstDayOfMonth: firstDayOfMonth || 1,
        dailyBudget: dailyBudget || 35,
        currency,
      }),
    [
      expenses,
      income,
      categories,
      accounts,
      budgets,
      goals,
      debts,
      gamaeyaList,
      recurringExpenses,
      selectedMonth,
      firstDayOfMonth,
      dailyBudget,
      currency,
    ]
  );

  const shiftMonth = (delta: number) => {
    hapticFeedback('light');
    const base = parseMonthKey(selectedMonth);
    const next = delta > 0 ? addMonths(base, delta) : subMonths(base, Math.abs(delta));
    setSelectedMonth(format(next, 'yyyy-MM'));
  };

  const scrollToSection = (id: string) => {
    hapticFeedback('light');
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const applyBudgetCaps = async (caps: Record<string, number>) => {
    const existing = budgets.find((b) => b.month === selectedMonth);
    const nextCategoryBudgets: Record<string, number> = {
      ...(existing?.categoryBudgets || {}),
      ...caps,
    };
    const sumCats = Object.values(nextCategoryBudgets).reduce(
      (s, v) => s + (Number(v) || 0),
      0
    );
    const currentTotal = existing?.totalLimit || existing?.amount || 0;
    const nextTotal = Math.max(currentTotal, Math.round(sumCats * 1000) / 1000);

    await setBudget({
      ...(existing || {}),
      month: selectedMonth,
      amount: nextTotal,
      totalLimit: nextTotal,
      categoryBudgets: nextCategoryBudgets,
    });
  };

  const handleExecuteTipAction = async (action: TipAction) => {
    if (action.type === 'navigate' && action.route) {
      navigate(action.route);
      return;
    }
    if (action.type === 'open_add_expense') {
      setIsAddModalOpen(true);
      return;
    }
    if (
      action.type === 'apply_budget_cap' &&
      action.categoryId &&
      typeof action.suggestedCap === 'number' &&
      action.suggestedCap > 0
    ) {
      await applyBudgetCaps({ [action.categoryId]: action.suggestedCap });
      return;
    }
    if (action.type === 'create_emergency_goal') {
      const deadline = new Date();
      deadline.setFullYear(deadline.getFullYear() + 1);
      await addGoal({
        name: 'صندوق الطوارئ الاحتياطي',
        targetAmount: Math.max(100, Math.round(action.goalTarget || 1000)),
        currentAmount: 0,
        deadline: deadline.toISOString(),
        monthlySavingsTarget: action.monthlyTarget
          ? Math.max(10, Math.round(action.monthlyTarget))
          : undefined,
        isEmergencyFund: true,
        goalPriority: 'essential',
        color: '#10b981',
        icon: 'ShieldCheck',
      });
    }
  };

  const handleApplySimulatedCaps = async (caps: Record<string, number>) => {
    if (Object.keys(caps).length === 0) return;
    await applyBudgetCaps(caps);
  };

  const isViewingCurrentMonth = selectedMonth === currentMonthKey;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="w-full pb-24 space-y-6 font-tajawal"
      dir="rtl"
    >
      <PageHeader
        title="مؤشر الصحة المالية الذكي"
        badge="تقييم شامل 6 محاور"
        subtitle="قياس متكامل لوضعك المالي من 100 نقطة مع نصائح ادخار فورية قابلة للتطبيق ومحاكاة تفاعلية"
        action={
          <div className="flex items-center gap-2 flex-wrap">
            {/* Month Switcher */}
            <div className="flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl px-1.5 py-1 shadow-xs">
              <button
                type="button"
                aria-label="الشهر السابق"
                onClick={() => shiftMonth(-1)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <ChevronRight size={15} />
              </button>
              <div className="relative px-2 text-center min-w-[106px]">
                <span className="text-xs font-black text-slate-900 dark:text-white whitespace-nowrap">
                  {report.monthLabel}
                </span>
                <input
                  type="month"
                  value={selectedMonth}
                  aria-label="اختر الشهر"
                  onChange={(e) => {
                    if (e.target.value) setSelectedMonth(e.target.value);
                  }}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                />
              </div>
              <button
                type="button"
                aria-label="الشهر التالي"
                onClick={() => shiftMonth(1)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <ChevronLeft size={15} />
              </button>
            </div>

            {!isViewingCurrentMonth && (
              <button
                type="button"
                onClick={() => {
                  hapticFeedback('light');
                  setSelectedMonth(currentMonthKey);
                }}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100/70 transition-colors cursor-pointer"
              >
                الحالي
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                hapticFeedback('light');
                setIsExportOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 shadow-xs transition-colors cursor-pointer"
            >
              <Download size={14} />
              <span>تصدير التقرير</span>
            </button>
          </div>
        }
      />

      {/* Quick Section Jump Bar */}
      <nav
        aria-label="أقسام مؤشر الصحة المالية"
        className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar pb-1"
      >
        <div className="flex items-center gap-2">
          {SECTION_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-emerald-400/70 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors cursor-pointer shadow-2xs'
                )}
              >
                <Icon size={14} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* 1. Hero Score Gauge + KPIs + Quick Estimator */}
      <HealthScoreHero
        report={report}
        currency={currency}
        onOpenAddExpense={() => setIsAddModalOpen(true)}
      />

      {/* 2. 6-Dimension Assessment + Radar + 6-Month Trend + Strengths/Vulnerabilities */}
      <div id="health-assessment" className="scroll-mt-20">
        <HealthDimensionsGrid report={report} currency={currency} />
      </div>

      {/* 3. Instant Personalized Savings Tips + Optional Gemini Review */}
      <InstantSavingsTips
        report={report}
        currency={currency}
        onExecuteAction={handleExecuteTipAction}
      />

      {/* 4. Interactive Smart Savings Simulator */}
      <SmartSavingsSimulator
        report={report}
        currency={currency}
        onApplySimulatedCaps={handleApplySimulatedCaps}
        onOpenAddExpense={() => setIsAddModalOpen(true)}
      />

      {/* Export Modal */}
      <ExportReportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        initialMonth={selectedMonth}
        initialPeriodType="month"
        defaultTitle="تقرير مؤشر الصحة المالية الذكي"
      />
    </motion.div>
  );
};

export default FinancialHealth;
