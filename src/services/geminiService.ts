import { GoogleGenAI, Type } from "@google/genai";
import { 
  Expense, 
  Income, 
  Budget, 
  Goal, 
  Account, 
  FinancialAdvice, 
  FinancialForecast, 
  Category, 
  SmartSavingChallenge,
  FinancialHealthAssessment,
  AISavingPlan,
  AISavingsTip,
  AISpendingHabitsReport,
  AITopCategorySavingTip,
  HabitsTimeframe
} from "../types";
import { safeStorage } from "../utils";
import { computeSpendingHabits, buildHabitsContextSummary } from "../utils/spendingHabits";

export const MODEL_NAME = "gemini-flash-latest";

export const getActiveModelName = (): string => {
  try {
    const raw = safeStorage.getItem('masarifi_ai_discovered_models_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && typeof parsed[0] === 'string' && parsed[0].trim()) {
        return parsed[0].trim();
      }
    }
  } catch {
    // ignore storage errors
  }
  return MODEL_NAME;
};

export const getApiKey = () => {
  if (typeof window !== 'undefined') {
    return safeStorage.getItem('gemini_api_key') || 
           (window as any).__GEMINI_API_KEY__ || 
           (typeof process !== 'undefined' && process.env?.GEMINI_API_KEY) || 
           (typeof process !== 'undefined' && process.env?.API_KEY) || 
           (import.meta as any).env?.VITE_GEMINI_API_KEY || '';
  }
  return (typeof process !== 'undefined' && (process.env?.GEMINI_API_KEY || process.env?.API_KEY)) || '';
};

export const getFinancialAdvice = async (
  expenses: Expense[],
  income: Income[],
  budget: Budget | null,
  goals: Goal[],
  accounts: Account[],
  currency: string,
  dailyBudget: number,
  todaySpending: number
): Promise<FinancialAdvice[]> => {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error('Gemini API key is missing');
  const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 22000, retryOptions: { attempts: 1 } } });

  try {
    const response = await ai.models.generateContent({
      model: getActiveModelName(),
      contents: `
        بصفتك مستشاراً مالياً ذكياً وخبيراً في الاقتصاد التونسي ومتخصصاً في مساعدة عائلة تونسية شابة تتكون من (أب وأم وطفل رضيع)، قم بتحليل البيانات المالية التالية وقدم 3 إلى 4 نصائح عملية ومخصصة لهذه العائلة التونسية.
        العملة المستخدمة: الدينار التونسي (TND) - تذكر أن 1 دينار = 1000 مليم (المليمات مهمة جداً في تونس).
        ركز على توازن ميزانية الرضيع (حفاظات، حليب، طبيب أطفال)، ترشيد قفة العائلة، فواتير الستاغ (STEG)، والصحة.
        
        البيانات:
        - المصاريف الأخيرة: ${JSON.stringify(expenses.filter(e => !e.isTransfer).slice(0, 30))}
        - الدخل الأخير: ${JSON.stringify(income.filter(i => !i.isTransfer).slice(0, 10))}
        - الميزانية الشهرية: ${JSON.stringify(budget)}
        - الميزانية اليومية المحددة: ${dailyBudget} TND
        - صرف اليوم حتى الآن: ${todaySpending} TND
        - الأهداف المالية: ${JSON.stringify(goals)}
        - الحسابات: ${JSON.stringify(accounts)}
        
        يجب أن تكون النصائح باللغة العربية، مشجعة، وعملية، وتأخذ بعين الاعتبار أن المبالغ تحتوي على 3 أرقام بعد الفاصلة (المليمات).
      `,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: "عنوان النصيحة" },
              advice: { type: Type.STRING, description: "تفاصيل النصيحة" },
              actionItem: { type: Type.STRING, description: "خطوة عملية للقيام بها" },
              priority: { type: Type.STRING, enum: ["low", "medium", "high"], description: "أولوية النصيحة" }
            },
            required: ["title", "advice", "actionItem", "priority"]
          }
        }
      }
    });

    return JSON.parse(response.text || "[]");
  } catch (error: any) {
    const isQuotaError = error?.message?.includes('429') || error?.message?.includes('RESOURCE_EXHAUSTED');
    if (isQuotaError || error) {
      console.warn("Gemini API Error or Quota Exceeded. Using smart fallback advice.");
      return [
        {
          title: "ترشيد قفة الأسبوع والمصاريف الاستهلاكية",
          advice: "مراجعة مشتريات السوق الأسبوعي والاعتماد على العبوات الكبيرة ومحلات الجملة يوفر ما يصل إلى 15% من نفقات الطعام.",
          actionItem: "حدد قائمة مشتريات محكمة والتزم بها قبل الذهاب للسوق",
          priority: "high"
        },
        {
          title: "صندوق أمان وطوارئ للرضيع",
          advice: "نفقات الأطفال الرضع متغيرة وتحتاج هامش أمان نقدي غير متوقع (زيارات طبيب الأطفال، صيدلية، لقاحات).",
          actionItem: "خصص 50 د.ت شهرياً كوديعة طوارئ مخصصة للطفل",
          priority: "high"
        },
        {
          title: "مراقبة استهلاك الطاقة والستاغ (STEG)",
          advice: "الفواتير التقديرية للكهرباء قد تفاجئ الميزانية إذا لم يتم الترشيد وتسجيل العداد بانتظام.",
          actionItem: "سجل قراءة العداد شهرياً في تطبيق الستاغ",
          priority: "medium"
        }
      ];
    }
    console.error("Failed to get financial advice:", error);
    throw error;
  }
};

export const getFinancialForecast = async (
  expenses: Expense[],
  income: Income[],
  accounts: Account[],
  currency: string
): Promise<FinancialForecast[]> => {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error('Gemini API key is missing');
  const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 22000, retryOptions: { attempts: 1 } } });

  try {
    const response = await ai.models.generateContent({
      model: getActiveModelName(),
      contents: `
        بصفتك خبيراً في التنبؤ المالي بالسوق التونسي، قم بتحليل البيانات التاريخية وتوقع الرصيد الإجمالي للأشهر الثلاثة القادمة بالدينار التونسي (TND).
        العملة المستخدمة: TND (1 دينار = 1000 مليم).
        الرصيد الحالي: ${accounts.reduce((sum, a) => sum + a.balance, 0)}
        
        البيانات التاريخية:
        - المصاريف: ${JSON.stringify(expenses.filter(e => !e.isTransfer).slice(0, 50))}
        - الدخل: ${JSON.stringify(income.filter(i => !i.isTransfer).slice(0, 20))}
        
        يجب أن يكون التنبؤ واقعياً بناءً على أنماط الإنفاق والدخل، مع مراعاة دقة المليمات (3 أرقام بعد الفاصلة).
      `,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              month: { type: Type.STRING, description: "الشهر (مثلاً: 2025-05)" },
              predictedBalance: { type: Type.NUMBER, description: "الرصيد المتوقع في نهاية الشهر" },
              confidence: { type: Type.NUMBER, description: "مستوى الثقة في التوقع (0-1)" },
              reasoning: { type: Type.STRING, description: "سبب هذا التوقع باللغة العربية" }
            },
            required: ["month", "predictedBalance", "confidence", "reasoning"]
          }
        }
      }
    });

    return JSON.parse(response.text || "[]");
  } catch (error: any) {
    console.warn("Gemini API Error or Quota Exceeded. Using smart algorithmic forecast.");
    const currentBalance = accounts.reduce((sum, a) => sum + a.balance, 0);
    const nonTransferIncome = income.filter(i => !i.isTransfer);
    const nonTransferExpenses = expenses.filter(e => !e.isTransfer);
    const avgIncome = nonTransferIncome.length > 0 ? nonTransferIncome.reduce((sum, i) => sum + i.amount, 0) / Math.max(1, nonTransferIncome.length) : 0;
    const avgExpense = nonTransferExpenses.length > 0 ? nonTransferExpenses.reduce((sum, e) => sum + e.amount, 0) / Math.max(1, nonTransferExpenses.length) : 0;
    const monthlyNet = Math.max(-100, avgIncome - avgExpense);
    
    const fallbackForecast: FinancialForecast[] = [];
    const now = new Date();
    for (let i = 1; i <= 3; i++) {
      const date = new Date(now.getFullYear(), now.getMonth() + i, 1);
      fallbackForecast.push({
        month: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`,
        predictedBalance: Math.max(0, currentBalance + (monthlyNet * i)),
        confidence: 0.75,
        reasoning: `توقع استقراري مبني على متوسط التدفقات الصافية (${monthlyNet.toFixed(3)} د.ت شهرياً) مع مراعاة نمط الصرف المنتظم.`
      });
    }
    return fallbackForecast;
  }
};

export const calculateFinancialHealth = async (
  expenses: Expense[],
  income: Income[],
  budget: Budget | null,
  goals: Goal[],
  accounts: Account[],
  categories: Category[],
  currency: string
): Promise<FinancialHealthAssessment> => {
  const totalBalance = accounts.reduce((sum, a) => sum + a.balance, 0);
  const nonTransferIncome = income.filter(i => !i.isTransfer);
  const nonTransferExpenses = expenses.filter(e => !e.isTransfer);
  const totalIncome = nonTransferIncome.reduce((sum, i) => sum + i.amount, 0);
  const totalExpenses = nonTransferExpenses.reduce((sum, e) => sum + e.amount, 0);
  const budgetAmount = budget?.amount || (totalIncome > 0 ? totalIncome * 0.9 : 1000);
  
  // Calculate local empirical baseline
  const savingsRate = totalIncome > 0 ? Math.max(0, Math.round(((totalIncome - totalExpenses) / totalIncome) * 100)) : 10;
  const budgetDiscipline = budgetAmount > 0 ? Math.min(100, Math.max(0, Math.round(100 - ((totalExpenses - budgetAmount) / budgetAmount) * 100))) : 80;
  const avgMonthlyExpense = totalExpenses > 0 ? totalExpenses : 800;
  const emergencyMonths = avgMonthlyExpense > 0 ? Number((totalBalance / avgMonthlyExpense).toFixed(1)) : 1;

  const apiKey = getApiKey();
  if (!apiKey) {
    return buildFallbackHealthAssessment(savingsRate, budgetDiscipline, emergencyMonths, totalBalance, totalExpenses, budgetAmount);
  }

  const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 22000, retryOptions: { attempts: 1 } } });

  try {
    const response = await ai.models.generateContent({
      model: getActiveModelName(),
      contents: `
        بصفتك كبير المستشارين الماليين ومدقق العافية المالية في تونس، قم بإجراء تقييم دقيق وشامل للصحة المالية (Financial Health Audit) لعائلة تونسية شابة.
        العملة: TND (الدينار التونسي = 1000 مليم).
        
        الأرقام المالية:
        - الرصيد الإجمالي في كل الحسابات: ${totalBalance.toFixed(3)} TND
        - إجمالي الدخل المسجل: ${totalIncome.toFixed(3)} TND
        - إجمالي المصاريف المسجلة: ${totalExpenses.toFixed(3)} TND
        - الميزانية المحددة: ${budgetAmount.toFixed(3)} TND
        - الأهداف والادخارات: ${JSON.stringify(goals)}
        - تفاصيل المصاريف الأخيرة: ${JSON.stringify(expenses.filter(e => !e.isTransfer).slice(0, 40))}
        
        احسب درجة العافية المالية من 0 إلى 100، وحدد نقاط القوة، المخاطر المحدقة، وخطة عمل عملية فورية للتنفيذ.
      `,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.INTEGER, description: "الدرجة الكلية من 0 إلى 100" },
            grade: { type: Type.STRING, enum: ["ممتاز", "جيد جداً", "متوسط", "يحتاج تحسين", "حرج"] },
            summary: { type: Type.STRING, description: "ملخص تحليلي احترافي ومشجع للوضع المالي" },
            metrics: {
              type: Type.OBJECT,
              properties: {
                savingsRatePercent: { type: Type.NUMBER, description: "نسبة الادخار من الدخل" },
                budgetDisciplinePercent: { type: Type.NUMBER, description: "نسبة الالتزام بالميزانية" },
                emergencyFundMonths: { type: Type.NUMBER, description: "صندوق الطوارئ يغطي كم شهر من النفقات" },
                needsVsWantsRatio: { type: Type.STRING, description: "نسبة الضروريات إلى الكماليات مثل 70/30" }
              },
              required: ["savingsRatePercent", "budgetDisciplinePercent", "emergencyFundMonths", "needsVsWantsRatio"]
            },
            strengths: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "أهم 2-3 نقاط قوة مالية"
            },
            vulnerabilities: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "أهم 2-3 نقاط ضعف أو تسرب مالي"
            },
            actionPlan: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING, description: "عنوان الإجراء العملي" },
                  impact: { type: Type.STRING, description: "الأثر المالي المتوقع مثل توفير 50 د.ت شهرياً" },
                  actionType: { type: Type.STRING, enum: ["budget", "goal", "expense_cut", "general"] },
                  categoryTarget: { type: Type.STRING, description: "الفئة المستهدفة إن وجدت" },
                  amount: { type: Type.NUMBER, description: "المبلغ المقترح إن وجد" }
                },
                required: ["title", "impact", "actionType"]
              }
            }
          },
          required: ["score", "grade", "summary", "metrics", "strengths", "vulnerabilities", "actionPlan"]
        }
      }
    });

    return JSON.parse(response.text || "{}");
  } catch (error) {
    console.warn("AI Health calculation fallback used.", error);
    return buildFallbackHealthAssessment(savingsRate, budgetDiscipline, emergencyMonths, totalBalance, totalExpenses, budgetAmount);
  }
};

const buildFallbackHealthAssessment = (
  savingsRate: number,
  budgetDiscipline: number,
  emergencyMonths: number,
  totalBalance: number,
  totalExpenses: number,
  budgetAmount: number
): FinancialHealthAssessment => {
  let score = 72;
  if (savingsRate > 20 && budgetDiscipline > 80 && emergencyMonths >= 3) score = 88;
  else if (savingsRate < 5 || budgetDiscipline < 50) score = 58;

  let grade: FinancialHealthAssessment['grade'] = 'متوسط';
  if (score >= 85) grade = 'ممتاز';
  else if (score >= 75) grade = 'جيد جداً';
  else if (score >= 60) grade = 'متوسط';
  else if (score >= 45) grade = 'يحتاج تحسين';
  else grade = 'حرج';

  return {
    score,
    grade,
    summary: `وضعك المالي مستقر إجمالاً مع قدرة جيدة على تغطية النفقات الأساسية. التركيز على بناء صندوق طوارئ يغطي 3 أشهر سيمنح عائلتك راحة بال كبرى.`,
    metrics: {
      savingsRatePercent: savingsRate,
      budgetDisciplinePercent: budgetDiscipline,
      emergencyFundMonths: emergencyMonths,
      needsVsWantsRatio: "75/25"
    },
    strengths: [
      "متابعة دورية مستمرة للمصاريف والدخل",
      "التحكم الجيد في المصاريف الأساسية للعائلة",
      "وعي مالي متنامي ورغبة في الادخار المستمر"
    ],
    vulnerabilities: [
      "صندوق الطوارئ بحاجة للتعزيز لمواجهة مصاريف الصحة المفاجئة",
      "بعض النفقات الصغيرة غير المصنفة قد تسبب تسرباً للمليمات دون انتباه"
    ],
    actionPlan: [
      {
        title: "تخصيص تحويل تلقائي للادخار أول الشهر",
        impact: "توفير مضمون لا يقل عن 10% من الراتب",
        actionType: "goal",
        amount: 80
      },
      {
        title: "وضع سقف صارم للطلبات الخارجية والكماليات",
        impact: "تقليص الهدر بما يقارب 40 د.ت شهرياً",
        actionType: "expense_cut",
        categoryTarget: "طعام خارج المنزل"
      },
      {
        title: "تفعيل تحدي التوفير الأسبوعي في التطبيق",
        impact: "تحقيق مكاسب توفير سريعة ومحفزة",
        actionType: "general"
      }
    ]
  };
};

export const generateSavingPlanAI = async (
  goalName: string,
  targetAmount: number,
  timeframeMonths: number,
  expenses: Expense[],
  income: Income[],
  categories: Category[],
  currency: string
): Promise<AISavingPlan> => {
  const apiKey = getApiKey();
  const monthlyReq = Number((targetAmount / Math.max(1, timeframeMonths)).toFixed(3));

  if (!apiKey) {
    return buildFallbackSavingPlan(goalName, targetAmount, timeframeMonths, monthlyReq);
  }

  const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 22000, retryOptions: { attempts: 1 } } });

  try {
    const response = await ai.models.generateContent({
      model: getActiveModelName(),
      contents: `
        بصفتك مهندس تخطيط مالي ذكي، صمم خطة ادخار دقيقة ومحكمة لتحقيق الهدف المالي التالي:
        - اسم الهدف: ${goalName}
        - المبلغ الإجمالي المطلوب: ${targetAmount.toFixed(3)} TND
        - المدة الزمنية المرغوبة: ${timeframeMonths} شهر
        - التوفير الشهري المطلوب: ${monthlyReq.toFixed(3)} TND
        
        بيانات المصاريف الحالية للمستخدم:
        ${JSON.stringify(expenses.filter(e => !e.isTransfer).slice(0, 40))}
        
        المطلوب:
        1. حدد الفئات التي يمكن اقتطاع المبالغ منها بدون ألم كبير على العائلة.
        2. ضع محطات مرحلية شهرية (Milestones).
        3. قدم تقييماً لمدى واقعية الخطة.
      `,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            goalName: { type: Type.STRING },
            targetAmount: { type: Type.NUMBER },
            timeframeMonths: { type: Type.INTEGER },
            monthlySavingsRequired: { type: Type.NUMBER },
            categoryReductions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.STRING, description: "الفئة المقترح تخفيضها" },
                  currentSpend: { type: Type.NUMBER, description: "الصرف الحالي التقريبي" },
                  suggestedReduction: { type: Type.NUMBER, description: "قيمة التخفيض المقترحة شهرياً" },
                  newMonthlySpend: { type: Type.NUMBER, description: "السقف الجديد المقترح" },
                  tips: { type: Type.ARRAY, items: { type: Type.STRING }, description: "نصائح عملية للتخفيض" }
                },
                required: ["category", "currentSpend", "suggestedReduction", "newMonthlySpend", "tips"]
              }
            },
            milestones: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  month: { type: Type.INTEGER, description: "رقم الشهر" },
                  projectedAccumulated: { type: Type.NUMBER, description: "المبلغ التراكمي المحقق" },
                  encouragement: { type: Type.STRING, description: "عبارة تشجيعية" }
                },
                required: ["month", "projectedAccumulated", "encouragement"]
              }
            },
            feasibilityRating: { type: Type.STRING, enum: ["عالية جداً", "ممكنة مع التزام", "صعبة تحتاج تعديل"] }
          },
          required: ["goalName", "targetAmount", "timeframeMonths", "monthlySavingsRequired", "categoryReductions", "milestones", "feasibilityRating"]
        }
      }
    });

    return JSON.parse(response.text || "{}");
  } catch (err) {
    console.warn("Using fallback saving plan", err);
    return buildFallbackSavingPlan(goalName, targetAmount, timeframeMonths, monthlyReq);
  }
};

const buildFallbackSavingPlan = (
  goalName: string,
  targetAmount: number,
  timeframeMonths: number,
  monthlyReq: number
): AISavingPlan => {
  const milestones: Array<{ month: number; projectedAccumulated: number; encouragement: string; }> = [];
  for (let m = 1; m <= timeframeMonths; m++) {
    milestones.push({
      month: m,
      projectedAccumulated: Number((monthlyReq * m).toFixed(3)),
      encouragement: m === timeframeMonths ? '🎉 الوصول للهدف بنجاح تام!' : `شهر ${m}: إنجاز ${Math.round((m / timeframeMonths) * 100)}% من الهدف.`
    });
  }

  return {
    goalName,
    targetAmount,
    timeframeMonths,
    monthlySavingsRequired: monthlyReq,
    categoryReductions: [
      {
        category: "المطاعم والوجبات السريعة",
        currentSpend: 150,
        suggestedReduction: 60,
        newMonthlySpend: 90,
        tips: ["الاعتماد على تحضير الوجبات منزلياً", "تقليل طلبات القهوة السريعة خارج المنزل"]
      },
      {
        category: "التسوق والكماليات",
        currentSpend: 120,
        suggestedReduction: 40,
        newMonthlySpend: 80,
        tips: ["تأجيل أي شراء غير ضروري لمدة 48 ساعة للتفكير", "مقارنة الأسعار والعروض الترويجية"]
      }
    ],
    milestones,
    feasibilityRating: "ممكنة مع التزام"
  };
};

export const scanReceipt = async (
  base64Image: string,
  mimeType: string
): Promise<{ 
  amount: number; 
  note: string; 
  date: string; 
  categoryRecommendation?: string;
  merchant?: string;
  items?: { name: string; price: number }[];
}> => {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error('Gemini API key is missing');
  const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 22000, retryOptions: { attempts: 1 } } });

  try {
    const response = await ai.models.generateContent({
      model: getActiveModelName(),
      contents: {
        parts: [
          {
            inlineData: {
              data: base64Image,
              mimeType: mimeType,
            },
          },
          {
            text: `
              استخرج المعلومات الكاملة بدقة من هذا الإيصال أو الفاتورة التونسية:
              - المبلغ الإجمالي بالدينار التونسي (amount) مع المليمات بدقة (مثلاً 24.850).
              - اسم المتجر أو المحل (merchant) مثل Carrefour, Monoprix, Géant, Mg, صيدلية, كشك, etc.
              - ملاحظة قصيرة واضحة (note) تلخص المشتريات.
              - التاريخ بصيغة YYYY-MM-DD (date). إذا لم يوجد تاريخ، استخدم تاريخ اليوم.
              - الفئة المقترحة (categoryRecommendation) مثل: طعام، صحة، بيبي، فواتير، تسوق، نقل.
              - قائمة الأصناف مع أسعارها إن أمكن (items).
            `,
          },
        ],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            amount: { type: Type.NUMBER, description: "المبلغ الإجمالي في الإيصال" },
            merchant: { type: Type.STRING, description: "اسم المتجر أو المؤسسة" },
            note: { type: Type.STRING, description: "وصف قصير للمشتريات" },
            date: { type: Type.STRING, description: "تاريخ الإيصال بصيغة YYYY-MM-DD" },
            categoryRecommendation: { type: Type.STRING, description: "التصنيف المقترح" },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  price: { type: Type.NUMBER }
                },
                required: ["name", "price"]
              }
            }
          },
          required: ["amount", "note", "date"]
        }
      }
    });

    return JSON.parse(response.text || "{}");
  } catch (error) {
    console.error("Receipt scan error:", error);
    throw error;
  }
};

export const getSmartSavingChallenge = async (
  expenses: Expense[],
  categories: Category[],
  budget: Budget | null,
  currency: string
): Promise<SmartSavingChallenge> => {
  const apiKey = getApiKey();
  const categoryMap = new Map<string, string>();
  categories.forEach(c => categoryMap.set(c.id, c.name));

  const simplifiedExpenses = expenses.slice(0, 50).map(e => ({
    amount: e.amount,
    category: categoryMap.get(e.categoryId) || 'أخرى',
    date: e.date,
    note: e.note || ''
  }));

  const categoryTotals: Record<string, number> = {};
  expenses.forEach(e => {
    const catName = categoryMap.get(e.categoryId) || 'أخرى';
    categoryTotals[catName] = (categoryTotals[catName] || 0) + e.amount;
  });

  if (!apiKey) {
    return buildFallbackChallenge(categoryTotals);
  }

  const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 22000, retryOptions: { attempts: 1 } } });

  try {
    const response = await ai.models.generateContent({
      model: getActiveModelName(),
      contents: `
        بصفتك مستشاراً مالياً ذكياً خبيراً في الاقتصاد التونسي ومخطط ميزانيات مبتكر، قم بتحليل نمط الإنفاق الشهري للمستخدم واقتراح "تحدي توفير ذكي ومخصص" (Smart Saving Challenge) لمساعدته على توفير المال بذكاء خلال الفترة القادمة.
        
        العملة المستخدمة: الدينار التونسي (TND) - يرجى تمثيل المبالغ بدقة مع المليمات (مثلاً: 15.000 د.ت).
        
        بيانات المستخدم الحالية:
        - الميزانية الإجمالية: ${budget ? JSON.stringify(budget) : "غير محددة"}
        - إجمالي المصاريف حسب الفئات: ${JSON.stringify(categoryTotals)}
        - آخر 50 عملية صرف بالتفصيل: ${JSON.stringify(simplifiedExpenses)}
        - جميع الفئات المتاحة: ${JSON.stringify(categories.map(c => c.name))}

        التعليمات:
        1. ابحث عن الفئة الأكثر استهلاكاً أو التي تعاني من تسرب مالي غير مبرر (مثل "أخرى"، "طعام"، "قهوة وتسلية"، "مستلزمات").
        2. صمم تحدياً تفاعلياً ومحفزاً يحمل اسماً جذاباً وتونسياً باللغة العربية (مثال: "تحدي كوش الجملة 👶"، "مطبخ البيت التونسي 🥘"، "أسبوع بدون دليفري 🚫"، "تحدي قهوة البيت والترشيد ☕").
        3. حدد مبلغاً مستهدفاً منطقياً وقابلاً للتحقيق للتوفير (مثال: 50.000 د.ت)، ومدة بالأيام (مثال: 7 أو 14 أو 30 يوماً).
        4. قدم 3 إلى 5 نصائح عملية ومباشرة جداً باللهجة التونسية المهذبة أو العربية المبسطة وموجهة خصيصاً للتفوق في هذا التحدي.
        5. أضف تحليلاً موجزاً (analysis) يشرح للمستخدم بوضوح سبب اختيار هذا التحدي بالذات بناءً على أرقام إنفاقه.
      `,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: "اسم تحدي التوفير" },
            description: { type: Type.STRING, description: "تفاصيل ووصف التحدي" },
            targetAmount: { type: Type.NUMBER, description: "المبلغ المقدر توفيره بالدينار التونسي" },
            durationDays: { type: Type.INTEGER, description: "مدة التحدي بالأيام" },
            tips: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "خطوات ونصائح عملية للنجاح بالتحدي"
            },
            categoryName: { type: Type.STRING, description: "الفئة المستهدفة" },
            difficulty: { type: Type.STRING, enum: ["سهل", "متوسط", "صعب"], description: "درجة الصعوبة" },
            analysis: { type: Type.STRING, description: "تحليل مالي مخصص لسبب اختيار التحدي بناءً على نمط الإنفاق" }
          },
          required: ["title", "description", "targetAmount", "durationDays", "tips", "categoryName", "difficulty", "analysis"]
        }
      }
    });

    return JSON.parse(response.text || "{}");
  } catch (error) {
    console.warn("Gemini API error generating saving challenge. Using premium fallback.", error);
    return buildFallbackChallenge(categoryTotals);
  }
};

const buildFallbackChallenge = (categoryTotals: Record<string, number>): SmartSavingChallenge => {
  let highestCategory = "طعام";
  let highestAmount = 0;
  Object.entries(categoryTotals).forEach(([cat, amt]) => {
    if (amt > highestAmount) {
      highestAmount = amt;
      highestCategory = cat;
    }
  });

  if (highestCategory.includes("طعام") || highestCategory.includes("أغذية") || highestCategory.includes("مطاعم")) {
    return {
      title: "تحدي الطبخ المنزلي اللذيذ 🍳",
      description: "تقليص الاعتماد على الأكلات الجاهزة والمطاعم والاعتماد بنسبة 90% على وجبات محضرة بحب في البيت التونسي.",
      targetAmount: 60,
      durationDays: 14,
      tips: [
        "قم بتحضير جدول وجبات أسبوعي واشترِ الخضار والمستلزمات من السوق الأسبوعي بالجملة.",
        "صنف بقايا العشاء واستغلها كوجبة غداء ممتازة لليوم التالي في العمل.",
        "تجنب طلبات التوصيل السريعة التي تزيد من كلفة الوجبة بالضعف."
      ],
      categoryName: highestCategory,
      difficulty: "متوسط",
      analysis: `بما أن فئة "${highestCategory}" تمثل جزءاً كبيراً من مصاريفك الأخيرة، فإن تحدي الطبخ المنزلي هو الأسرع لتحقيق وفر مالي فوري.`
    };
  }

  return {
    title: "تحدي ترشيد قفة الأسبوع 🛒",
    description: "تنظيم مصاريف المشتريات والسلع الاستهلاكية بالاعتماد على التخطيط المسبق وتجنب الشراء غير المخطط له.",
    targetAmount: 40,
    durationDays: 7,
    tips: [
      "لا تذهب للتسوق جائعاً أبداً لتفادي شراء سلع إضافية غير ضرورية.",
      "اكتب قائمة تسوق دقيقة قبل الخروج والتزم بها بنسبة 100%.",
      "قارن أسعار السلع واشترِ العروض الترويجية والعبوات الاقتصادية الكبيرة."
    ],
    categoryName: highestCategory || "المشتريات",
    difficulty: "سهل",
    analysis: "تحليل ذكي لنمط إنفاقك يشير إلى أن وضع ميزانية محددة للتسوق الأسبوعي سيوفر لك مبالغ مهمة دون التأثير على جودة معيشتك."
  };
};

export interface SpendingPatternSummary {
  categoryName: string;
  categoryId?: string;
  weekSpend: number;
  prevWeekSpend: number;
  monthSpend: number;
  shareOfExpenses: number;
  trendPercentage: number;
}

export const generateAISavingsTips = async (
  expenses: Expense[],
  categories: Category[],
  currency: string = 'TND',
  budget: Budget | null = null,
  dailyBudget: number = 25
): Promise<AISavingsTip[]> => {
  const validExpenses = expenses.filter(e => !e.isTransfer);
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  // Group expenses by category
  const weekTotals: Record<string, number> = {};
  const prevWeekTotals: Record<string, number> = {};
  const monthTotals: Record<string, number> = {};
  let totalWeekSpend = 0;
  let totalMonthSpend = 0;

  validExpenses.forEach(e => {
    const d = new Date(e.parsedDate || e.date);
    const catId = e.categoryId || 'unknown';
    
    if (d >= sevenDaysAgo && d <= now) {
      weekTotals[catId] = (weekTotals[catId] || 0) + e.amount;
      totalWeekSpend += e.amount;
    } else if (d >= fourteenDaysAgo && d < sevenDaysAgo) {
      prevWeekTotals[catId] = (prevWeekTotals[catId] || 0) + e.amount;
    }

    if (d >= thirtyDaysAgo && d <= now) {
      monthTotals[catId] = (monthTotals[catId] || 0) + e.amount;
      totalMonthSpend += e.amount;
    }
  });

  const patterns: SpendingPatternSummary[] = categories.map(cat => {
    const wSpend = weekTotals[cat.id] || 0;
    const prevWSpend = prevWeekTotals[cat.id] || 0;
    const mSpend = monthTotals[cat.id] || 0;
    const share = totalWeekSpend > 0 ? (wSpend / totalWeekSpend) * 100 : (totalMonthSpend > 0 ? (mSpend / totalMonthSpend) * 100 : 0);
    const trend = prevWSpend > 0 ? ((wSpend - prevWSpend) / prevWSpend) * 100 : (wSpend > 0 ? 100 : 0);

    return {
      categoryName: cat.name,
      categoryId: cat.id,
      weekSpend: wSpend,
      prevWeekSpend: prevWSpend,
      monthSpend: mSpend,
      shareOfExpenses: Math.round(share),
      trendPercentage: Math.round(trend)
    };
  }).filter(p => p.weekSpend > 0 || p.monthSpend > 0)
    .sort((a, b) => (b.weekSpend || b.monthSpend) - (a.weekSpend || a.monthSpend));

  const apiKey = getApiKey();

  if (!apiKey || patterns.length === 0) {
    return buildFallbackSavingsTips(patterns, currency, categories);
  }

  const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 22000, retryOptions: { attempts: 1 } } });

  try {
    const response = await ai.models.generateContent({
      model: getActiveModelName(),
      contents: `
        بصفتك مستشاراً مالياً ذكياً وخبيراً في ترشيد المصاريف للعائلات والأفراد في تونس، قم بتحليل أنماط الإنفاق المسجلة في التطبيق وقدم من 3 إلى 5 نصائح مخصصة للتوفير.
        العملة المستخدمة: ${currency} (تذكر أن الدينار التونسي TND = 1000 مليم).
        
        بيانات أنماط الإنفاق المسجلة:
        ${JSON.stringify(patterns.slice(0, 8))}
        
        مجموع صرف الأسبوع الحالي: ${totalWeekSpend.toFixed(3)} ${currency}
        مجموع صرف الشهر الحالي: ${totalMonthSpend.toFixed(3)} ${currency}
        
        القواعد الإلزامية:
        1. يجب أن تكون النصائح مباشرة ومحددة بالأرقام وتذكر الفئة والمبلغ والنسبة الموصى بها للتقليل، على هذا النمط:
           "لقد صرفت الكثير في فئة المطاعم هذا الأسبوع (120.000 د.ت)، حاول تقليلها بنسبة 10% لتوفير 12.000 د.ت."
        2. حدد نسبة تقليص واقعية لكل فئة (مثلاً 10% للمطاعم والمقاهي، 15% للمشتريات والكماليات، 8% للقفة دون المساس بالضروريات).
        3. احسب بدقة المبلغ المتوقع توفيره (potentialSavings = currentSpend * suggestedCutPercentage / 100).
        4. قدم خطوات عملية قابلة للتطبيق فوراً في الحياة اليومية التونسية.
      `,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              categoryName: { type: Type.STRING, description: "اسم الفئة مثل: مطاعم، قفة، مقهى، تسوق" },
              categoryId: { type: Type.STRING, description: "معرف الفئة إن وجد" },
              currentSpend: { type: Type.NUMBER, description: "المبلغ المصروف حالياً" },
              periodText: { type: Type.STRING, description: "الفترة: هذا الأسبوع أو هذا الشهر" },
              trendText: { type: Type.STRING, description: "وصف الاتجاه مثل: ارتفاع بنسبة 25% مقارنة بالأسبوع الماضي" },
              suggestedCutPercentage: { type: Type.NUMBER, description: "نسبة التقليص المقترحة كرقم مثل 10 أو 15" },
              potentialSavings: { type: Type.NUMBER, description: "قيمة المبلغ الموفر بالعملة المحلية" },
              adviceTitle: { type: Type.STRING, description: "عنوان النصيحة الجذاب" },
              adviceMessage: { type: Type.STRING, description: "رسالة النصيحة التوجيهية التفصيلية" },
              actionableSteps: { 
                type: Type.ARRAY, 
                items: { type: Type.STRING },
                description: "2 إلى 3 خطوات عملية لتحقيق هذا التوفير" 
              },
              priority: { type: Type.STRING, enum: ["high", "medium", "low"] },
              impactBadge: { type: Type.STRING, description: "شارة الأثر مثل: توفير 15 د.ت أسبوعياً" }
            },
            required: [
              "id", 
              "categoryName", 
              "currentSpend", 
              "periodText", 
              "suggestedCutPercentage", 
              "potentialSavings", 
              "adviceTitle", 
              "adviceMessage", 
              "actionableSteps", 
              "priority", 
              "impactBadge"
            ]
          }
        }
      }
    });

    const parsed = JSON.parse(response.text || "[]");
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return buildFallbackSavingsTips(patterns, currency, categories);
  } catch (error) {
    console.warn("AI Savings Tips generation failed or quota reached. Using smart heuristic advisor.", error);
    return buildFallbackSavingsTips(patterns, currency, categories);
  }
};

export const buildFallbackSavingsTips = (
  patterns: SpendingPatternSummary[],
  currency: string = 'TND',
  categories: Category[] = []
): AISavingsTip[] => {
  // If we have real recorded patterns with spending
  if (patterns.length > 0) {
    return patterns.slice(0, 4).map((p, index) => {
      const isWeek = p.weekSpend > 0;
      const spend = isWeek ? p.weekSpend : p.monthSpend;
      const periodText = isWeek ? "هذا الأسبوع" : "هذا الشهر";
      
      // Determine smart percentage cut based on category nature
      let cutPercent = 10;
      const catLower = p.categoryName.toLowerCase();
      if (catLower.includes('مطاعم') || catLower.includes('أكل خارج') || catLower.includes('مقهى') || catLower.includes('وجبات')) {
        cutPercent = 15;
      } else if (catLower.includes('تسوق') || catLower.includes('ترفيه') || catLower.includes('ملابس')) {
        cutPercent = 20;
      } else if (catLower.includes('قفة') || catLower.includes('سوق') || catLower.includes('تموين')) {
        cutPercent = 10;
      } else {
        cutPercent = 10;
      }

      const savings = Number(((spend * cutPercent) / 100).toFixed(3));
      const trendText = p.trendPercentage > 0 
        ? `ارتفاع بنسبة ${p.trendPercentage}% مقارنة بالفترة السابقة` 
        : `تشكل ${p.shareOfExpenses}% من إجمالي نفقاتك`;

      const steps: string[] = [];
      if (catLower.includes('مطاعم') || catLower.includes('أكل')) {
        steps.push('استبدال طلبين خارجيين بوجبات منزلية خفيفة ولذيذة');
        steps.push('تحديد سقف أقصى للوجبات السريعة لا يتجاوز 25 د.ت للأسبوع');
        steps.push('تحضير قهوة الصباح أو ساندويتش العمل في البيت');
      } else if (catLower.includes('قفة') || catLower.includes('سوق')) {
        steps.push('التسوق بقائمة مشتريات محكمة من السوق الأسبوعي');
        steps.push('شراء المواد الجافة والخضار الأساسية بالعبوات الاقتصادية الكبيرة');
        steps.push('تجنب الشراء الاندفاعي عند نقاط الخروج في المغازات الكبرى');
      } else if (catLower.includes('تسوق') || catLower.includes('ملابس')) {
        steps.push('تطبيق قاعدة الـ 48 ساعة قبل شراء أي سلعة غير طارئة');
        steps.push('مقارنة الأسعار وانتظار التخفيضات الرسمية للملابس والمستلزمات');
      } else {
        steps.push('وضع سقف تنبيهي في التطبيق عند الوصول لـ 80% من الميزانية');
        steps.push(`تحويل مبلغ التوفير (${savings} ${currency}) تلقائياً إلى صندوق الطوارئ`);
      }

      return {
        id: `tip-${p.categoryId || index}`,
        categoryName: p.categoryName,
        categoryId: p.categoryId,
        currentSpend: Number(spend.toFixed(3)),
        periodText,
        trendText,
        suggestedCutPercentage: cutPercent,
        potentialSavings: savings,
        adviceTitle: `ترشيد مصاريف ${p.categoryName}`,
        adviceMessage: `لقد صرفت الكثير في فئة ${p.categoryName} ${periodText} (${spend.toFixed(3)} ${currency})، حاول تقليلها بنسبة ${cutPercent}% لتوفير ${savings.toFixed(3)} ${currency}.`,
        actionableSteps: steps,
        priority: index === 0 ? 'high' : index === 1 ? 'medium' : 'low',
        impactBadge: `وفر ${savings.toFixed(3)} ${currency}`
      };
    });
  }

  // Realistic sample tips when user has not recorded spending yet
  return [
    {
      id: 'sample-restaurants',
      categoryName: 'مطاعم وأكلات سريعة',
      currentSpend: 120.0,
      periodText: 'هذا الأسبوع',
      trendText: 'تمثل حوالي 30% من نفقات الترفيه',
      suggestedCutPercentage: 10,
      potentialSavings: 12.0,
      adviceTitle: 'ترشيد نفقات المطاعم والوجبات الجاهزة',
      adviceMessage: 'لقد صرفت الكثير في فئة المطاعم هذا الأسبوع (120.000 د.ت)، حاول تقليلها بنسبة 10% لتوفير 12.000 د.ت أسبوعياً.',
      actionableSteps: [
        'طهي وجبتين إضافيتين أسبوعياً في المنزل مع العائلة',
        'تحديد ميزانية أسبوعية مسبقة للطلبات الخارجية والقهوة',
        'تحضير وجبة الغداء للعمل مسبقاً من بواقي العشاء المنزلي'
      ],
      priority: 'high',
      impactBadge: `وفر 12.000 ${currency} أسبوعياً`
    },
    {
      id: 'sample-groceries',
      categoryName: 'قفة الأسبوع والمغازة',
      currentSpend: 250.0,
      periodText: 'هذا الشهر',
      trendText: 'شراء يومي متفرق بدلاً من التسوق الأسبوعي',
      suggestedCutPercentage: 10,
      potentialSavings: 25.0,
      adviceTitle: 'تنظيم قفة السوق الأسبوعي',
      adviceMessage: 'لقد صرفت 250.000 د.ت في فئة قفة السوق هذا الشهر، حاول تقليلها بنسبة 10% لتوفير 25.000 د.ت عبر الشراء من أسواق الجملة.',
      actionableSteps: [
        'التسوق مرة واحدة أسبوعياً من السوق البلدي أو سوق الجملة',
        'كتابة قائمة مشتريات صارمة وعدم التسوق بمعدة خاوية',
        'شراء السلع الأساسية (زيت، سكر، طماطم، سميد) بالكميات العائلية'
      ],
      priority: 'medium',
      impactBadge: `وفر 25.000 ${currency} شهرياً`
    },
    {
      id: 'sample-shopping',
      categoryName: 'تسوق وكماليات',
      currentSpend: 150.0,
      periodText: 'هذا الشهر',
      trendText: 'مشتريات عفوية بدون تخطيط مسبق',
      suggestedCutPercentage: 15,
      potentialSavings: 22.5,
      adviceTitle: 'ضبط المشتريات العفوية والكماليات',
      adviceMessage: 'لقد صرفت 150.000 د.ت في فئة التسوق، حاول تقليلها بنسبة 15% لتوفير 22.500 د.ت شهرياً لحساب الادخار.',
      actionableSteps: [
        'تطبيق مهلة تفكير لمدة 48 ساعة قبل شراء أي منتج غير أساسي',
        'مقارنة الأسعار بين المتاجر وتفادي العروض الوهمية'
      ],
      priority: 'low',
      impactBadge: `وفر 22.500 ${currency} شهرياً`
    }
  ];
};

const round3 = (n: number) => Number((isFinite(n) ? n : 0).toFixed(3));

export const analyzeSpendingHabitsAI = async (
  expenses: Expense[],
  income: Income[],
  categories: Category[],
  budget: Budget | null,
  goals: Goal[],
  firstDayOfMonth: number = 1,
  currency: string = 'TND',
  timeframe: HabitsTimeframe = 'month'
): Promise<AISpendingHabitsReport> => {
  const metrics = computeSpendingHabits(
    expenses,
    categories,
    budget,
    firstDayOfMonth,
    timeframe,
    currency
  );

  if (metrics.transactionCount === 0) {
    throw new Error('NO_EXPENSES');
  }

  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error('API_KEY_MISSING');
  }

  const totalIncome = (income || [])
    .filter((i) => !i.isTransfer)
    .reduce((sum, i) => sum + (Number(i.amount) || 0), 0);

  const summaryText = buildHabitsContextSummary(metrics, currency);
  const topCategoriesForPrompt = metrics.topCategories.slice(0, 6).map((c) => ({
    categoryId: c.categoryId,
    categoryName: c.categoryName,
    type: c.categoryType,
    totalSpent: c.totalSpent,
    sharePercent: c.sharePercent,
    changePercent: c.changePercent,
    transactionCount: c.transactionCount,
    averageTransaction: c.averageTransaction,
    budgetLimit: c.budgetLimit ?? null,
    topNotes: c.topNotes,
  }));

  const goalsForPrompt = (goals || []).slice(0, 5).map((g) => ({
    name: g.name,
    targetAmount: g.targetAmount,
    currentAmount: g.currentAmount,
    deadline: g.deadline,
  }));

  const monthsFactor =
    timeframe === '90d'
      ? 3
      : timeframe === 'all'
      ? Math.max(1, metrics.periodDays / 30)
      : 1;

  const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 22000, retryOptions: { attempts: 1 } } });

  try {
    const response = await ai.models.generateContent({
      model: getActiveModelName(),
      contents: `
أنت مستشار مالي شخصي ذكي وخبير في تحليل سلوك الإنفاق الفردي والعائلي بالواقع المعيشي التونسي.
العملة: ${currency} (للدينار التونسي TND استخدم 3 أرقام بعد الفاصلة لأن 1 د.ت = 1000 مليم).
الفترة المحللة: ${metrics.periodLabel} (معامل التحويل الشهري: ${monthsFactor.toFixed(2)}).

${summaryText}

بيانات الفئات الأكثر استهلاكاً (استخدم أسماء ومعرفات هذه الفئات فقط دون اختراع فئات غير موجودة):
${JSON.stringify(topCategoriesForPrompt)}

إجمالي الدخل المسجل: ${totalIncome.toFixed(3)} ${currency}
أهداف الادخار الحالية للمستخدم: ${JSON.stringify(goalsForPrompt)}
السقف الإجمالي للميزانية الشهرية: ${budget?.amount ? budget.amount.toFixed(3) : 'غير محدد'}

المطلوب بدقة:
1. حدد "شخصية الإنفاق" (spendingPersonality) بعنوان عربي معبّر، وصف قصير، ودرجة انضباط مالي من 0 إلى 100.
2. اكتب ملخصاً تنفيذياً (executiveSummary) من جملتين إلى ثلاث جمل يلخص أهم ملاحظة بناءً على الأرقام الحقيقية وأهداف المستخدم.
3. استخرج من 3 إلى 5 عادات إنفاق حقيقية (habits) من البيانات (مثل ذروة يوم معين، تكرر مصروف معين، المصاريف الصغيرة المتكررة، ارتفاع فئة مقارنة بالفترة السابقة، تجاوز ميزانية، أو عادة إيجابية). اذكر أرقاماً حقيقية في observation.
4. قدم من 2 إلى 4 نصائح توفير مخصصة (categoryTips) للفئات الأعلى استهلاكاً فقط (مرتبة من الأعلى أولوية):
   - استخدم categoryId و categoryName المطابقين تماماً للبيانات أعلاه.
   - اختر نسبة تقليص واقعية (suggestedCutPercent): بين 5 و12 للضروريات (need)، وبين 10 و25 للكماليات (want)، ولا تقترح تقليص فئة ادخار (saving) إلا إذا لم توجد غيرها.
   - اجعل rationale يشير لبيانات المستخدم الفعلية (الملاحظات المتكررة أو عدد العمليات أو النسبة).
   - اكتب 2 إلى 4 خطوات عملية واقعية ومباشرة (actionSteps) تناسب الحياة اليومية.
5. اقترح 2 إلى 3 مكاسب سريعة (quickWins) يمكن تطبيقها هذا الأسبوع مع مبلغ توفير تقديري واقعي.
6. اقترح تحدي أسبوع واحد مخصص (weeklyChallenge) يستهدف أعلى فئة قابلة للترشيد مع قاعدة واضحة ومبلغ توفير مستهدف واقعي.
      `,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            spendingPersonality: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                subtitle: { type: Type.STRING },
                score: { type: Type.INTEGER },
              },
              required: ['title', 'subtitle', 'score'],
            },
            executiveSummary: { type: Type.STRING },
            habits: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  patternType: {
                    type: Type.STRING,
                    enum: [
                      'peak_day',
                      'frequency',
                      'category_spike',
                      'micro_spending',
                      'mood',
                      'budget_overrun',
                      'positive',
                    ],
                  },
                  observation: { type: Type.STRING },
                  impact: { type: Type.STRING },
                  severity: { type: Type.STRING, enum: ['high', 'medium', 'positive'] },
                },
                required: ['title', 'patternType', 'observation', 'impact', 'severity'],
              },
            },
            categoryTips: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  categoryId: { type: Type.STRING },
                  categoryName: { type: Type.STRING },
                  suggestedCutPercent: { type: Type.NUMBER },
                  headline: { type: Type.STRING },
                  rationale: { type: Type.STRING },
                  actionSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
                  difficulty: { type: Type.STRING, enum: ['سهل', 'متوسط', 'يتطلب التزاماً'] },
                },
                required: [
                  'categoryName',
                  'suggestedCutPercent',
                  'headline',
                  'rationale',
                  'actionSteps',
                  'difficulty',
                ],
              },
            },
            quickWins: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  estimatedSaving: { type: Type.NUMBER },
                  timeframe: { type: Type.STRING },
                },
                required: ['title', 'estimatedSaving', 'timeframe'],
              },
            },
            weeklyChallenge: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                targetCategory: { type: Type.STRING },
                targetSaving: { type: Type.NUMBER },
                rule: { type: Type.STRING },
              },
              required: ['title', 'targetCategory', 'targetSaving', 'rule'],
            },
          },
          required: [
            'spendingPersonality',
            'executiveSummary',
            'habits',
            'categoryTips',
            'quickWins',
            'weeklyChallenge',
          ],
        },
      },
    });

    const raw = JSON.parse(response.text || '{}');
    const rawTips: any[] = Array.isArray(raw.categoryTips) ? raw.categoryTips : [];

    // Reconcile each tip strictly against real computed category numbers
    const seenIds = new Set<string>();
    const categoryTips: AITopCategorySavingTip[] = rawTips
      .map((t) => {
        const matched =
          metrics.topCategories.find((c) => c.categoryId === t.categoryId) ||
          metrics.topCategories.find(
            (c) => c.categoryName.trim() === String(t.categoryName || '').trim()
          ) ||
          metrics.topCategories.find((c) =>
            c.categoryName.includes(String(t.categoryName || '').trim())
          );

        if (!matched || seenIds.has(matched.categoryId)) return null;
        seenIds.add(matched.categoryId);

        const maxCut = matched.categoryType === 'want' ? 35 : 20;
        const cutPercent = Math.min(maxCut, Math.max(3, Math.round(Number(t.suggestedCutPercent) || 10)));
        const monthlyBaseline = matched.totalSpent / monthsFactor;
        const monthlyPotentialSavings = round3((monthlyBaseline * cutPercent) / 100);
        const annualPotentialSavings = round3(monthlyPotentialSavings * 12);
        const suggestedBudgetCap = round3(Math.max(0, monthlyBaseline - monthlyPotentialSavings));

        return {
          categoryId: matched.categoryId === 'uncategorized' ? undefined : matched.categoryId,
          categoryName: matched.categoryName,
          currentSpend: round3(monthlyBaseline),
          sharePercent: matched.sharePercent,
          suggestedCutPercent: cutPercent,
          monthlyPotentialSavings,
          annualPotentialSavings,
          headline: String(t.headline || `ترشيد مصاريف ${matched.categoryName}`),
          rationale: String(t.rationale || ''),
          actionSteps: Array.isArray(t.actionSteps)
            ? t.actionSteps.map((s: any) => String(s)).filter(Boolean).slice(0, 4)
            : [],
          difficulty:
            t.difficulty === 'سهل' || t.difficulty === 'متوسط' || t.difficulty === 'يتطلب التزاماً'
              ? t.difficulty
              : 'متوسط',
          suggestedBudgetCap,
        } as AITopCategorySavingTip;
      })
      .filter((t): t is AITopCategorySavingTip => t !== null);

    const totalMonthlySavingsPotential = round3(
      categoryTips.reduce((sum, t) => sum + t.monthlyPotentialSavings, 0)
    );
    const totalAnnualSavingsPotential = round3(totalMonthlySavingsPotential * 12);

    const rawScore = Number(raw.spendingPersonality?.score);
    const clampedScore = isFinite(rawScore) ? Math.min(100, Math.max(0, Math.round(rawScore))) : 65;

    return {
      generatedAt: new Date().toISOString(),
      timeframe,
      periodLabel: metrics.periodLabel,
      spendingPersonality: {
        title: String(raw.spendingPersonality?.title || 'منفق متوازن قيد التحسين'),
        subtitle: String(raw.spendingPersonality?.subtitle || 'تحليل مبني على عملياتك المسجلة'),
        score: clampedScore,
      },
      executiveSummary: String(raw.executiveSummary || ''),
      totalMonthlySavingsPotential,
      totalAnnualSavingsPotential,
      habits: Array.isArray(raw.habits) ? raw.habits.slice(0, 6) : [],
      categoryTips,
      quickWins: Array.isArray(raw.quickWins)
        ? raw.quickWins.slice(0, 4).map((w: any) => ({
            title: String(w.title || ''),
            estimatedSaving: round3(Math.max(0, Number(w.estimatedSaving) || 0)),
            timeframe: String(w.timeframe || 'هذا الأسبوع'),
          }))
        : [],
      weeklyChallenge: {
        title: String(raw.weeklyChallenge?.title || 'تحدي التوفير الأسبوعي'),
        targetCategory: String(
          raw.weeklyChallenge?.targetCategory || metrics.topCategories[0]?.categoryName || 'المصاريف'
        ),
        targetSaving: round3(Math.max(0, Number(raw.weeklyChallenge?.targetSaving) || 0)),
        rule: String(raw.weeklyChallenge?.rule || ''),
      },
      metrics,
    };
  } catch (error: any) {
    const msg = String(error?.message || '').toUpperCase();
    if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('QUOTA')) {
      throw new Error('QUOTA_EXCEEDED');
    }
    if (msg.includes('API_KEY') || msg.includes('API KEY') || msg.includes('403') || msg.includes('401')) {
      throw new Error('API_KEY_MISSING');
    }
    console.error('analyzeSpendingHabitsAI failed:', error);
    throw error;
  }
};

export interface SmartHealthAIReview {
  headline: string;
  diagnosis: string;
  topPriorities: { title: string; reason: string; quickStep: string }[];
  encouragement: string;
  generatedAt: string;
}

export const generateSmartHealthAIReview = async (payload: {
  monthLabel: string;
  score: number;
  grade: string;
  currency: string;
  totalIncome: number;
  totalConsumption: number;
  netSavings: number;
  savingsRate: number | null;
  emergencyMonths: number;
  liquidReserve: number;
  totalDebtOwed: number;
  dimensions: { title: string; score: number; maxScore: number; currentValue: string }[];
  topCategories: { name: string; currentSpend: number; sharePercent: number }[];
}): Promise<SmartHealthAIReview> => {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error('API_KEY_MISSING');
  }

  const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 22000, retryOptions: { attempts: 1 } } });

  try {
    const response = await ai.models.generateContent({
      model: getActiveModelName(),
      contents: `
أنت مستشار مالي شخصي دقيق ومحايد. قدّم قراءة تنفيذية موجزة وعملية لمؤشر الصحة المالية التالي باللغة العربية الواضحة (دون افتراض وجود أطفال أو عائلة ما لم تظهر في الفئات).
العملة: ${payload.currency}. الفترة: ${payload.monthLabel}.

المعطيات الفعلية:
- الدرجة الإجمالية: ${payload.score}/100 (${payload.grade})
- الدخل: ${payload.totalIncome.toFixed(3)} ${payload.currency}
- المصاريف: ${payload.totalConsumption.toFixed(3)} ${payload.currency}
- الصافي: ${payload.netSavings.toFixed(3)} ${payload.currency} (${payload.savingsRate !== null ? `${payload.savingsRate}%` : 'غير محسوب'})
- السيولة والاحتياطي: ${payload.liquidReserve.toFixed(3)} ${payload.currency} (تغطي ${payload.emergencyMonths} شهر)
- الديون المستحقة: ${payload.totalDebtOwed.toFixed(3)} ${payload.currency}
- تفاصيل الأبعاد: ${JSON.stringify(payload.dimensions)}
- أبرز الفئات القابلة للترشيد: ${JSON.stringify(payload.topCategories)}

قدّم:
1. عنواناً موجزاً (headline).
2. تشخيصاً عملياً من جملتين إلى ثلاث جمل مبنياً حصراً على الأرقام أعلاه (diagnosis).
3. أهم 3 أولويات فورية (topPriorities)، لكل منها عنوان (title) وسبب رقمي (reason) وخطوة عملية قابلة للتنفيذ هذا الأسبوع (quickStep).
4. جملة تشجيعية واقعية وقصيرة (encouragement).
      `,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            diagnosis: { type: Type.STRING },
            topPriorities: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  reason: { type: Type.STRING },
                  quickStep: { type: Type.STRING },
                },
                required: ['title', 'reason', 'quickStep'],
              },
            },
            encouragement: { type: Type.STRING },
          },
          required: ['headline', 'diagnosis', 'topPriorities', 'encouragement'],
        },
      },
    });

    const parsed = JSON.parse(response.text || '{}');
    return {
      headline: String(parsed.headline || 'قراءة مالية مخصصة'),
      diagnosis: String(parsed.diagnosis || ''),
      topPriorities: Array.isArray(parsed.topPriorities)
        ? parsed.topPriorities.slice(0, 3).map((p: any) => ({
            title: String(p.title || ''),
            reason: String(p.reason || ''),
            quickStep: String(p.quickStep || ''),
          }))
        : [],
      encouragement: String(parsed.encouragement || ''),
      generatedAt: new Date().toISOString(),
    };
  } catch (error: any) {
    const msg = String(error?.message || '').toUpperCase();
    if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('QUOTA')) {
      throw new Error('QUOTA_EXCEEDED');
    }
    if (msg.includes('API_KEY') || msg.includes('API KEY') || msg.includes('403') || msg.includes('401')) {
      throw new Error('API_KEY_MISSING');
    }
    console.error('generateSmartHealthAIReview failed:', error);
    throw error;
  }
};
