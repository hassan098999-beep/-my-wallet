import React, { useMemo, useState } from 'react';
import { Check, Copy, Eye, EyeOff, MessageCircle, Share2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn, formatCurrency, hapticFeedback } from '../../utils';
import { CategoryBreakdownItem } from '../../utils/monthlyAnalytics';

interface MonthlyShareCardProps {
  monthLabel: string;
  rangeLabel: string;
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  savingsRate: number | null;
  budgetLimit: number;
  topCategories: CategoryBreakdownItem[];
  currency: string;
  hideBalances?: boolean;
}

export const MonthlyShareCard: React.FC<MonthlyShareCardProps> = ({
  monthLabel,
  rangeLabel,
  totalIncome,
  totalExpense,
  netBalance,
  savingsRate,
  budgetLimit,
  topCategories,
  currency,
  hideBalances = false,
}) => {
  const [copied, setCopied] = useState(false);
  const [maskAmounts, setMaskAmounts] = useState(hideBalances);

  // Keep local mask synced when global privacy setting is turned ON
  React.useEffect(() => {
    if (hideBalances) {
      setMaskAmounts(true);
    } else {
      setMaskAmounts(false);
    }
  }, [hideBalances]);

  const budgetUsagePct = budgetLimit > 0 ? Math.round((totalExpense / budgetLimit) * 100) : null;
  const formatVal = (val: number) => (maskAmounts ? '•••' : formatCurrency(val, currency));

  const shareText = useMemo(() => {
    const lines: string[] = [
      `📊 ملخص مصاريفي — ${monthLabel}`,
      `(${rangeLabel})`,
      '',
      `💰 الدخل: ${formatVal(totalIncome)}`,
      `💸 المصاريف: ${formatVal(totalExpense)}`,
      `${netBalance >= 0 ? '✅' : '⚠️'} الصافي: ${netBalance >= 0 ? '+' : '-'}${formatVal(Math.abs(netBalance))}`,
    ];

    if (savingsRate !== null) {
      lines.push(`📈 نسبة الادخار: ${savingsRate}%`);
    }

    if (budgetUsagePct !== null) {
      lines.push(`🎯 استهلاك الميزانية: ${budgetUsagePct}% (من ${formatVal(budgetLimit)})`);
    }

    if (topCategories.length > 0) {
      lines.push('');
      lines.push('🏆 أعلى الفئات إنفاقاً:');
      topCategories.slice(0, 3).forEach((cat, idx) => {
        const pct = totalExpense > 0 ? Math.round((cat.value / totalExpense) * 100) : 0;
        lines.push(`${idx + 1}. ${cat.name}: ${formatVal(cat.value)} (${pct}%)`);
      });
    }

    lines.push('');
    lines.push('— تم التلخيص عبر تطبيق مصاريفي');
    return lines.join('\n');
  }, [
    monthLabel,
    rangeLabel,
    totalIncome,
    totalExpense,
    netBalance,
    savingsRate,
    budgetUsagePct,
    budgetLimit,
    topCategories,
    maskAmounts,
    currency,
  ]);

  const handleCopy = async () => {
    hapticFeedback('light');
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareText);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = shareText;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      toast.success('تم نسخ ملخص الشهر بنجاح');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('تعذر نسخ الملخص');
    }
  };

  const handleWhatsAppShare = () => {
    hapticFeedback('light');
    const url = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleNativeShare = async () => {
    hapticFeedback('light');
    try {
      await navigator.share({
        title: `ملخص مصاريفي — ${monthLabel}`,
        text: shareText,
      });
    } catch {
      // User cancelled share dialog
    }
  };

  return (
    <section
      className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-6 shadow-xs space-y-4"
      dir="rtl"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <MessageCircle size={18} />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              مشاركة ملخص الشهر
            </h3>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              انسخ البطاقة أو أرسلها مباشرة عبر واتساب
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            hapticFeedback('light');
            setMaskAmounts((prev) => !prev);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
        >
          {maskAmounts ? <Eye size={13} /> : <EyeOff size={13} />}
          <span>{maskAmounts ? 'إظهار الأرقام' : 'إخفاء الأرقام'}</span>
        </button>
      </div>

      {/* Styled Preview Card */}
      <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 text-white p-4 sm:p-5 border border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
          <div>
            <p className="text-xs font-black text-emerald-400">مصاريفي • ملخص {monthLabel}</p>
            <p className="text-[10px] text-slate-400">{rangeLabel}</p>
          </div>
          {savingsRate !== null && (
            <span
              className={cn(
                'px-2 py-0.5 rounded-full text-[10px] font-black',
                savingsRate >= 0
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-rose-500/20 text-rose-300'
              )}
            >
              ادخار {savingsRate}%
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="bg-white/5 rounded-xl p-2">
            <p className="text-[10px] text-slate-400 font-bold mb-0.5">الدخل</p>
            <p dir="ltr" className="text-xs sm:text-sm font-mono tabular-nums font-black text-emerald-300 truncate">
              {formatVal(totalIncome)}
            </p>
          </div>
          <div className="bg-white/5 rounded-xl p-2">
            <p className="text-[10px] text-slate-400 font-bold mb-0.5">المصاريف</p>
            <p dir="ltr" className="text-xs sm:text-sm font-mono tabular-nums font-black text-rose-300 truncate">
              {formatVal(totalExpense)}
            </p>
          </div>
          <div className="bg-white/5 rounded-xl p-2">
            <p className="text-[10px] text-slate-400 font-bold mb-0.5">الصافي</p>
            <p
              dir="ltr"
              className={cn(
                'text-xs sm:text-sm font-mono tabular-nums font-black truncate',
                netBalance >= 0 ? 'text-white' : 'text-amber-300'
              )}
            >
              {netBalance >= 0 ? '+' : '-'}
              {formatVal(Math.abs(netBalance))}
            </p>
          </div>
        </div>

        {topCategories.length > 0 && (
          <div className="pt-2 border-t border-white/10 space-y-1.5">
            <p className="text-[10px] font-bold text-slate-400">أعلى الفئات إنفاقاً:</p>
            <div className="flex flex-wrap gap-1.5">
              {topCategories.slice(0, 3).map((cat) => {
                const pct = totalExpense > 0 ? Math.round((cat.value / totalExpense) * 100) : 0;
                return (
                  <span
                    key={cat.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/8 text-[11px] font-bold text-slate-100"
                  >
                    <span>{cat.name}</span>
                    <span dir="ltr" className="font-mono tabular-nums text-[10px] text-emerald-300">
                      {pct}%
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleWhatsAppShare}
          className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold transition-colors cursor-pointer"
        >
          <MessageCircle size={15} />
          <span>مشاركة عبر واتساب</span>
        </button>

        <button
          type="button"
          onClick={handleCopy}
          className={cn(
            'flex-1 min-w-[120px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer',
            copied
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
          )}
        >
          {copied ? <Check size={15} /> : <Copy size={15} />}
          <span>{copied ? 'تم النسخ!' : 'نسخ الملخص'}</span>
        </button>

        {canNativeShare && (
          <button
            type="button"
            onClick={handleNativeShare}
            aria-label="مشاركة عبر التطبيقات"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60 text-xs font-extrabold transition-colors cursor-pointer"
          >
            <Share2 size={15} />
            <span>مشاركة</span>
          </button>
        )}
      </div>
    </section>
  );
};

export default MonthlyShareCard;
