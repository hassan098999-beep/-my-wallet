import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import currency from 'currency.js';
import { parseISO, startOfMonth, endOfMonth, addMonths, subMonths, setDate, isWithinInterval, subDays, format, startOfWeek, endOfWeek } from 'date-fns';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const isoTimestampCache = new Map<string, number>();
const ISO_CACHE_MAX_SIZE = 2000;
const PLAIN_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function safeParseISO(dateStr: any): Date {
  if (!dateStr || typeof dateStr !== 'string') {
    return new Date();
  }
  const cachedTs = isoTimestampCache.get(dateStr);
  if (cachedTs !== undefined) {
    return new Date(cachedTs);
  }
  try {
    const match = PLAIN_DATE_RE.exec(dateStr);
    const parsed = match
      ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
      : parseISO(dateStr);
    const ts = parsed.getTime();
    if (isNaN(ts)) {
      return new Date();
    }
    if (isoTimestampCache.size >= ISO_CACHE_MAX_SIZE) {
      isoTimestampCache.clear();
    }
    isoTimestampCache.set(dateStr, ts);
    return parsed;
  } catch (err) {
    console.error('safeParseISO failed:', dateStr, err);
    return new Date();
  }
}

export function getWeekRange(date: Date = new Date(), weekStartsOn: 0 | 1 | 6 = 1) {
  const start = startOfWeek(date, { weekStartsOn });
  const end = endOfWeek(date, { weekStartsOn });
  start.setHours(0, 0, 0, 0);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

export function getBudgetRange(monthStr: string, firstDay: number = 1) {
  const [year, month] = monthStr.split('-').map(Number);
  const budgetMonthDate = new Date(year, month - 1, 1);
  
  if (!firstDay || firstDay === 1) {
    const start = startOfMonth(budgetMonthDate);
    const end = endOfMonth(budgetMonthDate);
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }

  // If firstDay = 10, and monthStr = 2026-08
  // Start is 2026-08-10
  // End is 2026-09-09
  const start = setDate(budgetMonthDate, firstDay);
  const nextMonthDate = addMonths(budgetMonthDate, 1);
  const end = subDays(setDate(nextMonthDate, firstDay), 1);
  
  // Set times to cover full days
  start.setHours(0, 0, 0, 0);
  end.setHours(23, 59, 59, 999);
  
  return { start, end };
}

export function getBudgetMonth(date: Date, firstDay: number = 1): string {
  if (!firstDay || firstDay === 1) {
    return format(date, 'yyyy-MM');
  }
  // If firstDay = 10, then dates 1-9 belong to previous month's budget cycle
  if (date.getDate() < firstDay) {
    return format(subMonths(date, 1), 'yyyy-MM');
  }
  return format(date, 'yyyy-MM');
}

export function formatCurrency(amountOrCode: number | string = 0, currencyCodeOrAmount: string | number = 'TND', customPrecision?: number) {
  let amount = 0;
  let currencyCode = 'TND';
  if (typeof amountOrCode === 'string') {
    currencyCode = amountOrCode;
    amount = typeof currencyCodeOrAmount === 'number' ? currencyCodeOrAmount : 0;
  } else {
    amount = typeof amountOrCode === 'number' ? amountOrCode : 0;
    currencyCode = typeof currencyCodeOrAmount === 'string' ? currencyCodeOrAmount : 'TND';
  }

  const safeAmount = isNaN(amount) ? 0 : amount;
  
  let symbol = ' د.ت';
  let precision = customPrecision ?? (currencyCode === 'TND' ? 3 : 2);

  if (currencyCode === 'USD' || currencyCode === '$') {
    symbol = ' $';
  } else if (currencyCode === 'EUR' || currencyCode === '€') {
    symbol = ' €';
  } else if (currencyCode === 'SAR' || currencyCode === 'ر.س') {
    symbol = ' ر.س';
  } else if (currencyCode === 'AED' || currencyCode === 'د.إ') {
    symbol = ' د.إ';
  } else if (currencyCode === 'TND' || currencyCode === 'د.ت') {
    symbol = ' د.ت';
  } else if (currencyCode) {
    symbol = ` ${currencyCode}`;
  }

  const formattedNumber = currency(safeAmount, {
    symbol: '',
    separator: ',',
    decimal: '.',
    precision: precision,
  }).format();

  return `${formattedNumber}${symbol}`;
}

export function hapticFeedback(type: 'light' | 'medium' | 'heavy' | 'success' | 'error' | 'warning' = 'light') {
  // Disabled as per user request
  return;
}

export const safeStorage = {
  getItem: (key: string): string | null => {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      console.warn('localStorage access denied', e);
      return null;
    }
  },
  setItem: (key: string, value: string): void => {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      console.warn('localStorage access denied', e);
    }
  },
  removeItem: (key: string): void => {
    try {
      localStorage.removeItem(key);
    } catch (e) {
      console.warn('localStorage access denied', e);
    }
  }
};

export function removeUndefinedFields<T extends Record<string, any>>(obj: T): Partial<T> {
  if (!obj || typeof obj !== 'object') return obj;
  const newObj: any = Array.isArray(obj) ? [] : {};
  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      const val = obj[key];
      if (val !== undefined) {
        if (val !== null && typeof val === 'object' && !((val as any) instanceof Date)) {
          newObj[key] = removeUndefinedFields(val);
        } else {
          newObj[key] = val;
        }
      }
    }
  }
  return newObj;
}

export async function hashPin(pin: string): Promise<string> {
  const msgUint8 = new TextEncoder().encode(pin);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  return hashHex;
}

export function formatTunisianAmount(val: string | number): string {
  const str = String(val ?? '');
  if (!str) return '';
  
  // If they are typing a dot, let them type it
  if (str.endsWith('.')) {
    // Only allow one dot
    const firstDotIdx = str.indexOf('.');
    if (str.lastIndexOf('.') !== firstDotIdx) {
      return str.slice(0, firstDotIdx + 1);
    }
    return str;
  }
  
  // Strip all non-digit characters except the first dot
  let clean = str.replace(/[^0-9.]/g, '');
  
  // If it has a dot, let's keep the user's custom dot placement
  if (clean.includes('.')) {
    const parts = clean.split('.');
    const integerPart = parts[0];
    let decimalPart = parts.slice(1).join('');
    // Limit decimal part to 3 digits for TND
    if (decimalPart.length > 3) {
      decimalPart = decimalPart.slice(0, 3);
    }
    return `${integerPart}.${decimalPart}`;
  }
  
  return clean;
}


