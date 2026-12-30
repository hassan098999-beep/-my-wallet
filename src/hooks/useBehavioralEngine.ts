import { useMemo } from 'react';
import { useAppContext } from '../store/AppContext';
import { Expense, Category } from '../types';
import { startOfDay, subDays, startOfWeek, endOfWeek, subWeeks, startOfMonth } from 'date-fns';
import { safeParseISO } from '../utils';

export interface BehavioralInsight {
  id: string;
  title: string;
  description: string;
  type: 'pattern' | 'warning' | 'positive' | 'prediction';
  impact?: string;
}

export const useBehavioralEngine = () => {
  const { expenses, dailyBudget, rollingBudgetEnabled, categories, income } = useAppContext();

  const insights = useMemo(() => {
    // Default high-quality Tunisian financial advisor tips when there is no data
    const defaultInsights: BehavioralInsight[] = [
      {
        id: 'childbirth-saving',
        title: 'شراء الكوش وحليب الرضيع 👶',
        description: 'اقتناء حفاظات الرضع والمستلزمات الأساسية بالعلب الكبيرة ومن مغازات الجملة أو الصيدليات المركزية يوفر ما بين 15% إلى 20% شهرياً.',
        type: 'positive',
        impact: 'توفير مقدر بـ 30 د.ت شهرياً.'
      },
      {
        id: 'weekly-market',
        title: 'قانون قفة السوق الأسبوعي 🛒',
        description: 'التسوق الأسبوعي المخطط له من الأسواق الشعبية للخضراء واللحوم أفضل بكثير من الشراء الفردي اليومي من المغازات الكبرى.',
        type: 'pattern',
        impact: 'تخفيض تكلفة القفة بنسبة 35%.'
      },
      {
        id: 'steg-optimization',
        title: 'ترشيد استهلاك طاقة الستاغ (STEG) ⚡',
        description: 'مراقبة استهلاك الكهرباء وتسجيل قراءة العداد بانتظام يضمن بقاء استهلاكك في شريحة الدعم الاقتصادية وتجنب فاتورة STEG المرتفعة.',
        type: 'warning',
        impact: 'تفادي الفواتير التقديرية المفاجئة.'
      }
    ];

    try {
      const list: BehavioralInsight[] = [];
      const safeExpenses = Array.isArray(expenses) ? expenses : [];
      const safeCategories = Array.isArray(categories) ? categories : [];
      const safeDailyBudget = Number(dailyBudget) || 0;
      const toAmt = (val: unknown) => {
        const n = Number(val);
        return Number.isFinite(n) ? n : 0;
      };

      const validExpenses = safeExpenses.filter((e) => e && !e.isTransfer);
      if (validExpenses.length === 0) return defaultInsights;

      // 1. Time-based analysis
      const timeSlots = {
        morning: 0,   // 5am - 12pm
        afternoon: 0, // 12pm - 6pm
        evening: 0,   // 6pm - 10pm
        night: 0      // 10pm - 5am
      };

      validExpenses.forEach((e) => {
        const amt = toAmt(e.amount);
        const rawTime = e.createdAt || e.date;
        const parsedTime = rawTime ? new Date(rawTime) : new Date();
        const hour = Number.isNaN(parsedTime.getTime()) ? 12 : parsedTime.getHours();
        if (hour >= 5 && hour < 12) timeSlots.morning += amt;
        else if (hour >= 12 && hour < 18) timeSlots.afternoon += amt;
        else if (hour >= 18 && hour < 22) timeSlots.evening += amt;
        else timeSlots.night += amt;
      });

      const maxTime = Object.entries(timeSlots).reduce((a, b) => (a[1] > b[1] ? a : b));
      const timeLabels: Record<string, string> = {
        morning: 'الصباح',
        afternoon: 'الظهيرة',
        evening: 'المساء',
        night: 'الليل'
      };

      if (maxTime[1] > 0) {
        list.push({
          id: 'time-pattern',
          title: `نمط الإنفاق الزمني`,
          description: `أنت تنفق معظم أموالك في فترة ${timeLabels[maxTime[0]]}.`,
          type: 'pattern'
        });
      }

      // 2. Category Projections (Real Cost Awareness)
      const now = new Date();
      const nowMs = now.getTime();
      const categoryTotals: Record<string, number> = {};
      const last30DaysMs = subDays(now, 30).getTime();
      const inRange = (dateStr: string, startMs: number, endMs: number) => {
        const ts = safeParseISO(dateStr).getTime();
        return Number.isFinite(ts) && ts >= startMs && ts <= endMs;
      };

      validExpenses
        .filter((e) => e.categoryId && inRange(e.date, last30DaysMs, nowMs))
        .forEach((e) => {
          categoryTotals[e.categoryId] = (categoryTotals[e.categoryId] || 0) + toAmt(e.amount);
        });

      Object.entries(categoryTotals).forEach(([catId, total]) => {
        if (total > 50) {
          const category = safeCategories.find((c) => c.id === catId);
          if (category) {
            list.push({
              id: `cost-awareness-${catId}`,
              title: `تكلفة حقيقية: ${category.name}`,
              description: `أنت تنفق حوالي ${total.toFixed(1)} TND شهرياً على ${category.name}.`,
              type: 'warning',
              impact:
                safeDailyBudget * 30 > 0
                  ? `هذا يمثل ${((total / (safeDailyBudget * 30)) * 100).toFixed(1)}% من ميزانيتك الشهرية.`
                  : `هذا يمثل ${total.toFixed(1)} TND من نفقاتك الشهرية.`
            });
          }
        }
      });

      // 3. Trend Prediction
      const thisWeekStartMs = startOfWeek(now).getTime();
      const lastWeekStartMs = startOfWeek(subWeeks(now, 1)).getTime();
      const lastWeekEndMs = endOfWeek(subWeeks(now, 1)).getTime();
      const thisWeek = validExpenses
        .filter((e) => inRange(e.date, thisWeekStartMs, nowMs))
        .reduce((sum, e) => sum + toAmt(e.amount), 0);
      const lastWeek = validExpenses
        .filter((e) => inRange(e.date, lastWeekStartMs, lastWeekEndMs))
        .reduce((sum, e) => sum + toAmt(e.amount), 0);

      if (thisWeek > lastWeek && lastWeek > 0) {
        const diff = ((thisWeek - lastWeek) / lastWeek) * 100;
        list.push({
          id: 'trend-warning',
          title: `تحذير الاتجاه`,
          description: `إنفاقك هذا الأسبوع أعلى بنسبة ${diff.toFixed(0)}% من الأسبوع الماضي.`,
          type: 'warning'
        });
      }

      // 4. Uncategorized / 'Other' Category Alert
      const otherCategory = safeCategories.find(
        (c) => c.name === 'أخرى' || c.name === 'اخرى' || c.name === 'Other'
      );
      if (otherCategory) {
        const otherTotal = validExpenses
          .filter((e) => e.categoryId === otherCategory.id && inRange(e.date, last30DaysMs, nowMs))
          .reduce((sum, e) => sum + toAmt(e.amount), 0);

        if (otherTotal > safeDailyBudget * 30 * 0.1) {
          list.push({
            id: 'uncategorized-warning',
            title: 'مصاريف غير مصنفة',
            description: `لقد أنفقت ${otherTotal.toFixed(1)} في فئة "أخرى" مؤخراً.`,
            type: 'warning',
            impact: 'نقترح إنشاء فئات جديدة لتتبع هذه المصاريف بدقة أكبر.'
          });
        }
      }

      // 5. Large Single Expense Alert
      const last7DaysMs = subDays(now, 7).getTime();
      const recentExpenses = validExpenses.filter((e) => inRange(e.date, last7DaysMs, nowMs));
      if (recentExpenses.length > 0) {
        const largestExpense = recentExpenses.reduce(
          (max, e) => (toAmt(e.amount) > toAmt(max.amount) ? e : max),
          recentExpenses[0]
        );
        const largestAmt = toAmt(largestExpense.amount);
        if (largestAmt > safeDailyBudget * 30 * 0.2) {
          const catName =
            safeCategories.find((c) => c.id === largestExpense.categoryId)?.name || 'غير معروف';
          list.push({
            id: 'large-expense-warning',
            title: 'مصروف كبير مؤخراً',
            description: `قمت بصرف مبلغ كبير (${largestAmt.toFixed(1)}) على ${catName}.`,
            type: 'warning',
            impact: 'تأكد من أن هذا المصروف الاستثنائي لا يؤثر على ميزانيتك لبقية الشهر.'
          });
        }
      }

      return list;
    } catch {
      return defaultInsights;
    }
  }, [expenses, categories, dailyBudget]);

  const rollingBudget = useMemo(() => {
    const safeDailyBudget = Number(dailyBudget) || 0;
    if (!rollingBudgetEnabled) return safeDailyBudget;

    try {
      const safeExpenses = Array.isArray(expenses) ? expenses : [];
      const today = startOfDay(new Date());
      const monthStart = startOfMonth(new Date());

      let minActivityTs = Infinity;
      for (const e of safeExpenses) {
        if (!e || e.isTransfer || !e.date) continue;
        const ts = safeParseISO(e.date).getTime();
        if (Number.isFinite(ts) && ts < minActivityTs) minActivityTs = ts;
      }
      for (const i of income || []) {
        if (!i || i.isTransfer || !i.date) continue;
        const ts = safeParseISO(i.date).getTime();
        if (Number.isFinite(ts) && ts < minActivityTs) minActivityTs = ts;
      }
      const firstActivityDate = Number.isFinite(minActivityTs)
        ? startOfDay(new Date(minActivityTs))
        : today;

      const accumulationStartDate = new Date(
        Math.max(monthStart.getTime(), firstActivityDate.getTime())
      );

      const daysPassed = Math.max(
        0,
        Math.floor((today.getTime() - accumulationStartDate.getTime()) / (1000 * 60 * 60 * 24)) + 1
      );
      const totalBudgetSoFar = safeDailyBudget * daysPassed;

      const yesterday = subDays(today, 1);
      const accStartMs = accumulationStartDate.getTime();
      const yesterdayMs = yesterday.getTime();
      let totalSpentThisMonth = 0;
      if (accStartMs <= yesterdayMs) {
        totalSpentThisMonth = safeExpenses
          .filter((e) => {
            if (!e || e.isTransfer) return false;
            const ts = safeParseISO(e.date).getTime();
            return Number.isFinite(ts) && ts >= accStartMs && ts <= yesterdayMs;
          })
          .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
      }

      return Math.max(0, totalBudgetSoFar - totalSpentThisMonth);
    } catch {
      return safeDailyBudget;
    }
  }, [expenses, income, dailyBudget, rollingBudgetEnabled]);

  return { insights, rollingBudget };
};
