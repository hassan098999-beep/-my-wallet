import { Account, Category, Expense, PaymentMethod } from '../../types';
import { safeStorage } from '../../utils';
import { normalizeArabic } from '../../constants/categoryCatalog';

export type TransactionType = 'expense' | 'income' | 'transfer';
export type AddExpenseSubView = 'main' | 'category' | 'account' | 'toAccount' | 'details';

export interface QuickExpenseTemplate {
  id: string;
  label: string;
  amount: number;
  categoryId: string;
  subcategoryId?: string;
  accountId?: string;
  paymentMethod: PaymentMethod;
  note: string;
  isPinned: boolean;
  usageCount?: number;
}

export interface SessionEntry {
  id: string;
  createdAtMarker: string;
  type: TransactionType;
  amount: number;
  label: string;
  color: string;
  icon: string;
}

export interface CategoryBudgetInsight {
  limit: number;
  spentThisMonth: number;
  spentAfter: number;
  remainingBefore: number;
  remainingAfter: number;
  enteredAmount: number;
  percentageAfter: number;
  thresholdPercent: number;
  status: 'safe' | 'warning' | 'exceeded';
  willCrossThreshold: boolean;
  period: 'monthly' | 'weekly';
}

export const QUICK_TEMPLATES_STORAGE_KEY = 'masarifi_quick_templates_v1';
export const LAST_USED_STORAGE_KEY = 'masarifi_last_used';
export const RAPID_MODE_STORAGE_KEY = 'masarifi_rapid_entry_mode';

export const QUICK_AMOUNT_CHIPS = [5, 10, 20, 50] as const;

export const COMMON_INCOME_SOURCES = [
  { id: 'راتب', name: 'راتب', icon: 'Briefcase', color: '#10b981' },
  { id: 'عمل حر', name: 'عمل حر', icon: 'Laptop', color: '#0d9488' },
  { id: 'مكافأة', name: 'مكافأة', icon: 'Award', color: '#059669' },
  { id: 'هدية', name: 'هدية', icon: 'Gift', color: '#14b8a6' },
  { id: 'استثمار', name: 'استثمار', icon: 'TrendingUp', color: '#16a34a' },
  { id: 'أخرى', name: 'أخرى', icon: 'Coins', color: '#10b981' },
] as const;

const OPERATORS = new Set(['+', '-', '*', '/']);

/**
 * Safe recursive-descent arithmetic parser supporting +, -, *, / and decimals.
 * Avoids `eval` / `new Function` for CSP safety.
 */
export const evaluateExpression = (expr: string): number | null => {
  const clean = expr.replace(/[^0-9+\-*/.]/g, '').replace(/[+\-*/.]+$/, '');
  if (!clean) return 0;

  let pos = 0;

  const parseNumber = (): number | null => {
    let sign = 1;
    if (clean[pos] === '-') {
      sign = -1;
      pos++;
    } else if (clean[pos] === '+') {
      pos++;
    }

    const start = pos;
    let dotCount = 0;
    while (pos < clean.length && ((clean[pos] >= '0' && clean[pos] <= '9') || clean[pos] === '.')) {
      if (clean[pos] === '.') dotCount++;
      pos++;
    }
    if (pos === start || dotCount > 1) return null;
    const raw = clean.slice(start, pos);
    if (raw === '.') return null;
    const val = Number(raw);
    return Number.isFinite(val) ? sign * val : null;
  };

  const parseTerm = (): number | null => {
    let left = parseNumber();
    if (left === null) return null;

    while (pos < clean.length && (clean[pos] === '*' || clean[pos] === '/')) {
      const op = clean[pos++];
      const right = parseNumber();
      if (right === null) return null;
      if (op === '*') {
        left *= right;
      } else {
        if (right === 0) return null;
        left /= right;
      }
    }
    return left;
  };

  const parseExpr = (): number | null => {
    let left = parseTerm();
    if (left === null) return null;

    while (pos < clean.length && (clean[pos] === '+' || clean[pos] === '-')) {
      const op = clean[pos++];
      const right = parseTerm();
      if (right === null) return null;
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const result = parseExpr();
  if (result === null || pos !== clean.length || !Number.isFinite(result)) {
    return null;
  }
  return Number(result.toFixed(3));
};

export const formatExpressionDisplay = (expr: string): string => {
  return expr.replace(/\*/g, ' × ').replace(/\//g, ' ÷ ').replace(/\+/g, ' + ').replace(/-/g, ' − ');
};

export const hasMathOperator = (expr: string): boolean => {
  return /[+\-*/]/.test(expr.replace(/^-/, ''));
};

export const formatCleanNumber = (value: number): string => {
  if (!Number.isFinite(value) || value <= 0) return '0';
  return String(Number(value.toFixed(3)));
};

export const appendExpressionKey = (prev: string, key: string): string => {
  if (prev.length >= 20 && !OPERATORS.has(key)) return prev;

  const lastChar = prev.slice(-1);

  if (OPERATORS.has(key)) {
    if (prev === '0') return prev;
    if (OPERATORS.has(lastChar) || lastChar === '.') {
      return prev.slice(0, -1) + key;
    }
    return prev + key;
  }

  // Extract current number segment after the last operator
  const lastOpIdx = Math.max(
    prev.lastIndexOf('+'),
    prev.lastIndexOf('-'),
    prev.lastIndexOf('*'),
    prev.lastIndexOf('/')
  );
  const currentSegment = prev.slice(lastOpIdx + 1);

  if (key === '.') {
    if (currentSegment.includes('.')) return prev;
    if (!currentSegment) return prev + '0.';
    return prev + '.';
  }

  // Restrict to 3 decimal places (Tunisian millimes)
  if (currentSegment.includes('.')) {
    const decimals = currentSegment.split('.')[1] || '';
    if (decimals.length >= 3) return prev;
  }

  // Prevent leading zeros like 00 or 05 in a segment
  if (currentSegment === '0') {
    return prev.slice(0, -1) + key;
  }

  return prev + key;
};

export const incrementExpressionAmount = (prev: string, delta: number): string => {
  const current = evaluateExpression(prev);
  const base = current !== null && current > 0 ? current : 0;
  return formatCleanNumber(base + delta);
};

export const getCurrencySymbol = (currency: string): string => {
  if (currency === 'TND' || currency === 'د.ت') return 'د.ت';
  if (currency === 'USD' || currency === '$') return '$';
  if (currency === 'EUR' || currency === '€') return '€';
  if (currency === 'SAR' || currency === 'ر.س') return 'ر.س';
  if (currency === 'AED' || currency === 'د.إ') return 'د.إ';
  return currency || 'د.ت';
};

export const toLocalISODate = (date: Date = new Date()): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const getAccountVisual = (account?: Account): { color: string; icon: string } => {
  if (!account) return { color: '#10b981', icon: 'Wallet' };
  const isBank =
    account.type === 'bank' ||
    account.id === 'bank' ||
    /بنك|bank|biat|bh|stb|bna/i.test(account.name);
  const isSavings = account.type === 'savings' || /ادخار|توفير|حصالة/i.test(account.name);

  return {
    color: account.color || (isBank ? '#3b82f6' : isSavings ? '#8b5cf6' : '#10b981'),
    icon: account.icon || (isBank ? 'Landmark' : isSavings ? 'PiggyBank' : 'Banknote'),
  };
};

export const loadPinnedTemplates = (): QuickExpenseTemplate[] => {
  try {
    const raw = safeStorage.getItem(QUICK_TEMPLATES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (t): t is QuickExpenseTemplate =>
          Boolean(t && typeof t.id === 'string' && typeof t.categoryId === 'string' && Number(t.amount) > 0)
      )
      .map((t) => ({
        ...t,
        amount: Number(t.amount),
        label: String(t.label || '').trim(),
        note: String(t.note || '').trim(),
        paymentMethod: t.paymentMethod === 'card' || t.paymentMethod === 'transfer' ? t.paymentMethod : 'cash',
        isPinned: true,
      }));
  } catch {
    return [];
  }
};

export const savePinnedTemplates = (templates: QuickExpenseTemplate[]): void => {
  safeStorage.setItem(QUICK_TEMPLATES_STORAGE_KEY, JSON.stringify(templates));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('masarifi:quickTemplatesChanged', { detail: templates }));
  }
};

export const buildFrequentPresets = (
  expenses: Expense[],
  categories: Category[],
  pinnedTemplates: QuickExpenseTemplate[],
  limit = 6
): QuickExpenseTemplate[] => {
  if (!expenses || expenses.length === 0) return [];

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const pinnedKeys = new Set(
    pinnedTemplates.map(
      (t) => `${t.categoryId}|${normalizeArabic(t.subcategoryId || '')}|${normalizeArabic(t.note)}`
    )
  );

  interface Bucket {
    count: number;
    latest: Expense;
    latestTime: number;
  }

  const buckets = new Map<string, Bucket>();

  for (const exp of expenses) {
    const amt = Number(exp?.amount);
    if (!exp || exp.isTransfer || !exp.categoryId || !Number.isFinite(amt) || amt <= 0) continue;
    const normNote = normalizeArabic(exp.note || '');
    const normSub = normalizeArabic(exp.subcategoryId || '');
    const key = `${exp.categoryId}|${normSub}|${normNote}`;
    if (pinnedKeys.has(key)) continue;

    const time = new Date(exp.createdAt || exp.date).getTime() || 0;
    const existing = buckets.get(key);
    if (!existing) {
      buckets.set(key, { count: 1, latest: exp, latestTime: time });
    } else {
      existing.count += 1;
      if (time >= existing.latestTime) {
        existing.latest = exp;
        existing.latestTime = time;
      }
    }
  }

  return Array.from(buckets.entries())
    .sort((a, b) => {
      if (b[1].count !== a[1].count) return b[1].count - a[1].count;
      return b[1].latestTime - a[1].latestTime;
    })
    .slice(0, limit)
    .map(([key, bucket]) => {
      const cat = categoryMap.get(bucket.latest.categoryId);
      const label =
        bucket.latest.note?.trim() ||
        bucket.latest.subcategoryId?.trim() ||
        cat?.name ||
        'مصروف';
      return {
        id: `freq-${key}`,
        label,
        amount: bucket.latest.amount,
        categoryId: bucket.latest.categoryId,
        subcategoryId: bucket.latest.subcategoryId,
        accountId: bucket.latest.accountId,
        paymentMethod: bucket.latest.paymentMethod || 'cash',
        note: bucket.latest.note || '',
        isPinned: false,
        usageCount: bucket.count,
      };
    });
};

export const buildNoteSuggestions = (
  expenses: Expense[],
  categoryId: string,
  query: string,
  limit = 6
): string[] => {
  if (!expenses || expenses.length === 0) return [];
  const normQuery = normalizeArabic(query);
  const counts = new Map<string, { raw: string; count: number; latest: number }>();

  for (const exp of expenses) {
    if (exp.isTransfer) continue;
    const trimmed = (exp.note || '').trim();
    if (trimmed.length < 2) continue;
    if (categoryId && exp.categoryId !== categoryId) continue;

    const norm = normalizeArabic(trimmed);
    if (normQuery && (!norm.includes(normQuery) || norm === normQuery)) continue;

    const time = new Date(exp.createdAt || exp.date).getTime() || 0;
    const prev = counts.get(norm);
    if (!prev) {
      counts.set(norm, { raw: trimmed, count: 1, latest: time });
    } else {
      prev.count += 1;
      if (time > prev.latest) {
        prev.raw = trimmed;
        prev.latest = time;
      }
    }
  }

  return Array.from(counts.values())
    .sort((a, b) => (b.count !== a.count ? b.count - a.count : b.latest - a.latest))
    .slice(0, limit)
    .map((item) => item.raw);
};

interface CategoryMatch {
  categoryId: string;
  subcategoryId?: string;
}

const KEYWORD_RULES: Array<{
  terms: string[];
  categoryHints: string[];
  fallbackId?: string;
}> = [
  {
    terms: ['حفاظ', 'حفاض', 'كوش', 'رضيع', 'بيبي', 'baby', 'pampers', 'peaudouce', 'libero', 'ابتاميل', 'بريمالاك', 'لهاية'],
    categoryHints: ['رضيع', 'طفل', 'اطفال', 'baby'],
    fallbackId: '2',
  },
  {
    terms: ['لحم', 'دجاج', 'خضار', 'غلة', 'مغازة', 'عشاء', 'غداء', 'فطور', 'قهوة', 'حوت', 'خبز', 'حليب', 'فرينة', 'روز', 'سكر', 'زيت', 'مقرونة', 'كسكسي', 'تن', 'طماطم', 'مطعم', 'قفة', 'ياغورت', 'بيض', 'جبن', 'ماء معدني'],
    categoryHints: ['ماكل', 'مشرب', 'قفة', 'غذاء', 'طعام', 'خضار', 'food', 'grocery'],
    fallbackId: '1',
  },
  {
    terms: ['بنزين', 'ايصانص', 'مازوت', 'تاكسي', 'لواج', 'مترو', 'كار', 'كيوسك', 'شل', 'عجلة', 'تصليح سيارة', 'فحص فني', 'باركينغ', 'بياج', 'بولت'],
    categoryHints: ['نقل', 'مواصلات', 'سيارة', 'بنزين', 'trans', 'car'],
  },
  {
    terms: ['كراء', 'فاتورة', 'انترنت', 'اوريدو', 'اتصالات', 'اورنج', 'تيليكوم', 'ضو', 'كهرباء', 'ستاغ', 'صوناد', 'غاز', 'بلدية', 'اداءات', 'اشتراك', 'شحن', 'رصيد هاتف'],
    categoryHints: ['التزام', 'فواتير', 'فاتورة', 'كراء', 'سكن', 'انترنت', 'bill', 'rent'],
  },
  {
    terms: ['صيدلية', 'فارماسي', 'دواء', 'دوا', 'طبيب', 'عيادة', 'تحليل', 'فيزيتا', 'مستشفى', 'اسنان'],
    categoryHints: ['صحة', 'دواء', 'علاج', 'طبيب', 'health', 'medical'],
  },
  {
    terms: ['حلاق', 'عطر', 'شامبو', 'ملابس', 'حذاء', 'صبّاط', 'تسوق', 'زيت شعر'],
    categoryHints: ['عناية', 'شخصي', 'ملابس', 'تسوق', 'shopping'],
  },
  {
    terms: ['مدرسة', 'روضة', 'حضانة', 'كتب', 'كراس', 'ادوات مدرسية', 'درس خصوصي', 'اقساط'],
    categoryHints: ['تعليم', 'مدرسة', 'دراسة', 'education'],
  },
];

export const inferCategoryFromNote = (
  note: string,
  categories: Category[],
  expenses: Expense[]
): CategoryMatch | null => {
  const normNote = normalizeArabic(note);
  if (normNote.length < 2 || categories.length === 0) return null;

  const validIds = new Set(categories.map((c) => c.id));

  // 1. Check user's own past expenses for exact or strong partial note match
  const historyMatch = expenses.find(
    (e) =>
      !e.isTransfer &&
      validIds.has(e.categoryId) &&
      e.note &&
      normalizeArabic(e.note) === normNote
  );
  if (historyMatch) {
    return { categoryId: historyMatch.categoryId, subcategoryId: historyMatch.subcategoryId };
  }

  // 2. Match directly against category subcategories or category names
  for (const cat of categories) {
    for (const sub of cat.subcategories || []) {
      const normSub = normalizeArabic(sub);
      if (normSub.length >= 2 && (normNote.includes(normSub) || normSub === normNote)) {
        return { categoryId: cat.id, subcategoryId: sub };
      }
    }
    const normCat = normalizeArabic(cat.name);
    if (normCat.length >= 3 && normNote.includes(normCat)) {
      return { categoryId: cat.id };
    }
  }

  // 3. Curated Tunisian/Arabic keyword rules
  for (const rule of KEYWORD_RULES) {
    if (!rule.terms.some((term) => normNote.includes(normalizeArabic(term)))) continue;
    const matchedCat = categories.find(
      (c) =>
        (rule.fallbackId && c.id === rule.fallbackId) ||
        rule.categoryHints.some((hint) => normalizeArabic(c.name).includes(normalizeArabic(hint)))
    );
    if (matchedCat) {
      return { categoryId: matchedCat.id };
    }
  }

  return null;
};
