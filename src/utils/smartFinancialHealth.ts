import { differenceInDays, format, isValid, subMonths } from 'date-fns';
import { ar } from 'date-fns/locale';
import {
  Account,
  Budget,
  Category,
  Debt,
  Expense,
  Gamaeya,
  Goal,
  Income,
  RecurringExpense,
} from '../types';
import { formatCurrency, getBudgetRange, safeParseISO } from './index';
import {
  buildCategoryBreakdown,
  getExpenseDate,
  getIncomeDate,
  isSavingExpense,
  parseMonthKey,
} from './monthlyAnalytics';
import { getMicroSpendThreshold } from './spendingHabits';
import { evaluateCategoryBudgetAlerts } from './budgetAlerts';

export type HealthGrade = 'ممتاز' | 'جيد جداً' | 'متوسط' | 'يحتاج تحسين' | 'حرج';
export type DimensionStatus = 'excellent' | 'good' | 'fair' | 'warning' | 'critical' | 'no_data';
export type TipDifficulty = 'فوري' | 'سهل' | 'متوسط';
export type TipPriority = 'high' | 'medium' | 'low';

export interface GradeMeta {
  grade: HealthGrade;
  label: string;
  headline: string;
  strokeStart: string;
  strokeEnd: string;
  accentHex: string;
  badgeClass: string;
  textClass: string;
  ringClass: string;
  softBgClass: string;
}

export interface SmartHealthDimension {
  id:
    | 'savings_rate'
    | 'budget_discipline'
    | 'emergency_fund'
    | 'needs_wants'
    | 'debt_burden'
    | 'goals_progress';
  title: string;
  shortTitle: string;
  score: number;
  maxScore: number;
  percent: number;
  status: DimensionStatus;
  statusLabel: string;
  currentValue: string;
  targetValue: string;
  summary: string;
  detail: string;
  hasData: boolean;
  icon: string;
}

export interface TipAction {
  type: 'apply_budget_cap' | 'create_emergency_goal' | 'open_add_expense' | 'navigate';
  label: string;
  route?: string;
  categoryId?: string;
  categoryName?: string;
  suggestedCap?: number;
  goalTarget?: number;
  monthlyTarget?: number;
}

export interface InstantSavingsTip {
  id: string;
  title: string;
  description: string;
  tag: string;
  difficulty: TipDifficulty;
  priority: TipPriority;
  estimatedMonthlySaving: number;
  estimatedAnnualSaving: number;
  scoreBoostEstimate: number;
  categoryId?: string;
  categoryName?: string;
  categoryIcon?: string;
  categoryColor?: string;
  steps: string[];
  action: TipAction;
  isOnboardingStep?: boolean;
}

export interface SimulatorCategoryTarget {
  categoryId: string;
  name: string;
  icon: string;
  color: string;
  type: 'need' | 'want' | 'saving';
  currentSpend: number;
  currentBudgetCap: number;
  sharePercent: number;
  recommendedCutPercent: number;
}

export interface HistoricalHealthPoint {
  monthKey: string;
  shortLabel: string;
  fullLabel: string;
  score: number;
  income: number;
  expense: number;
  savingsRate: number | null;
  hasActivity: boolean;
}

export interface DataCompletenessItem {
  id: string;
  label: string;
  done: boolean;
  route?: string;
  actionType?: 'open_add_expense' | 'navigate';
}

export interface SmartHealthInsightItem {
  id: string;
  title: string;
  detail: string;
  metric?: string;
}

export interface SmartHealthReport {
  monthKey: string;
  monthLabel: string;
  rangeLabel: string;
  isCurrentMonth: boolean;
  elapsedDays: number;
  daysInMonth: number;
  score: number;
  previousScore: number | null;
  scoreDelta: number | null;
  grade: HealthGrade;
  gradeMeta: GradeMeta;
  summary: string;
  isPreliminary: boolean;
  hasActivity: boolean;
  dimensions: SmartHealthDimension[];
  radarData: { subject: string; score: number; fullMark: number }[];
  historicalTrend: HistoricalHealthPoint[];
  strengths: SmartHealthInsightItem[];
  vulnerabilities: SmartHealthInsightItem[];
  instantTips: InstantSavingsTip[];
  totalPotentialMonthlySaving: number;
  totalPotentialAnnualSaving: number;
  simulatorTargets: SimulatorCategoryTarget[];
  dataCompleteness: {
    percent: number;
    completedCount: number;
    totalCount: number;
    items: DataCompletenessItem[];
  };
  metrics: {
    totalIncome: number;
    totalConsumption: number;
    dedicatedSavings: number;
    netSavings: number;
    savingsRate: number | null;
    liquidReserve: number;
    monthlyBurnBaseline: number;
    isBurnEstimatedFromDaily: boolean;
    emergencyMonths: number;
    budgetLimit: number;
    budgetUsagePercent: number | null;
    exceededBudgetsCount: number;
    warningBudgetsCount: number;
    needsAmount: number;
    wantsAmount: number;
    needsPercent: number;
    wantsPercent: number;
    totalDebtOwed: number;
    overdueDebtsCount: number;
    monthlyCommitments: number;
    activeGoalsCount: number;
    goalsOverallPercent: number;
    monthlyGoalTarget: number;
    microSpendCount: number;
    microSpendTotal: number;
    weekendSharePercent: number;
    expenseCount: number;
  };
  /** Internal baseline for instant simulator re-scoring */
  _coreSnapshot: CoreScoreSnapshot;
}

export interface SmartHealthInput {
  expenses: Expense[];
  income: Income[];
  categories: Category[];
  accounts: Account[];
  budgets: Budget[];
  goals: Goal[];
  debts?: Debt[];
  gamaeyaList?: Gamaeya[];
  recurringExpenses?: RecurringExpense[];
  selectedMonth: string;
  firstDayOfMonth?: number;
  dailyBudget?: number;
  currency?: string;
  now?: Date;
}

export interface CoreScoreSnapshot {
  income: number;
  consumption: number;
  dedicatedSavings: number;
  needsAmount: number;
  wantsAmount: number;
  budgetLimit: number;
  hasCategoryBudgets: boolean;
  exceededBudgetsCount: number;
  warningBudgetsCount: number;
  elapsedRatio: number;
  isCurrentMonth: boolean;
  liquidReserve: number;
  monthlyBurnBaseline: number;
  isBurnEstimatedFromDaily: boolean;
  totalDebtOwed: number;
  overdueDebtsCount: number;
  monthlyCommitments: number;
  goalsCount: number;
  goalsOverallPercent: number;
  completedGoalsCount: number;
  monthlyGoalTarget: number;
  hasActivity: boolean;
  currency: string;
}

export interface QuickEstimateInput {
  monthlyIncome: number;
  monthlyExpense: number;
  liquidSavings: number;
  totalDebt: number;
}

export interface QuickEstimateResult {
  score: number;
  grade: HealthGrade;
  gradeMeta: GradeMeta;
  netSavings: number;
  savingsRate: number;
  emergencyMonths: number;
  debtToIncomeMonths: number;
  notes: string[];
}

const round1 = (n: number) => (Number.isFinite(n) ? Math.round(n * 10) / 10 : 0);
const round3 = (n: number) => (Number.isFinite(n) ? Math.round(n * 1000) / 1000 : 0);
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

const STATUS_LABELS: Record<DimensionStatus, string> = {
  excellent: 'ممتاز',
  good: 'جيد جداً',
  fair: 'متوسط',
  warning: 'يحتاج انتباه',
  critical: 'حرج',
  no_data: 'بانتظار البيانات',
};

export function getGradeMeta(score: number): GradeMeta {
  if (score >= 85) {
    return {
      grade: 'ممتاز',
      label: 'صحة مالية ممتازة',
      headline: 'انضباط مالي قوي ومسار ادخار مستقر',
      strokeStart: '#059669',
      strokeEnd: '#34d399',
      accentHex: '#10b981',
      badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
      textClass: 'text-emerald-600 dark:text-emerald-400',
      ringClass: 'ring-emerald-500/20',
      softBgClass: 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200/70 dark:border-emerald-800/60',
    };
  }
  if (score >= 70) {
    return {
      grade: 'جيد جداً',
      label: 'وضع مالي جيد جداً',
      headline: 'توازن واضح مع فرص محددة لرفع الادخار',
      strokeStart: '#0284c7',
      strokeEnd: '#38bdf8',
      accentHex: '#0ea5e9',
      badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
      textClass: 'text-sky-600 dark:text-sky-400',
      ringClass: 'ring-sky-500/20',
      softBgClass: 'bg-sky-50/70 dark:bg-sky-950/30 border-sky-200/70 dark:border-sky-800/60',
    };
  }
  if (score >= 55) {
    return {
      grade: 'متوسط',
      label: 'وضع مالي متوازن نسبياً',
      headline: 'استقرار مقبول يحتاج ضبطاً أدق للنفقات والاحتياطي',
      strokeStart: '#d97706',
      strokeEnd: '#fbbf24',
      accentHex: '#f59e0b',
      badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
      textClass: 'text-amber-600 dark:text-amber-400',
      ringClass: 'ring-amber-500/20',
      softBgClass: 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200/70 dark:border-amber-800/60',
    };
  }
  if (score >= 40) {
    return {
      grade: 'يحتاج تحسين',
      label: 'يحتاج إلى إعادة توازن',
      headline: 'توجد ضغوط واضحة يمكن معالجتها بخطوات فورية',
      strokeStart: '#ea580c',
      strokeEnd: '#fb923c',
      accentHex: '#f97316',
      badgeClass: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30',
      textClass: 'text-orange-600 dark:text-orange-400',
      ringClass: 'ring-orange-500/20',
      softBgClass: 'bg-orange-50/70 dark:bg-orange-950/30 border-orange-200/70 dark:border-orange-800/60',
    };
  }
  return {
    grade: 'حرج',
    label: 'إنذار مالي مبكر',
    headline: 'تحرك سريع لخفض الصرف وتأمين السيولة الأساسية',
    strokeStart: '#e11d48',
    strokeEnd: '#fb7185',
    accentHex: '#f43f5e',
    badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    textClass: 'text-rose-600 dark:text-rose-400',
    ringClass: 'ring-rose-500/20',
    softBgClass: 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200/70 dark:border-rose-800/60',
  };
}

function statusFromPercent(pct: number, hasData: boolean): DimensionStatus {
  if (!hasData) return 'no_data';
  if (pct >= 85) return 'excellent';
  if (pct >= 70) return 'good';
  if (pct >= 50) return 'fair';
  if (pct >= 30) return 'warning';
  return 'critical';
}

function normalizeRecurringMonthly(recurring: RecurringExpense[]): number {
  let total = 0;
  for (const r of recurring) {
    const amt = Number(r?.amount) || 0;
    if (amt <= 0) continue;
    switch (r.interval) {
      case 'daily':
        total += amt * 30;
        break;
      case 'weekly':
        total += amt * 4.33;
        break;
      case 'yearly':
        total += amt / 12;
        break;
      case 'monthly':
      default:
        total += amt;
        break;
    }
  }
  return round3(total);
}

function getEffectiveBudgetLimit(budget?: Budget): number {
  if (!budget) return 0;
  if (typeof budget.totalLimit === 'number' && budget.totalLimit > 0) return budget.totalLimit;
  if (typeof budget.amount === 'number' && budget.amount > 0) return budget.amount;
  if (budget.categoryBudgets) {
    return Object.values(budget.categoryBudgets).reduce((s, v) => s + (Number(v) || 0), 0);
  }
  return 0;
}

export function evaluateCoreHealthScore(snap: CoreScoreSnapshot): {
  score: number;
  isPreliminary: boolean;
  dimensions: SmartHealthDimension[];
} {
  const { currency } = snap;
  const netSavings = snap.income - snap.consumption;
  const savingsRate = snap.income > 0 ? (netSavings / snap.income) * 100 : null;

  // 1. Savings Rate & Net Cash Flow (25 pts)
  let savingsScore = 0;
  let savingsHasData = true;
  let savingsSummary = '';
  let savingsDetail = '';
  let savingsCurrent = '—';

  if (savingsRate !== null) {
    savingsCurrent = `${round1(savingsRate)}%`;
    if (savingsRate >= 30) savingsScore = 25;
    else if (savingsRate >= 20) savingsScore = 20 + ((savingsRate - 20) / 10) * 5;
    else if (savingsRate >= 10) savingsScore = 12 + ((savingsRate - 10) / 10) * 8;
    else if (savingsRate >= 0) savingsScore = 5 + (savingsRate / 10) * 7;
    else if (savingsRate >= -15) savingsScore = 1 + ((savingsRate + 15) / 15) * 4;
    else savingsScore = 0;

    if (savingsRate >= 20) {
      savingsSummary = `توفر ${formatCurrency(netSavings, currency)} صافي هذا الشهر.`;
      savingsDetail = 'تتجاوز الحد المرجعي (20%) مما يعزز قدرتك على بناء الأمان المالي بسرعة.';
    } else if (savingsRate >= 10) {
      savingsSummary = `فائض إيجابي قدره ${formatCurrency(netSavings, currency)}.`;
      savingsDetail = 'معدل جيد ويمكن رفعه إلى 20% عبر تقليص بسيط في أعلى فئات الصرف.';
    } else if (savingsRate >= 0) {
      savingsSummary = `فائض محدود (${formatCurrency(netSavings, currency)}).`;
      savingsDetail = 'هامش الأمان الشهري ضيق؛ أي مصروف مفاجئ قد يدفع الميزانية نحو العجز.';
    } else {
      savingsSummary = `عجز قدره ${formatCurrency(Math.abs(netSavings), currency)}.`;
      savingsDetail = 'المصاريف تجاوزت الدخل المسجل لهذا الشهر، راجع بنود الكماليات فوراً.';
    }
  } else if (snap.dedicatedSavings > 0) {
    savingsScore = 17;
    savingsCurrent = formatCurrency(snap.dedicatedSavings, currency);
    savingsSummary = 'سجلت إيداعات ادخار رغم عدم تسجيل الدخل.';
    savingsDetail = 'أضف دخلك الشهري لحساب النسبة المئوية الدقيقة للادخار.';
  } else if (snap.consumption > 0) {
    savingsScore = 0;
    savingsHasData = false;
    savingsCurrent = 'بدون دخل';
    savingsSummary = 'لم يتم تسجيل دخل لهذا الشهر بعد.';
    savingsDetail = `سجلت مصاريف بقيمة ${formatCurrency(snap.consumption, currency)} — أضف مصدر دخلك لتفعيل الحساب.`;
  } else {
    savingsScore = 0;
    savingsHasData = false;
    savingsCurrent = 'غير مسجل';
    savingsSummary = 'بانتظار تسجيل الدخل والمصاريف.';
    savingsDetail = 'ابدأ بتسجيل راتبك أو أول عملية صرف ليحسب المؤشر معدل ادخارك تلقائياً.';
  }
  savingsScore = round1(clamp(savingsScore, 0, 25));

  // 2. Budget Discipline (20 pts)
  let budgetScore = 0;
  let budgetHasData = true;
  let budgetCurrent = 'غير محددة';
  let budgetSummary = '';
  let budgetDetail = '';

  if (snap.budgetLimit > 0) {
    const usage = (snap.consumption / snap.budgetLimit) * 100;
    budgetCurrent = `${Math.round(usage)}%`;

    let overallPart = 12;
    if (usage <= 80) {
      overallPart = 12;
      if (snap.isCurrentMonth && snap.elapsedRatio < 0.5 && usage > snap.elapsedRatio * 100 + 25) {
        overallPart = 9.5;
      }
    } else if (usage <= 100) {
      overallPart = 9 + ((100 - usage) / 20) * 3;
    } else if (usage <= 115) {
      overallPart = 4 + ((115 - usage) / 15) * 5;
    } else if (usage <= 135) {
      overallPart = 1 + ((135 - usage) / 20) * 3;
    } else {
      overallPart = 0;
    }

    let capsPart = snap.hasCategoryBudgets
      ? clamp(8 - snap.exceededBudgetsCount * 3 - snap.warningBudgetsCount * 1.2, 0, 8)
      : usage <= 100
      ? 4.5
      : 2;

    budgetScore = overallPart + capsPart;
    if (snap.exceededBudgetsCount > 0) {
      budgetSummary = `تجاوزت السقف في ${snap.exceededBudgetsCount} ${snap.exceededBudgetsCount === 1 ? 'فئة' : 'فئات'}.`;
      budgetDetail = `إجمالي الصرف ${formatCurrency(snap.consumption, currency)} من أصل ${formatCurrency(snap.budgetLimit, currency)}.`;
    } else if (snap.warningBudgetsCount > 0) {
      budgetSummary = `${snap.warningBudgetsCount} فئات اقتربت من سقفها (80%+).`;
      budgetDetail = 'الالتزام الكلي جيد لكن انتبه للفئات القريبة من الحد الأقصى حتى نهاية الدورة.';
    } else if (usage <= 100) {
      budgetSummary = `ضمن السقف المحدد (${formatCurrency(Math.max(0, snap.budgetLimit - snap.consumption), currency)} متبقٍ).`;
      budgetDetail = snap.hasCategoryBudgets
        ? 'جميع الفئات ذات السقوف تحت السيطرة دون أي تجاوزات.'
        : 'ممتاز؛ إضافة سقوف فردية لأعلى فئتين سيرفع دقة المراقبة.';
    } else {
      budgetSummary = `تجاوزت الميزانية الكلية بـ ${formatCurrency(snap.consumption - snap.budgetLimit, currency)}.`;
      budgetDetail = 'اضبط الصرف المتبقي هذا الشهر أو راجع واقعية سقف الميزانية للشهر القادم.';
    }
  } else if (snap.income > 0 && snap.consumption > 0) {
    const ratio = snap.consumption / snap.income;
    budgetCurrent = 'بلا سقف';
    if (ratio <= 0.75) budgetScore = 12;
    else if (ratio <= 0.9) budgetScore = 9;
    else if (ratio <= 1.0) budgetScore = 5.5;
    else budgetScore = 2;
    budgetSummary = 'لا يوجد سقف ميزانية مضبوط لهذا الشهر.';
    budgetDetail = 'تحديد سقف شهري وسقوف للفئات يمنحك تنبيهات مبكرة عند 80% ويرفع نقاط هذا البعد.';
  } else if (snap.consumption > 0) {
    budgetCurrent = 'بلا سقف';
    budgetScore = 4;
    budgetSummary = 'سجلت مصاريف بدون تحديد ميزانية.';
    budgetDetail = 'أنشئ ميزانية شهرية من صفحة الميزانية لتقييم مدى انضباطك بدقة.';
  } else {
    budgetHasData = false;
    budgetScore = 0;
    budgetSummary = 'لم تُحدد ميزانية لهذا الشهر بعد.';
    budgetDetail = 'يمكنك ضبط ميزانية ذكية خلال ثوانٍ من صفحة الميزانية.';
  }
  budgetScore = round1(clamp(budgetScore, 0, 20));

  // 3. Emergency Fund & Liquidity (20 pts)
  const emergencyMonths = snap.monthlyBurnBaseline > 0 ? snap.liquidReserve / snap.monthlyBurnBaseline : 0;
  let emergencyScore = 0;
  if (emergencyMonths >= 6) emergencyScore = 20;
  else if (emergencyMonths >= 3) emergencyScore = 14 + ((emergencyMonths - 3) / 3) * 6;
  else if (emergencyMonths >= 1) emergencyScore = 6 + ((emergencyMonths - 1) / 2) * 8;
  else if (emergencyMonths >= 0.25) emergencyScore = 2 + ((emergencyMonths - 0.25) / 0.75) * 4;
  else emergencyScore = (emergencyMonths / 0.25) * 2;
  emergencyScore = round1(clamp(emergencyScore, 0, 20));

  const emergencyHasData = snap.liquidReserve > 0 || snap.consumption > 0;
  const emergencyMonthsRounded = round1(emergencyMonths);
  const burnNote = snap.isBurnEstimatedFromDaily
    ? ` (محسوبة على متوسط تقديري ${formatCurrency(snap.monthlyBurnBaseline, currency)}/شهر)`
    : '';
  const emergencySummary =
    emergencyMonths >= 3
      ? `السيولة تغطي ${emergencyMonthsRounded} شهر من النفقات.`
      : `تغطية حالية ${emergencyMonthsRounded} شهر — الهدف الآمن 3 أشهر.`;
  const emergencyDetail = `إجمالي السيولة والاحتياطي ${formatCurrency(snap.liquidReserve, currency)}${burnNote}.`;

  // 4. Needs vs Wants 50/30/20 Balance (15 pts)
  let balanceScore = 0;
  let balanceHasData = true;
  let balanceCurrent = '—';
  let balanceSummary = '';
  let balanceDetail = '';

  if (snap.consumption > 0 && snap.income > 0) {
    const needPctInc = (snap.needsAmount / snap.income) * 100;
    const wantPctInc = (snap.wantsAmount / snap.income) * 100;
    balanceCurrent = `${Math.round(needPctInc)}/${Math.round(wantPctInc)}`;

    let wantsPart = 8;
    if (wantPctInc <= 25) wantsPart = 8;
    else if (wantPctInc <= 30) wantsPart = 6.5 + ((30 - wantPctInc) / 5) * 1.5;
    else if (wantPctInc <= 40) wantsPart = 3 + ((40 - wantPctInc) / 10) * 3.5;
    else if (wantPctInc <= 50) wantsPart = 1 + ((50 - wantPctInc) / 10) * 2;
    else wantsPart = 0;

    let needsPart = 7;
    if (needPctInc <= 55) needsPart = 7;
    else if (needPctInc <= 65) needsPart = 5 + ((65 - needPctInc) / 10) * 2;
    else if (needPctInc <= 80) needsPart = 2 + ((80 - needPctInc) / 15) * 3;
    else needsPart = clamp(2 - ((needPctInc - 80) / 25) * 2, 0, 2);

    balanceScore = wantsPart + needsPart;
    if (wantPctInc <= 30 && needPctInc <= 55) {
      balanceSummary = 'توزيع مثالي بين الضروريات والكماليات.';
    } else if (wantPctInc > 30) {
      balanceSummary = `الكماليات تستهلك ${Math.round(wantPctInc)}% من الدخل (الحد المفضل 30%).`;
    } else {
      balanceSummary = `الضروريات تستهلك ${Math.round(needPctInc)}% من الدخل (المفضل 50–55%).`;
    }
    balanceDetail = `ضروريات ${formatCurrency(snap.needsAmount, currency)} • كماليات ${formatCurrency(snap.wantsAmount, currency)}.`;
  } else if (snap.consumption > 0) {
    const needShare = (snap.needsAmount / snap.consumption) * 100;
    const wantShare = (snap.wantsAmount / snap.consumption) * 100;
    balanceCurrent = `${Math.round(needShare)}/${Math.round(wantShare)}`;
    if (wantShare <= 25) balanceScore = 13.5;
    else if (wantShare <= 35) balanceScore = 10 + ((35 - wantShare) / 10) * 3.5;
    else if (wantShare <= 50) balanceScore = 5 + ((50 - wantShare) / 15) * 5;
    else balanceScore = clamp(5 - ((wantShare - 50) / 30) * 4, 1, 5);
    balanceSummary = `الكماليات تشكل ${Math.round(wantShare)}% من مصاريفك المسجلة.`;
    balanceDetail = 'سجّل الدخل الشهري لمقارنة التوزيع بدقة وفق قاعدة 50/30/20.';
  } else {
    balanceHasData = false;
    balanceScore = 0;
    balanceSummary = 'لا توجد مصاريف مصنّفة لهذا الشهر.';
    balanceDetail = 'يقيس هذا المؤشر توازن إنفاقك بين الضروريات (50%) والكماليات (30%).';
  }
  balanceScore = round1(clamp(balanceScore, 0, 15));

  // 5. Debt & Fixed Commitments Burden (10 pts)
  let debtPart = 6;
  if (snap.totalDebtOwed > 0) {
    const capacityBase = Math.max(snap.income * 3, snap.liquidReserve, 1);
    const debtRatio = snap.totalDebtOwed / capacityBase;
    if (debtRatio <= 0.2) debtPart = 5;
    else if (debtRatio <= 0.45) debtPart = 3.5;
    else if (debtRatio <= 0.85) debtPart = 2;
    else debtPart = 0.5;
    debtPart = clamp(debtPart - snap.overdueDebtsCount * 1.2, 0, 6);
  }
  let fixedPart = 4;
  if (snap.income > 0) {
    const fixedRatio = snap.monthlyCommitments / snap.income;
    if (fixedRatio <= 0.35) fixedPart = 4;
    else if (fixedRatio <= 0.5) fixedPart = 3;
    else if (fixedRatio <= 0.65) fixedPart = 1.5;
    else fixedPart = 0.5;
  } else if (snap.monthlyCommitments > 0) {
    fixedPart = 2.5;
  }
  const debtScore = round1(clamp(debtPart + fixedPart, 0, 10));
  const debtCurrent =
    snap.totalDebtOwed > 0
      ? formatCurrency(snap.totalDebtOwed, currency)
      : snap.monthlyCommitments > 0
      ? formatCurrency(snap.monthlyCommitments, currency)
      : 'خالي من الديون';
  const debtSummary =
    snap.totalDebtOwed === 0
      ? 'لا توجد ديون مستحقة عليك حالياً.'
      : snap.overdueDebtsCount > 0
      ? `عليك ${formatCurrency(snap.totalDebtOwed, currency)} منها ${snap.overdueDebtsCount} متأخرة السداد.`
      : `إجمالي الديون النشطة عليك ${formatCurrency(snap.totalDebtOwed, currency)}.`;
  const debtDetail =
    snap.monthlyCommitments > 0
      ? `الالتزامات الشهرية الثابتة والجمعيات: ${formatCurrency(snap.monthlyCommitments, currency)}.`
      : 'لا توجد التزامات دورية مسجلة تضغط على تدفقك الشهري.';

  // 6. Savings Goals Momentum (10 pts)
  let goalsScore = 0;
  let goalsHasData = snap.goalsCount > 0;
  let goalsCurrent = snap.goalsCount > 0 ? `${Math.round(snap.goalsOverallPercent)}%` : 'لا توجد أهداف';
  let goalsSummary = '';
  let goalsDetail = '';

  if (snap.goalsCount === 0) {
    goalsScore = 3;
    goalsSummary = 'لم تنشئ أهداف ادخار شخصية بعد.';
    goalsDetail = 'تحديد هدف واضح (مثل صندوق طوارئ) يرفع فرص الالتزام بالادخار الشهري.';
  } else {
    const base = 2;
    const progressPart = clamp((snap.goalsOverallPercent / 60) * 4.5, 0, 4.5);
    const completedBonus = snap.completedGoalsCount > 0 ? 0.5 : 0;
    let monthlyPart = 1.5;
    if (snap.monthlyGoalTarget > 0) {
      const savedThisMonth = Math.max(snap.dedicatedSavings, Math.max(0, netSavings));
      const coverage = savedThisMonth / snap.monthlyGoalTarget;
      monthlyPart = clamp(coverage * 3, 0, 3);
    } else if (snap.dedicatedSavings > 0 || netSavings > 0) {
      monthlyPart = 2.5;
    } else if (!snap.hasActivity) {
      monthlyPart = 2;
    }
    goalsScore = round1(clamp(base + progressPart + completedBonus + monthlyPart, 0, 10));
    goalsSummary = `إنجاز ${Math.round(snap.goalsOverallPercent)}% عبر ${snap.goalsCount} ${snap.goalsCount === 1 ? 'هدف' : 'أهداف'}.`;
    goalsDetail =
      snap.monthlyGoalTarget > 0
        ? `الهدف الادخاري الشهري المجموع: ${formatCurrency(snap.monthlyGoalTarget, currency)}.`
        : 'حدّد هدفاً ادخارياً شهرياً لكل هدف لتتبع وتيرة الإنجاز بدقة.';
  }

  const buildDim = (
    id: SmartHealthDimension['id'],
    title: string,
    shortTitle: string,
    score: number,
    maxScore: number,
    hasData: boolean,
    currentValue: string,
    targetValue: string,
    summary: string,
    detail: string,
    icon: string
  ): SmartHealthDimension => {
    const percent = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
    const status = statusFromPercent(percent, hasData);
    return {
      id,
      title,
      shortTitle,
      score,
      maxScore,
      percent,
      status,
      statusLabel: STATUS_LABELS[status],
      currentValue,
      targetValue,
      summary,
      detail,
      hasData,
      icon,
    };
  };

  const dimensions: SmartHealthDimension[] = [
    buildDim('savings_rate', 'معدل الادخار والتدفق الصافي', 'الادخار', savingsScore, 25, savingsHasData, savingsCurrent, '20% فأكثر', savingsSummary, savingsDetail, 'PiggyBank'),
    buildDim('budget_discipline', 'الانضباط بالميزانية', 'الميزانية', budgetScore, 20, budgetHasData, budgetCurrent, '≤ 80% بدون تجاوز', budgetSummary, budgetDetail, 'ChartPie'),
    buildDim('emergency_fund', 'صندوق الطوارئ والسيولة', 'الطوارئ', emergencyScore, 20, emergencyHasData, `${emergencyMonthsRounded} شهر`, '3–6 أشهر', emergencySummary, emergencyDetail, 'ShieldCheck'),
    buildDim('needs_wants', 'توازن الضروريات والكماليات', 'التوازن', balanceScore, 15, balanceHasData, balanceCurrent, '50% / 30%', balanceSummary, balanceDetail, 'Scale'),
    buildDim('debt_burden', 'الديون والالتزامات الثابتة', 'الالتزامات', debtScore, 10, true, debtCurrent, 'أقل عبء ممكن', debtSummary, debtDetail, 'HandCoins'),
    buildDim('goals_progress', 'تقدم أهداف الادخار', 'الأهداف', goalsScore, 10, goalsHasData, goalsCurrent, 'انتظام شهري', goalsSummary, goalsDetail, 'Target'),
  ];

  // If the month has no income and no consumption yet, compute a preliminary score over available dimensions
  // so new users aren't falsely alarmed by a 0 score before entering transactions.
  let finalScore = 0;
  let isPreliminary = false;

  if (!snap.hasActivity || snap.income === 0 || snap.consumption === 0) {
    isPreliminary = true;
    const evalDims = dimensions.filter((d) => d.hasData);
    const evalSum = evalDims.reduce((s, d) => s + d.score, 0);
    const evalMax = evalDims.reduce((s, d) => s + d.maxScore, 0);
    finalScore = evalMax > 0 ? Math.round((evalSum / evalMax) * 100) : 0;
  } else {
    finalScore = Math.round(dimensions.reduce((s, d) => s + d.score, 0));
  }

  return {
    score: clamp(finalScore, 0, 100),
    isPreliminary,
    dimensions,
  };
}

export function calculateSmartFinancialHealth(input: SmartHealthInput): SmartHealthReport {
  const {
    expenses = [],
    income = [],
    categories = [],
    accounts = [],
    budgets = [],
    goals = [],
    debts = [],
    gamaeyaList = [],
    recurringExpenses = [],
    selectedMonth,
    firstDayOfMonth = 1,
    dailyBudget = 35,
    currency = 'TND',
    now = new Date(),
  } = input;

  const categoryMap = new Map<string, Category>();
  for (const c of categories) categoryMap.set(c.id, c);

  const budgetMap = new Map<string, Budget>();
  for (const b of budgets) budgetMap.set(b.month, b);

  // Shared non-monthly baselines
  const accountsBalance = accounts.reduce((s, a) => s + Math.max(0, Number(a.balance) || 0), 0);
  const reserveGoalsBalance = goals
    .filter((g) => g.isPhysicalPiggyBank || g.isEmergencyFund)
    .reduce((s, g) => s + Math.max(0, Number(g.currentAmount) || 0), 0);
  const liquidReserve = round3(accountsBalance + reserveGoalsBalance);

  const activeDebtsOwed = debts.filter((d) => !d.isSettled && d.direction === 'i_owe');
  const totalDebtOwed = round3(activeDebtsOwed.reduce((s, d) => s + Math.max(0, Number(d.remainingAmount) || 0), 0));
  const overdueDebtsCount = activeDebtsOwed.filter((d) => {
    if (!d.dueDate) return false;
    const due = safeParseISO(d.dueDate);
    return isValid(due) && due < now;
  }).length;

  const recurringMonthly = normalizeRecurringMonthly(recurringExpenses);
  const gamaeyaMonthly = gamaeyaList
    .filter((g) => g.status === 'active')
    .reduce((s, g) => s + Math.max(0, Number(g.monthlyAmount ?? g.monthlyContribution) || 0), 0);
  const monthlyCommitments = round3(recurringMonthly + gamaeyaMonthly);

  const validGoals = goals.filter((g) => (Number(g.targetAmount) || 0) > 0);
  const totalGoalTarget = validGoals.reduce((s, g) => s + Number(g.targetAmount), 0);
  const totalGoalCurrent = validGoals.reduce((s, g) => s + Math.max(0, Number(g.currentAmount) || 0), 0);
  const goalsOverallPercent = totalGoalTarget > 0 ? clamp((totalGoalCurrent / totalGoalTarget) * 100, 0, 100) : 0;
  const completedGoalsCount = validGoals.filter((g) => (Number(g.currentAmount) || 0) >= Number(g.targetAmount)).length;
  const monthlyGoalTarget = round3(
    validGoals
      .filter((g) => (Number(g.currentAmount) || 0) < Number(g.targetAmount))
      .reduce((s, g) => s + Math.max(0, Number(g.monthlySavingsTarget) || 0), 0)
  );

  // Build 6-month window keys ending at selectedMonth
  const anchorDate = parseMonthKey(selectedMonth);
  const trendKeys: string[] = [];
  for (let i = 5; i >= 0; i--) {
    trendKeys.push(format(subMonths(anchorDate, i), 'yyyy-MM'));
  }

  // Helper to collect monthly raw snapshot
  const buildMonthRaw = (mKey: string) => {
    const { start, end } = getBudgetRange(mKey, firstDayOfMonth);
    const mExpenses: Expense[] = [];
    let mIncome = 0;

    for (const exp of expenses) {
      const amt = Number(exp?.amount) || 0;
      if (amt <= 0) continue;
      const d = getExpenseDate(exp);
      if (d >= start && d <= end) {
        mExpenses.push(exp);
      }
    }
    for (const inc of income) {
      if (!inc || inc.isTransfer) continue;
      const amt = Number(inc.amount) || 0;
      if (amt <= 0) continue;
      const d = getIncomeDate(inc);
      if (d >= start && d <= end) {
        mIncome += amt;
      }
    }

    const budget = budgetMap.get(mKey);
    const breakdown = buildCategoryBreakdown(mExpenses, categories, budget);
    const budgetLimit = round3(getEffectiveBudgetLimit(budget));

    const catBudgets = budget?.categoryBudgets || {};
    let hasCategoryBudgets = false;
    let exceededBudgetsCount = 0;
    let warningBudgetsCount = 0;

    for (const [catId, rawLim] of Object.entries(catBudgets)) {
      const lim = Number(rawLim) || 0;
      if (lim <= 0) continue;
      const cat = categoryMap.get(catId);
      if (cat?.type === 'saving') continue;
      hasCategoryBudgets = true;
      const spent = breakdown.items.find((it) => it.id === catId)?.value || 0;
      const pct = (spent / lim) * 100;
      if (pct >= 100) exceededBudgetsCount++;
      else if (pct >= 80) warningBudgetsCount++;
    }

    const daysInMonth = Math.max(1, differenceInDays(end, start) + 1);
    const nowDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    const isCurrentMonth = nowDay >= start && nowDay <= end;
    const elapsedDays = nowDay < start ? 0 : isCurrentMonth ? clamp(differenceInDays(nowDay, start) + 1, 1, daysInMonth) : daysInMonth;

    return {
      monthKey: mKey,
      start,
      end,
      daysInMonth,
      elapsedDays,
      isCurrentMonth,
      income: round3(mIncome),
      consumption: breakdown.totalConsumption,
      dedicatedSavings: breakdown.totalDedicatedSavings,
      needsAmount: breakdown.byType.need,
      wantsAmount: breakdown.byType.want,
      breakdownItems: breakdown.items,
      budgetLimit,
      hasCategoryBudgets,
      exceededBudgetsCount,
      warningBudgetsCount,
      monthExpenses: mExpenses,
      hasActivity: mIncome > 0 || breakdown.totalConsumption > 0 || breakdown.totalDedicatedSavings > 0,
    };
  };

  const trendRaws = trendKeys.map(buildMonthRaw);
  const currentRaw = trendRaws[trendRaws.length - 1];

  // Average monthly consumption over active months in last 6 months for realistic emergency runway
  const activeBurnMonths = trendRaws.filter((r) => r.consumption > 0);
  let monthlyBurnBaseline = 0;
  let isBurnEstimatedFromDaily = false;
  if (activeBurnMonths.length > 0) {
    monthlyBurnBaseline = round3(
      activeBurnMonths.reduce((s, r) => s + r.consumption, 0) / activeBurnMonths.length
    );
  } else {
    monthlyBurnBaseline = round3(Math.max(100, (dailyBudget || 35) * 30));
    isBurnEstimatedFromDaily = true;
  }

  const toSnapshot = (raw: ReturnType<typeof buildMonthRaw>): CoreScoreSnapshot => ({
    income: raw.income,
    consumption: raw.consumption,
    dedicatedSavings: raw.dedicatedSavings,
    needsAmount: raw.needsAmount,
    wantsAmount: raw.wantsAmount,
    budgetLimit: raw.budgetLimit,
    hasCategoryBudgets: raw.hasCategoryBudgets,
    exceededBudgetsCount: raw.exceededBudgetsCount,
    warningBudgetsCount: raw.warningBudgetsCount,
    elapsedRatio: raw.daysInMonth > 0 ? raw.elapsedDays / raw.daysInMonth : 1,
    isCurrentMonth: raw.isCurrentMonth,
    liquidReserve,
    monthlyBurnBaseline,
    isBurnEstimatedFromDaily,
    totalDebtOwed,
    overdueDebtsCount,
    monthlyCommitments,
    goalsCount: validGoals.length,
    goalsOverallPercent,
    completedGoalsCount,
    monthlyGoalTarget,
    hasActivity: raw.hasActivity,
    currency,
  });

  const historicalTrend: HistoricalHealthPoint[] = trendRaws.map((raw) => {
    const res = evaluateCoreHealthScore(toSnapshot(raw));
    const dt = parseMonthKey(raw.monthKey);
    return {
      monthKey: raw.monthKey,
      shortLabel: format(dt, 'MMM', { locale: ar }),
      fullLabel: format(dt, 'MMMM yyyy', { locale: ar }),
      score: raw.hasActivity ? res.score : 0,
      income: raw.income,
      expense: raw.consumption,
      savingsRate: raw.income > 0 ? round1(((raw.income - raw.consumption) / raw.income) * 100) : null,
      hasActivity: raw.hasActivity,
    };
  });

  const currentSnapshot = toSnapshot(currentRaw);
  const currentEval = evaluateCoreHealthScore(currentSnapshot);
  const gradeMeta = getGradeMeta(currentEval.score);

  const prevPoint = historicalTrend.length >= 2 ? historicalTrend[historicalTrend.length - 2] : null;
  const previousScore = prevPoint && prevPoint.hasActivity ? prevPoint.score : null;
  const scoreDelta =
    previousScore !== null && currentRaw.hasActivity ? currentEval.score - previousScore : null;

  // Behavioral signals on the selected month (consumption only)
  const microThreshold = getMicroSpendThreshold(currency);
  let microSpendCount = 0;
  let microSpendTotal = 0;
  let weekendTotal = 0;
  let consumptionTxCount = 0;
  const noteCounts = new Map<string, { label: string; count: number; total: number; categoryName: string }>();
  const subcatByCat = new Map<string, Map<string, number>>();

  for (const exp of currentRaw.monthExpenses) {
    if (exp.isTransfer) continue;
    if (isSavingExpense(exp, categoryMap)) continue;
    const amt = Number(exp.amount) || 0;
    if (amt <= 0) continue;
    consumptionTxCount++;

    if (amt <= microThreshold) {
      microSpendCount++;
      microSpendTotal += amt;
    }
    const dow = getExpenseDate(exp).getDay();
    if (dow === 0 || dow === 6) {
      weekendTotal += amt;
    }
    const cleanNote = (exp.note || '').trim().replace(/\s+/g, ' ');
    if (cleanNote.length >= 2) {
      const key = cleanNote.toLowerCase();
      const prev = noteCounts.get(key) || {
        label: cleanNote,
        count: 0,
        total: 0,
        categoryName: categoryMap.get(exp.categoryId)?.name || 'أخرى',
      };
      prev.count++;
      prev.total += amt;
      noteCounts.set(key, prev);
    }
    if (exp.subcategoryId && exp.subcategoryId.trim()) {
      let sMap = subcatByCat.get(exp.categoryId);
      if (!sMap) {
        sMap = new Map();
        subcatByCat.set(exp.categoryId, sMap);
      }
      sMap.set(exp.subcategoryId.trim(), (sMap.get(exp.subcategoryId.trim()) || 0) + amt);
    }
  }

  const weekendSharePercent = currentRaw.consumption > 0 ? round1((weekendTotal / currentRaw.consumption) * 100) : 0;

  // Budget alerts for the selected month
  const activeAlerts = evaluateCategoryBudgetAlerts({
    expenses,
    budgets,
    categories,
    firstDayOfMonth,
    currency,
    overrideMonth: selectedMonth,
    now,
    ignoreEnabledFlag: true,
  });

  // Helper to estimate score gain from reducing a specific category/expense
  const estimateScoreBoost = (cutAmount: number, type: 'need' | 'want' | 'saving', clearsExceeded = false): number => {
    if (cutAmount <= 0 || !currentRaw.hasActivity) return 0;
    const nextSnap: CoreScoreSnapshot = {
      ...currentSnapshot,
      consumption: Math.max(0, currentSnapshot.consumption - cutAmount),
      needsAmount: type === 'need' ? Math.max(0, currentSnapshot.needsAmount - cutAmount) : currentSnapshot.needsAmount,
      wantsAmount: type === 'want' ? Math.max(0, currentSnapshot.wantsAmount - cutAmount) : currentSnapshot.wantsAmount,
      exceededBudgetsCount: clearsExceeded
        ? Math.max(0, currentSnapshot.exceededBudgetsCount - 1)
        : currentSnapshot.exceededBudgetsCount,
    };
    const nextEval = evaluateCoreHealthScore(nextSnap);
    return Math.max(0, nextEval.score - currentEval.score);
  };

  // Build Instant Savings Tips (100% grounded in user's real numbers)
  const instantTips: InstantSavingsTip[] = [];
  const coveredCategoryIds = new Set<string>();

  if (!currentRaw.hasActivity) {
    instantTips.push(
      {
        id: 'onboard-income',
        title: 'سجّل دخلك الشهري لحساب معدل الادخار',
        description: 'إضافة راتبك أو مصادرك المالية تفعّل قياس التدفق الصافي ونسبة 50/30/20 بدقة فورية.',
        tag: 'خطوة بداية',
        difficulty: 'فوري',
        priority: 'high',
        estimatedMonthlySaving: 0,
        estimatedAnnualSaving: 0,
        scoreBoostEstimate: 0,
        categoryIcon: 'Wallet',
        categoryColor: '#10b981',
        steps: ['افتح صفحة إدارة الدخل وأضف راتبك الأساسي.', 'أضف أي مداخيل إضافية أو منح إن وجدت.'],
        action: { type: 'navigate', label: 'تسجيل الدخل', route: '/income' },
        isOnboardingStep: true,
      },
      {
        id: 'onboard-expense',
        title: 'ابدأ بتسجيل مصاريفك اليومية',
        description: 'بمجرد تسجيل أول بضع عمليات سيكتشف المؤشر تلقائياً أعلى الفئات استهلاكاً وفرص التوفير المخصصة لك.',
        tag: 'خطوة بداية',
        difficulty: 'فوري',
        priority: 'high',
        estimatedMonthlySaving: 0,
        estimatedAnnualSaving: 0,
        scoreBoostEstimate: 0,
        categoryIcon: 'PlusCircle',
        categoryColor: '#0ea5e9',
        steps: ['اضغط على زر إضافة مصروف وسجّل مشتريات اليوم.', 'اختر الفئة والتصنيف الفرعي بدقة لتحليل أعمق.'],
        action: { type: 'open_add_expense', label: 'إضافة مصروف' },
        isOnboardingStep: true,
      },
      {
        id: 'onboard-budget',
        title: 'حدّد سقفاً شهرياً للميزانية',
        description: 'ضبط سقوف واضحة للفئات يفعّل التنبيهات التلقائية عند بلوغ 80% قبل حدوث أي تجاوز.',
        tag: 'خطوة بداية',
        difficulty: 'سهل',
        priority: 'medium',
        estimatedMonthlySaving: 0,
        estimatedAnnualSaving: 0,
        scoreBoostEstimate: 0,
        categoryIcon: 'ChartPie',
        categoryColor: '#6366f1',
        steps: ['حدد إجمالي ميزانيتك المتوقعة للشهر.', 'وزع سقوفاً على أعلى 3 فئات صرف معتادة لديك.'],
        action: { type: 'navigate', label: 'إعداد الميزانية', route: '/budget' },
        isOnboardingStep: true,
      }
    );
  } else {
    // 1. Exceeded category budgets
    for (const alert of activeAlerts.filter((a) => a.severity === 'exceeded').slice(0, 2)) {
      const cat = categoryMap.get(alert.categoryId);
      const saving = round3(alert.excess);
      coveredCategoryIds.add(alert.categoryId);
      instantTips.push({
        id: `overrun-${alert.categoryId}`,
        title: `أوقف التجاوز في فئة "${alert.categoryName}"`,
        description: `تجاوزت سقف ${formatCurrency(alert.limit, currency)} بمقدار ${formatCurrency(saving, currency)} (${Math.round(alert.percentage)}%). إرجاعها للسقف يوفر المبلغ فوراً.`,
        tag: 'تجاوز ميزانية',
        difficulty: 'فوري',
        priority: 'high',
        estimatedMonthlySaving: saving,
        estimatedAnnualSaving: round3(saving * 12),
        scoreBoostEstimate: estimateScoreBoost(saving, cat?.type || 'need', true),
        categoryId: alert.categoryId,
        categoryName: alert.categoryName,
        categoryIcon: alert.categoryIcon,
        categoryColor: alert.categoryColor,
        steps: [
          'أجّل أي مشتريات غير طارئة ضمن هذه الفئة حتى بداية الدورة القادمة.',
          `راجع أكبر عمليتين مسجلتين في "${alert.categoryName}" لتجنب تكرارهما.`,
        ],
        action: { type: 'navigate', label: 'مراجعة الميزانية', route: '/budget' },
      });
    }

    // 2. Top warning budget alert (80–99%)
    const firstWarn = activeAlerts.find((a) => a.severity === 'warning' && !coveredCategoryIds.has(a.categoryId));
    if (firstWarn) {
      const safeCap = round3(Math.max(1, firstWarn.limit * 0.9));
      const saving = round3(firstWarn.limit - safeCap);
      instantTips.push({
        id: `warn-${firstWarn.categoryId}`,
        title: `حافظ على "${firstWarn.categoryName}" تحت السقف`,
        description: `استهلكت ${Math.round(firstWarn.percentage)}% من السقف المحدد. المتبقي ${formatCurrency(firstWarn.remaining, currency)} ${firstWarn.remainingDays > 0 ? `لـ ${firstWarn.remainingDays} يوماً` : ''}.`,
        tag: 'تنبيه 80%+',
        difficulty: 'فوري',
        priority: 'high',
        estimatedMonthlySaving: saving,
        estimatedAnnualSaving: round3(saving * 12),
        scoreBoostEstimate: estimateScoreBoost(saving, categoryMap.get(firstWarn.categoryId)?.type || 'need'),
        categoryId: firstWarn.categoryId,
        categoryName: firstWarn.categoryName,
        categoryIcon: firstWarn.categoryIcon,
        categoryColor: firstWarn.categoryColor,
        steps: [
          firstWarn.remainingDays > 0
            ? `التزم بحد أقصى ${formatCurrency(firstWarn.safeDailySpend, currency)} يومياً لما تبقى من الشهر.`
            : 'تجنب إضافة مصاريف جديدة في هذه الفئة قبل إغلاق الدورة.',
          'استخدم خيار الدفع النقدي المحدد مسبقاً لضبط الإيقاع.',
        ],
        action: { type: 'navigate', label: 'ضبط السقف', route: '/budget' },
      });
    }

    // 3. Top 'want' categories (up to 2)
    const wantItems = currentRaw.breakdownItems
      .filter((it) => it.type === 'want' && it.value > 0 && !coveredCategoryIds.has(it.id) && it.id !== '__uncategorized__')
      .slice(0, 2);

    for (const item of wantItems) {
      const cutPct = item.percent >= 20 ? 20 : 15;
      const saving = round3((item.value * cutPct) / 100);
      const newCap = round3(Math.max(1, item.value - saving));
      const topSub = subcatByCat.get(item.id)
        ? Array.from(subcatByCat.get(item.id)!.entries()).sort((a, b) => b[1] - a[1])[0]
        : undefined;
      coveredCategoryIds.add(item.id);
      instantTips.push({
        id: `cut-want-${item.id}`,
        title: `قلّص "${item.name}" بنسبة ${cutPct}%`,
        description: `أنفقت ${formatCurrency(item.value, currency)} (${round1(item.percent)}% من مصاريفك) عبر ${item.count} عملية.${topSub ? ` أبرز بند فرعي: "${topSub[0]}" (${formatCurrency(topSub[1], currency)}).` : ''}`,
        tag: 'توفير سريع',
        difficulty: 'سهل',
        priority: item.percent >= 15 ? 'high' : 'medium',
        estimatedMonthlySaving: saving,
        estimatedAnnualSaving: round3(saving * 12),
        scoreBoostEstimate: estimateScoreBoost(saving, 'want'),
        categoryId: item.id,
        categoryName: item.name,
        categoryIcon: item.icon,
        categoryColor: item.color,
        steps: [
          `اعتمد سقفاً شهرياً قدره ${formatCurrency(newCap, currency)} لهذه الفئة.`,
          'طبّق قاعدة الانتظار 48 ساعة قبل أي شراء غير مخطط له.',
        ],
        action: {
          type: 'apply_budget_cap',
          label: `تثبيت سقف ${formatCurrency(newCap, currency)}`,
          categoryId: item.id,
          categoryName: item.name,
          suggestedCap: newCap,
        },
      });
    }

    // 4. Top 'need' category optimization (1)
    const topNeed = currentRaw.breakdownItems.find(
      (it) => it.type === 'need' && it.value > 0 && !coveredCategoryIds.has(it.id) && it.id !== '__uncategorized__'
    );
    if (topNeed) {
      const cutPct = 10;
      const saving = round3((topNeed.value * cutPct) / 100);
      const newCap = round3(Math.max(1, topNeed.value - saving));
      instantTips.push({
        id: `cut-need-${topNeed.id}`,
        title: `ترشيد ذكي لفئة "${topNeed.name}" (${cutPct}%)`,
        description: `أكبر فئة أساسية لديك بمجموع ${formatCurrency(topNeed.value, currency)} (${round1(topNeed.percent)}%). تحسين بسيط بالتخطيط يوفر دون المساس بالاحتياجات.`,
        tag: 'ترشيد ذكي',
        difficulty: 'متوسط',
        priority: 'medium',
        estimatedMonthlySaving: saving,
        estimatedAnnualSaving: round3(saving * 12),
        scoreBoostEstimate: estimateScoreBoost(saving, 'need'),
        categoryId: topNeed.id,
        categoryName: topNeed.name,
        categoryIcon: topNeed.icon,
        categoryColor: topNeed.color,
        steps: [
          'أعدّ قائمة مشتريات أسبوعية واضحة وقارن الأسعار قبل الشراء.',
          'استفد من العبوات الاقتصادية للسلع المتكررة شهرياً.',
        ],
        action: {
          type: 'apply_budget_cap',
          label: `ضبط سقف ${formatCurrency(newCap, currency)}`,
          categoryId: topNeed.id,
          categoryName: topNeed.name,
          suggestedCap: newCap,
        },
      });
    }

    // 5. Micro-spending leak
    if (microSpendCount >= 4 && microSpendTotal >= microThreshold * 3) {
      const saving = round3(microSpendTotal * 0.25);
      instantTips.push({
        id: 'micro-spending',
        title: `أوقف تسرب المصاريف الصغيرة (${microSpendCount} عملية)`,
        description: `المبالغ الصغيرة (≤ ${formatCurrency(microThreshold, currency)}) تجمّعت لتصل إلى ${formatCurrency(microSpendTotal, currency)}. تقليص ربعها يوفر ${formatCurrency(saving, currency)} شهرياً.`,
        tag: 'عادة يومية',
        difficulty: 'سهل',
        priority: 'medium',
        estimatedMonthlySaving: saving,
        estimatedAnnualSaving: round3(saving * 12),
        scoreBoostEstimate: estimateScoreBoost(saving, 'want'),
        categoryIcon: 'Coins',
        categoryColor: '#f59e0b',
        steps: [
          'خصص ظرفاً نقدياً أسبوعياً للمشتريات الخفيفة والقهوة.',
          'تجنب الشراء العفوي اليومي واستبدله بتحضير منزلي مرتين أسبوعياً.',
        ],
        action: { type: 'navigate', label: 'استعراض العمليات', route: '/transactions' },
      });
    }

    // 6. Repeated note pattern
    const topRepeated = Array.from(noteCounts.values())
      .filter((n) => n.count >= 3 && n.total > 0)
      .sort((a, b) => b.total - a.total)[0];
    if (topRepeated) {
      const saving = round3(topRepeated.total * 0.3);
      instantTips.push({
        id: `repeat-${topRepeated.label.slice(0, 16)}`,
        title: `راجع تكرار "${topRepeated.label}"`,
        description: `تكرر هذا البند ${topRepeated.count} مرات في "${topRepeated.categoryName}" بإجمالي ${formatCurrency(topRepeated.total, currency)}. خفض التكرار بـ 30% يوفّر مبلغاً ملحوظاً.`,
        tag: 'بند متكرر',
        difficulty: 'فوري',
        priority: 'medium',
        estimatedMonthlySaving: saving,
        estimatedAnnualSaving: round3(saving * 12),
        scoreBoostEstimate: estimateScoreBoost(saving, 'want'),
        categoryIcon: 'Repeat',
        categoryColor: '#8b5cf6',
        steps: [
          `استهدف تقليل "${topRepeated.label}" إلى ${Math.max(1, Math.floor(topRepeated.count * 0.7))} مرات في الشهر القادم.`,
          'ابحث عن بديل أقل تكلفة أو شراء مجمّع أرخص للوحدة.',
        ],
        action: { type: 'navigate', label: 'فتح السجل', route: '/transactions' },
      });
    }

    // 7. Weekend spike
    if (consumptionTxCount >= 5 && weekendSharePercent >= 40 && weekendTotal > 0) {
      const saving = round3(weekendTotal * 0.2);
      instantTips.push({
        id: 'weekend-spike',
        title: `تحكّم في صرف عطلة نهاية الأسبوع (${Math.round(weekendSharePercent)}%)`,
        description: `${Math.round(weekendSharePercent)}% من إنفاقك (${formatCurrency(weekendTotal, currency)}) يتم يومي السبت والأحد فقط.`,
        tag: 'توقيت الصرف',
        difficulty: 'سهل',
        priority: 'low',
        estimatedMonthlySaving: saving,
        estimatedAnnualSaving: round3(saving * 12),
        scoreBoostEstimate: estimateScoreBoost(saving, 'want'),
        categoryIcon: 'Calendar',
        categoryColor: '#06b6d4',
        steps: [
          'حدد ميزانية ثابتة مسبقاً لكل عطلة نهاية أسبوع.',
          'خطط لنشاط منزلي أو خارجي مجاني مرة على الأقل كل أسبوعين.',
        ],
        action: { type: 'navigate', label: 'تحليل الأيام', route: '/analytics' },
      });
    }

    // 8. Missing budget tip
    if (currentRaw.budgetLimit === 0) {
      instantTips.push({
        id: 'setup-budget',
        title: 'فعّل سقف الميزانية الشهرية',
        description: 'عدم وجود سقف محدد يمنع التطبيق من تنبيهك مبكراً ويقلص نقاط الانضباط المالي في مؤشرك.',
        tag: 'تنظيم',
        difficulty: 'فوري',
        priority: 'medium',
        estimatedMonthlySaving: 0,
        estimatedAnnualSaving: 0,
        scoreBoostEstimate: 0,
        categoryIcon: 'SlidersHorizontal',
        categoryColor: '#14b8a6',
        steps: ['خصص ميزانية لا تتجاوز 80% من دخلك الشهري إن أمكن.', 'وزّعها على الفئات الأعلى استهلاكاً.'],
        action: { type: 'navigate', label: 'إنشاء ميزانية', route: '/budget' },
      });
    }
  }

  // Emergency fund gap tip (applies whenever runway < 3 months)
  const emergencyMonths = monthlyBurnBaseline > 0 ? liquidReserve / monthlyBurnBaseline : 0;
  const hasEmergencyGoal = goals.some((g) => g.isEmergencyFund);
  if (emergencyMonths < 3) {
    const target3Months = round3(monthlyBurnBaseline * 3);
    const gap = round3(Math.max(0, target3Months - liquidReserve));
    const suggestedMonthly = round3(
      currentRaw.income > 0 ? Math.max(25, currentRaw.income * 0.1) : Math.max(50, gap / 12)
    );
    instantTips.push({
      id: 'emergency-fund-gap',
      title: 'عزّز صندوق الطوارئ إلى 3 أشهر',
      description: `رصيدك الاحتياطي يغطي ${round1(emergencyMonths)} شهر فقط. تحتاج ${formatCurrency(gap, currency)} إضافية للوصول إلى مستوى أمان مريح (${formatCurrency(target3Months, currency)}).`,
      tag: 'أمان مالي',
      difficulty: 'متوسط',
      priority: emergencyMonths < 1 ? 'high' : 'medium',
      estimatedMonthlySaving: 0,
      estimatedAnnualSaving: 0,
      scoreBoostEstimate: currentRaw.hasActivity ? 6 : 0,
      categoryIcon: 'ShieldPlus',
      categoryColor: '#10b981',
      steps: [
        `حوّل ${formatCurrency(suggestedMonthly, currency)} فور استلام الدخل قبل البدء بالصرف.`,
        'احتفظ بمبلغ الطوارئ منفصلاً عن رصيد الإنفاق اليومي.',
      ],
      action: hasEmergencyGoal
        ? { type: 'navigate', label: 'تغذية صندوق الطوارئ', route: '/savings' }
        : {
            type: 'create_emergency_goal',
            label: 'إنشاء هدف طوارئ',
            goalTarget: Math.ceil(target3Months),
            monthlyTarget: Math.ceil(suggestedMonthly),
          },
      isOnboardingStep: !currentRaw.hasActivity,
    });
  }

  // Active debt tip
  if (totalDebtOwed > 0) {
    instantTips.push({
      id: 'debt-payoff',
      title: 'خفّض عبء الديون النشطة',
      description: `عليك التزامات ديون متبقية بقيمة ${formatCurrency(totalDebtOwed, currency)}${overdueDebtsCount > 0 ? ` (${overdueDebtsCount} متأخرة)` : ''}. سداد الدين الأصغر أو المتأخر أولاً يحرر تدفقك النقدي.`,
      tag: overdueDebtsCount > 0 ? 'عاجل' : 'ديون',
      difficulty: 'متوسط',
      priority: overdueDebtsCount > 0 ? 'high' : 'medium',
      estimatedMonthlySaving: 0,
      estimatedAnnualSaving: 0,
      scoreBoostEstimate: currentRaw.hasActivity ? 4 : 0,
      categoryIcon: 'HandCoins',
      categoryColor: '#f43f5e',
      steps: ['ابدأ بتسوية الديون ذات تاريخ الاستحقاق الأقرب.', 'وجّه أي فائض شهري أو توفير إضافي لتسريع الإغلاق.'],
      action: { type: 'navigate', label: 'إدارة الديون', route: '/debts' },
    });
  }

  // Sort tips: non-onboarding first, high priority first, highest monthly saving first
  const priorityRank: Record<TipPriority, number> = { high: 0, medium: 1, low: 2 };
  instantTips.sort((a, b) => {
    if (Boolean(a.isOnboardingStep) !== Boolean(b.isOnboardingStep)) {
      return a.isOnboardingStep ? 1 : -1;
    }
    if (priorityRank[a.priority] !== priorityRank[b.priority]) {
      return priorityRank[a.priority] - priorityRank[b.priority];
    }
    return b.estimatedMonthlySaving - a.estimatedMonthlySaving;
  });

  // Compute unique non-overlapping potential monthly saving (exclude overlapping behavioral tips)
  const categoryTipIds = new Set(['overrun', 'warn', 'cut-want', 'cut-need']);
  const totalPotentialMonthlySaving = round3(
    instantTips
      .filter((t) => categoryTipIds.has(t.id.split('-').slice(0, t.id.startsWith('cut-') ? 2 : 1).join('-')))
      .reduce((s, t) => s + t.estimatedMonthlySaving, 0) ||
      instantTips.slice(0, 3).reduce((s, t) => s + t.estimatedMonthlySaving, 0)
  );

  // Simulator targets: dynamically top 4 adjustable spending categories (wants first, then needs)
  const adjustableCats = currentRaw.breakdownItems.filter(
    (it) => it.id !== '__uncategorized__' && it.type !== 'saving' && it.value > 0
  );
  const wantSorted = adjustableCats.filter((it) => it.type === 'want');
  const needSorted = adjustableCats.filter((it) => it.type === 'need');
  const selectedForSim = [...wantSorted.slice(0, 2), ...needSorted.slice(0, 2)];
  for (const extra of adjustableCats) {
    if (selectedForSim.length >= 4) break;
    if (!selectedForSim.some((s) => s.id === extra.id)) selectedForSim.push(extra);
  }
  const simulatorTargets: SimulatorCategoryTarget[] = selectedForSim.map((it) => ({
    categoryId: it.id,
    name: it.name,
    icon: it.icon,
    color: it.color,
    type: it.type,
    currentSpend: it.value,
    currentBudgetCap: it.budgetLimit,
    sharePercent: round1(it.percent),
    recommendedCutPercent: it.type === 'want' ? 20 : 10,
  }));

  // Strengths & Vulnerabilities
  const strengths: SmartHealthInsightItem[] = [];
  const vulnerabilities: SmartHealthInsightItem[] = [];

  for (const dim of currentEval.dimensions) {
    if (!dim.hasData) continue;
    if (dim.status === 'excellent' || dim.status === 'good') {
      strengths.push({
        id: `str-${dim.id}`,
        title: dim.title,
        detail: dim.summary,
        metric: `${dim.score}/${dim.maxScore}`,
      });
    } else if (dim.status === 'warning' || dim.status === 'critical') {
      vulnerabilities.push({
        id: `vul-${dim.id}`,
        title: dim.title,
        detail: dim.summary,
        metric: `${dim.score}/${dim.maxScore}`,
      });
    }
  }

  if (strengths.length === 0 && liquidReserve > 0) {
    strengths.push({
      id: 'str-liquidity',
      title: 'وجود سيولة متاحة',
      detail: `لديك رصيد إجمالي ${formatCurrency(liquidReserve, currency)} يشكل نقطة انطلاق جيدة.`,
    });
  }
  if (vulnerabilities.length === 0 && currentRaw.hasActivity) {
    const lowest = [...currentEval.dimensions]
      .filter((d) => d.hasData)
      .sort((a, b) => a.percent - b.percent)[0];
    if (lowest && lowest.percent < 90) {
      vulnerabilities.push({
        id: `vul-low-${lowest.id}`,
        title: `أكبر فرصة تحسين: ${lowest.title}`,
        detail: lowest.detail,
        metric: `${lowest.percent}%`,
      });
    }
  }

  // Data completeness
  const completenessItems: DataCompletenessItem[] = [
    { id: 'income', label: 'الدخل الشهري', done: currentRaw.income > 0, route: '/income', actionType: 'navigate' },
    { id: 'expenses', label: 'المصاريف المسجلة', done: consumptionTxCount > 0, actionType: 'open_add_expense' },
    { id: 'budget', label: 'سقف الميزانية', done: currentRaw.budgetLimit > 0, route: '/budget', actionType: 'navigate' },
    { id: 'accounts', label: 'أرصدة الحسابات', done: accounts.length > 0 && liquidReserve > 0, route: '/settings', actionType: 'navigate' },
    { id: 'goals', label: 'أهداف الادخار', done: validGoals.length > 0, route: '/savings', actionType: 'navigate' },
  ];
  const completedCount = completenessItems.filter((i) => i.done).length;
  const completenessPercent = Math.round((completedCount / completenessItems.length) * 100);

  // Executive summary text
  const netSavings = round3(currentRaw.income - currentRaw.consumption);
  const savingsRate = currentRaw.income > 0 ? round1((netSavings / currentRaw.income) * 100) : null;
  let summary = '';
  if (!currentRaw.hasActivity) {
    summary = `تقييم أولي مبني على أرصدتك الحالية (${formatCurrency(liquidReserve, currency)}) وأهدافك وديونك. سجّل دخلك ومصاريفك لتفعيل التقييم الشامل من 100 نقطة.`;
  } else if (currentRaw.income === 0) {
    summary = `سجلت مصاريف بقيمة ${formatCurrency(currentRaw.consumption, currency)} دون دخل مسجل بعد. أضف مصدر دخلك لحساب معدل الادخار وتوازن 50/30/20 بدقة.`;
  } else if (currentEval.score >= 85) {
    summary = `أداء مالي متميز بدرجة ${currentEval.score}/100 ومعدل ادخار ${savingsRate}%. حافظ على وتيرتك الحالية ووجّه الفائض لتعزيز أهدافك بعيدة المدى.`;
  } else if (currentEval.score >= 70) {
    summary = `وضعك المالي مستقر بدرجة ${currentEval.score}/100.${totalPotentialMonthlySaving > 0 ? ` تطبيق نصائح التوفير الفورية يمكن أن يضيف نحو ${formatCurrency(totalPotentialMonthlySaving, currency)} شهرياً.` : ''}`;
  } else if (currentEval.score >= 55) {
    summary = `مؤشرك متوازن نسبياً (${currentEval.score}/100). التركيز على ضبط أعلى فئتين صرف ورفع صندوق الطوارئ سيمنحك قفزة سريعة نحو المستوى الجيد جداً.`;
  } else {
    summary = `مؤشرك الحالي (${currentEval.score}/100) يشير إلى ضغط مالي يحتاج خطة فورية. ابدأ بالنصائح ذات الأولوية العالية أدناه لاستعادة التوازن.`;
  }

  const baseForShare = currentRaw.income > 0 ? currentRaw.income : currentRaw.consumption;

  return {
    monthKey: selectedMonth,
    monthLabel: format(anchorDate, 'MMMM yyyy', { locale: ar }),
    rangeLabel: `${format(currentRaw.start, 'yyyy/MM/dd')} - ${format(currentRaw.end, 'yyyy/MM/dd')}`,
    isCurrentMonth: currentRaw.isCurrentMonth,
    elapsedDays: currentRaw.elapsedDays,
    daysInMonth: currentRaw.daysInMonth,
    score: currentEval.score,
    previousScore,
    scoreDelta,
    grade: gradeMeta.grade,
    gradeMeta,
    summary,
    isPreliminary: currentEval.isPreliminary,
    hasActivity: currentRaw.hasActivity,
    dimensions: currentEval.dimensions,
    radarData: currentEval.dimensions.map((d) => ({
      subject: d.shortTitle,
      score: d.hasData ? d.percent : 0,
      fullMark: 100,
    })),
    historicalTrend,
    strengths,
    vulnerabilities,
    instantTips,
    totalPotentialMonthlySaving,
    totalPotentialAnnualSaving: round3(totalPotentialMonthlySaving * 12),
    simulatorTargets,
    dataCompleteness: {
      percent: completenessPercent,
      completedCount,
      totalCount: completenessItems.length,
      items: completenessItems,
    },
    metrics: {
      totalIncome: currentRaw.income,
      totalConsumption: currentRaw.consumption,
      dedicatedSavings: currentRaw.dedicatedSavings,
      netSavings,
      savingsRate,
      liquidReserve,
      monthlyBurnBaseline,
      isBurnEstimatedFromDaily,
      emergencyMonths: round1(emergencyMonths),
      budgetLimit: currentRaw.budgetLimit,
      budgetUsagePercent:
        currentRaw.budgetLimit > 0 ? round1((currentRaw.consumption / currentRaw.budgetLimit) * 100) : null,
      exceededBudgetsCount: currentRaw.exceededBudgetsCount,
      warningBudgetsCount: currentRaw.warningBudgetsCount,
      needsAmount: currentRaw.needsAmount,
      wantsAmount: currentRaw.wantsAmount,
      needsPercent: baseForShare > 0 ? round1((currentRaw.needsAmount / baseForShare) * 100) : 0,
      wantsPercent: baseForShare > 0 ? round1((currentRaw.wantsAmount / baseForShare) * 100) : 0,
      totalDebtOwed,
      overdueDebtsCount,
      monthlyCommitments,
      activeGoalsCount: validGoals.length,
      goalsOverallPercent: round1(goalsOverallPercent),
      monthlyGoalTarget,
      microSpendCount,
      microSpendTotal: round3(microSpendTotal),
      weekendSharePercent,
      expenseCount: consumptionTxCount,
    },
    _coreSnapshot: currentSnapshot,
  };
}

export function simulateQuickHealth(
  input: QuickEstimateInput,
  currency: string = 'TND'
): QuickEstimateResult {
  const income = Math.max(0, Number(input.monthlyIncome) || 0);
  const expense = Math.max(0, Number(input.monthlyExpense) || 0);
  const liquid = Math.max(0, Number(input.liquidSavings) || 0);
  const debt = Math.max(0, Number(input.totalDebt) || 0);

  const snap: CoreScoreSnapshot = {
    income,
    consumption: expense,
    dedicatedSavings: Math.max(0, income - expense) * 0.5,
    needsAmount: expense * 0.65,
    wantsAmount: expense * 0.35,
    budgetLimit: income > 0 ? income * 0.85 : expense,
    hasCategoryBudgets: false,
    exceededBudgetsCount: income > 0 && expense > income * 0.85 ? 1 : 0,
    warningBudgetsCount: 0,
    elapsedRatio: 1,
    isCurrentMonth: false,
    liquidReserve: liquid,
    monthlyBurnBaseline: expense > 0 ? expense : Math.max(500, income * 0.7),
    isBurnEstimatedFromDaily: expense === 0,
    totalDebtOwed: debt,
    overdueDebtsCount: 0,
    monthlyCommitments: 0,
    goalsCount: liquid > 0 ? 1 : 0,
    goalsOverallPercent: expense > 0 ? clamp((liquid / (expense * 3)) * 100, 0, 100) : 0,
    completedGoalsCount: 0,
    monthlyGoalTarget: income * 0.15,
    hasActivity: income > 0 || expense > 0,
    currency,
  };

  const res = evaluateCoreHealthScore(snap);
  const gradeMeta = getGradeMeta(res.score);
  const netSavings = round3(income - expense);
  const savingsRate = income > 0 ? round1((netSavings / income) * 100) : 0;
  const burn = snap.monthlyBurnBaseline;
  const emergencyMonths = burn > 0 ? round1(liquid / burn) : 0;
  const debtToIncomeMonths = income > 0 ? round1(debt / income) : 0;

  const notes: string[] = [];
  if (savingsRate >= 20) notes.push(`معدل ادخار تقديري ممتاز (${savingsRate}%).`);
  else if (savingsRate > 0) notes.push(`حاول رفع الادخار من ${savingsRate}% إلى 20% (${formatCurrency(income * 0.2, currency)} شهرياً).`);
  else notes.push('المصاريف تساوي أو تتجاوز الدخل — ابدأ بخفض 10–15% من النفقات المرنة.');

  if (emergencyMonths >= 3) notes.push(`صندوق الطوارئ يغطي ${emergencyMonths} شهر (ضمن النطاق الآمن).`);
  else notes.push(`احتياطي الطوارئ (${emergencyMonths} شهر) دون 3 أشهر؛ الهدف المقترح ${formatCurrency(burn * 3, currency)}.`);

  if (debt > 0) notes.push(`الديون تعادل نحو ${debtToIncomeMonths} شهر من دخلك.`);

  return {
    score: res.score,
    grade: gradeMeta.grade,
    gradeMeta,
    netSavings,
    savingsRate,
    emergencyMonths,
    debtToIncomeMonths,
    notes,
  };
}
