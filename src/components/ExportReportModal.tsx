import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import toast from 'react-hot-toast';
import { format, parseISO, subMonths, addMonths } from 'date-fns';
import { ar } from 'date-fns/locale';
import {
  FileText,
  FileSpreadsheet,
  X,
  Download,
  Share2,
  Copy,
  Printer,
  ChevronRight,
  ChevronLeft,
  Loader2,
  Check,
  AlertCircle,
} from 'lucide-react';
import { useAppContext } from '../store/AppContext';
import { cn, formatCurrency, getBudgetMonth, hapticFeedback } from '../utils';
import {
  buildFinancialReport,
  buildShareableTextSummary,
  canBrowserShareFiles,
  generateReportExcel,
  ReportPeriodType,
  shareOrDownloadReportFile,
  triggerBlobDownload,
} from '../utils/reportExport';
import { generateReportPdf, printReportPdf } from '../utils/reportPdfExport';

export interface ExportReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMonth?: string;
  initialPeriodType?: ReportPeriodType;
  initialCustomStart?: string;
  initialCustomEnd?: string;
  defaultTitle?: string;
}

const PERIOD_OPTIONS: { id: ReportPeriodType; label: string }[] = [
  { id: 'month', label: 'شهر محدد' },
  { id: '3m', label: '3 أشهر' },
  { id: '6m', label: '6 أشهر' },
  { id: 'year', label: 'السنة' },
  { id: 'custom', label: 'مخصص' },
];

type SectionKey =
  | 'includeSummary'
  | 'includeCategories'
  | 'includeBudget'
  | 'includeMonthlyTrend'
  | 'includeHealthScore'
  | 'includeGoals'
  | 'includeTransactions'
  | 'includeIncome';

const SECTION_ITEMS: { key: SectionKey; label: string }[] = [
  { key: 'includeSummary', label: 'الملخص والمؤشرات' },
  { key: 'includeCategories', label: 'توزيع الفئات' },
  { key: 'includeBudget', label: 'مقارنة الميزانية' },
  { key: 'includeMonthlyTrend', label: 'التحليل الشهري' },
  { key: 'includeHealthScore', label: 'الصحة المالية' },
  { key: 'includeGoals', label: 'أهداف الادخار' },
  { key: 'includeTransactions', label: 'سجل المصاريف' },
  { key: 'includeIncome', label: 'سجل الدخل' },
];

type BusyAction = null | 'pdf' | 'excel' | 'share-pdf' | 'print';

export const ExportReportModal: React.FC<ExportReportModalProps> = ({
  isOpen,
  onClose,
  initialMonth,
  initialPeriodType = 'month',
  initialCustomStart,
  initialCustomEnd,
  defaultTitle = 'التقرير المالي والتحليلات الشهرية',
}) => {
  const {
    expenses,
    income,
    categories,
    accounts,
    budgets,
    goals,
    recurringExpenses,
    currency,
    firstDayOfMonth,
    userName,
  } = useAppContext();

  const defaultMonth = initialMonth || getBudgetMonth(new Date(), firstDayOfMonth || 1);

  const [periodType, setPeriodType] = useState<ReportPeriodType>(initialPeriodType);
  const [selectedMonth, setSelectedMonth] = useState<string>(defaultMonth);
  const [customStart, setCustomStart] = useState<string>(
    initialCustomStart || format(new Date(new Date().getFullYear(), new Date().getMonth(), 1), 'yyyy-MM-dd')
  );
  const [customEnd, setCustomEnd] = useState<string>(
    initialCustomEnd || format(new Date(), 'yyyy-MM-dd')
  );
  const [sections, setSections] = useState<Record<SectionKey, boolean>>({
    includeSummary: true,
    includeCategories: true,
    includeBudget: true,
    includeMonthlyTrend: true,
    includeHealthScore: true,
    includeGoals: true,
    includeTransactions: true,
    includeIncome: true,
  });
  const [busy, setBusy] = useState<BusyAction>(null);

  const supportsFileShare = useMemo(() => canBrowserShareFiles('application/pdf'), []);

  // Re-sync period when modal opens
  useEffect(() => {
    if (!isOpen) return;
    setPeriodType(initialPeriodType);
    setSelectedMonth(initialMonth || getBudgetMonth(new Date(), firstDayOfMonth || 1));
    if (initialCustomStart) setCustomStart(initialCustomStart);
    if (initialCustomEnd) setCustomEnd(initialCustomEnd);
  }, [isOpen, initialPeriodType, initialMonth, initialCustomStart, initialCustomEnd, firstDayOfMonth]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, busy, onClose]);

  const monthDisplayLabel = useMemo(() => {
    try {
      const d = parseISO(`${selectedMonth}-01`);
      if (periodType === 'year') return `سنة ${d.getFullYear()}`;
      return format(d, 'MMMM yyyy', { locale: ar });
    } catch {
      return selectedMonth;
    }
  }, [selectedMonth, periodType]);

  const report = useMemo(() => {
    if (!isOpen) return null;
    return buildFinancialReport({
      expenses,
      income,
      categories,
      accounts,
      budgets,
      goals,
      recurringExpenses,
      options: {
        periodType,
        selectedMonth,
        customStart,
        customEnd,
        ...sections,
        reportTitle: defaultTitle,
        userName,
        currency,
        firstDayOfMonth: firstDayOfMonth || 1,
      },
    });
  }, [
    isOpen,
    expenses,
    income,
    categories,
    accounts,
    budgets,
    goals,
    recurringExpenses,
    periodType,
    selectedMonth,
    customStart,
    customEnd,
    sections,
    defaultTitle,
    userName,
    currency,
    firstDayOfMonth,
  ]);

  const shiftMonth = (delta: number) => {
    try {
      const d = parseISO(`${selectedMonth}-01`);
      const next = delta > 0 ? addMonths(d, delta) : subMonths(d, Math.abs(delta));
      setSelectedMonth(format(next, 'yyyy-MM'));
      hapticFeedback('light');
    } catch {}
  };

  const toggleSection = (key: SectionKey) => {
    hapticFeedback('light');
    setSections((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      // Ensure at least one section remains selected
      const anyChecked = Object.values(next).some(Boolean);
      if (!anyChecked) {
        toast.error('يجب اختيار قسم واحد على الأقل للتصدير');
        return prev;
      }
      return next;
    });
  };

  const handleDownloadPdf = async () => {
    if (!report || busy) return;
    setBusy('pdf');
    hapticFeedback('medium');
    try {
      const generated = await generateReportPdf(report);
      triggerBlobDownload(generated.blob, generated.filename);
      toast.success(`تم تحميل التقرير بصيغة PDF (${generated.pageCount} صفحة)`);
    } catch (err) {
      console.error('PDF export failed:', err);
      toast.error('تعذر إنشاء ملف PDF، يمكنك استخدام خيار الطباعة كبديل');
    } finally {
      setBusy(null);
    }
  };

  const handleDownloadExcel = async () => {
    if (!report || busy) return;
    setBusy('excel');
    hapticFeedback('medium');
    try {
      const generated = await generateReportExcel(report);
      triggerBlobDownload(generated.blob, generated.filename);
      toast.success('تم تحميل التقرير بصيغة Excel (.xlsx) بنجاح');
    } catch (err) {
      console.error('Excel export failed:', err);
      toast.error('تعذر إنشاء ملف Excel');
    } finally {
      setBusy(null);
    }
  };

  const handleSharePdf = async () => {
    if (!report || busy) return;
    setBusy('share-pdf');
    hapticFeedback('medium');
    try {
      const generated = await generateReportPdf(report);
      const summary = buildShareableTextSummary(report);
      const result = await shareOrDownloadReportFile(generated, report.title, summary);
      if (result === 'shared') {
        toast.success('تمت مشاركة التقرير بنجاح');
      } else if (result === 'downloaded') {
        toast.success('تم تحميل ملف PDF لتسهيل مشاركته');
      }
    } catch (err) {
      console.error('Share PDF failed:', err);
      toast.error('تعذر مشاركة ملف PDF');
    } finally {
      setBusy(null);
    }
  };

  const handleCopySummary = async () => {
    if (!report) return;
    hapticFeedback('light');
    const summary = buildShareableTextSummary(report);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(summary);
      } else {
        const ta = document.createElement('textarea');
        ta.value = summary;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      toast.success('تم نسخ ملخص التقرير — جاهز للصق والمشاركة');
    } catch {
      toast.error('تعذر نسخ الملخص');
    }
  };

  const handlePrint = async () => {
    if (!report || busy) return;
    setBusy('print');
    hapticFeedback('light');
    try {
      await printReportPdf(report);
    } catch (err) {
      console.error('Print failed:', err);
      toast.error('تعذر فتح نافذة الطباعة');
    } finally {
      setBusy(null);
    }
  };

  const totalOps = report ? report.kpis.expenseCount + report.kpis.incomeCount : 0;

  return (
    <AnimatePresence>
      {isOpen && report && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 font-tajawal"
          dir="rtl"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              if (!busy) onClose();
            }}
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="تصدير التقرير المالي"
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 w-full max-w-xl max-h-[92vh] overflow-y-auto custom-scrollbar bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-6 text-right space-y-5"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Download size={22} />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                    تصدير التقرير المالي
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold mt-0.5">
                    حمّل ملخص المصاريف والتحليلات بصيغة PDF أو Excel جاهزة للمشاركة
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={!!busy}
                aria-label="إغلاق"
                onClick={onClose}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40"
              >
                <X size={18} />
              </button>
            </div>

            {/* Period Selector */}
            <div className="space-y-3">
              <label className="block text-xs font-black text-slate-700 dark:text-slate-200">
                اختر فترة التقرير
              </label>

              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl overflow-x-auto no-scrollbar">
                {PERIOD_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!!busy}
                    onClick={() => {
                      hapticFeedback('light');
                      setPeriodType(opt.id);
                    }}
                    className={cn(
                      'flex-1 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer',
                      periodType === opt.id
                        ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs font-black'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {periodType === 'custom' ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="block text-[11px] font-bold text-slate-500 mb-1">من تاريخ</span>
                    <input
                      type="date"
                      value={customStart}
                      disabled={!!busy}
                      onChange={(e) => setCustomStart(e.target.value)}
                      className="input-field text-xs font-mono"
                    />
                  </div>
                  <div>
                    <span className="block text-[11px] font-bold text-slate-500 mb-1">إلى تاريخ</span>
                    <input
                      type="date"
                      value={customEnd}
                      disabled={!!busy}
                      onChange={(e) => setCustomEnd(e.target.value)}
                      className="input-field text-xs font-mono"
                    />
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 rounded-2xl px-2.5 py-1.5">
                  <button
                    type="button"
                    disabled={!!busy}
                    aria-label="الفترة السابقة"
                    onClick={() => shiftMonth(periodType === 'year' ? -12 : -1)}
                    className="p-2 rounded-xl text-slate-500 hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    <ChevronRight size={16} />
                  </button>

                  <div className="relative text-center px-3">
                    <div className="text-xs font-black text-slate-900 dark:text-white">
                      {periodType === 'month' || periodType === 'year'
                        ? monthDisplayLabel
                        : `حتى ${monthDisplayLabel}`}
                    </div>
                    <div className="text-[10px] font-bold text-slate-400 font-mono" dir="ltr">
                      {report.rangeLabel}
                    </div>
                    {periodType !== 'year' && (
                      <input
                        type="month"
                        value={selectedMonth}
                        disabled={!!busy}
                        onChange={(e) => {
                          if (e.target.value) setSelectedMonth(e.target.value);
                        }}
                        aria-label="اختر الشهر"
                        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                      />
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={!!busy}
                    aria-label="الفترة التالية"
                    onClick={() => shiftMonth(periodType === 'year' ? 12 : 1)}
                    className="p-2 rounded-xl text-slate-500 hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    <ChevronLeft size={16} />
                  </button>
                </div>
              )}
            </div>

            {/* Live Preview Strip */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                <span>معاينة سريعة للبيانات</span>
                <span className="font-mono">{totalOps} عملية • {report.categories.filter((c) => c.value > 0).length} فئة</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-white dark:bg-slate-900 rounded-xl p-2.5 border border-slate-100 dark:border-slate-800">
                  <span className="block text-[10px] font-bold text-slate-400">الدخل</span>
                  <span className="block text-xs font-black font-mono text-emerald-600 dark:text-emerald-400 mt-0.5 truncate" dir="ltr">
                    {formatCurrency(report.kpis.totalIncome, currency)}
                  </span>
                </div>
                <div className="bg-white dark:bg-slate-900 rounded-xl p-2.5 border border-slate-100 dark:border-slate-800">
                  <span className="block text-[10px] font-bold text-slate-400">المصاريف</span>
                  <span className="block text-xs font-black font-mono text-rose-600 dark:text-rose-400 mt-0.5 truncate" dir="ltr">
                    {formatCurrency(report.kpis.totalExpense, currency)}
                  </span>
                </div>
                <div className="bg-white dark:bg-slate-900 rounded-xl p-2.5 border border-slate-100 dark:border-slate-800">
                  <span className="block text-[10px] font-bold text-slate-400">الصافي</span>
                  <span
                    className={cn(
                      'block text-xs font-black font-mono mt-0.5 truncate',
                      report.kpis.netSavings >= 0
                        ? 'text-indigo-600 dark:text-indigo-400'
                        : 'text-rose-600 dark:text-rose-400'
                    )}
                    dir="ltr"
                  >
                    {formatCurrency(report.kpis.netSavings, currency)}
                  </span>
                </div>
              </div>
              {!report.hasAnyActivity && (
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 rounded-xl border border-amber-200/70 dark:border-amber-900/50">
                  <AlertCircle size={14} className="shrink-0" />
                  <span>لا توجد عمليات مسجلة في هذه الفترة حالياً، يمكنك اختيار شهر آخر أو تصدير التقرير فارغاً.</span>
                </div>
              )}
            </div>

            {/* Section Toggles */}
            <div className="space-y-2.5">
              <label className="block text-xs font-black text-slate-700 dark:text-slate-200">
                الأقسام المضمنة في التقرير
              </label>
              <div className="flex flex-wrap gap-2">
                {SECTION_ITEMS.map((item) => {
                  const active = sections[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      disabled={!!busy}
                      onClick={() => toggleSection(item.key)}
                      className={cn(
                        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer',
                        active
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                          : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                      )}
                    >
                      <span
                        className={cn(
                          'w-3.5 h-3.5 rounded flex items-center justify-center',
                          active ? 'bg-emerald-500 text-white' : 'border border-slate-300 dark:border-slate-600'
                        )}
                      >
                        {active && <Check size={10} strokeWidth={3} />}
                      </span>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary Export Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={!!busy}
                onClick={handleDownloadPdf}
                className="flex items-center gap-3 p-4 rounded-2xl bg-rose-600 hover:bg-rose-700 active:scale-[0.99] text-white shadow-lg shadow-rose-600/20 transition-all cursor-pointer disabled:opacity-60 text-right"
              >
                <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  {busy === 'pdf' ? <Loader2 size={20} className="animate-spin" /> : <FileText size={20} />}
                </div>
                <div className="min-w-0">
                  <span className="block text-sm font-black">
                    {busy === 'pdf' ? 'جاري تجهيز PDF...' : 'تحميل بصيغة PDF'}
                  </span>
                  <span className="block text-[10px] font-semibold text-rose-100 mt-0.5">
                    تقرير منسّق للطباعة والمشاركة (A4)
                  </span>
                </div>
              </button>

              <button
                type="button"
                disabled={!!busy}
                onClick={handleDownloadExcel}
                className="flex items-center gap-3 p-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white shadow-lg shadow-emerald-600/20 transition-all cursor-pointer disabled:opacity-60 text-right"
              >
                <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  {busy === 'excel' ? <Loader2 size={20} className="animate-spin" /> : <FileSpreadsheet size={20} />}
                </div>
                <div className="min-w-0">
                  <span className="block text-sm font-black">
                    {busy === 'excel' ? 'جاري تجهيز Excel...' : 'تحميل بصيغة Excel'}
                  </span>
                  <span className="block text-[10px] font-semibold text-emerald-100 mt-0.5">
                    ملف XLSX متعدد الأوراق منظم للتحليل
                  </span>
                </div>
              </button>
            </div>

            {/* Secondary Share / Copy / Print Bar */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              {supportsFileShare && (
                <button
                  type="button"
                  disabled={!!busy}
                  onClick={handleSharePdf}
                  className="flex-1 min-w-[130px] py-2.5 px-3 rounded-xl text-xs font-bold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100/80 transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                >
                  {busy === 'share-pdf' ? <Loader2 size={14} className="animate-spin" /> : <Share2 size={14} />}
                  <span>مشاركة ملف PDF</span>
                </button>
              )}

              <button
                type="button"
                disabled={!!busy}
                onClick={handleCopySummary}
                className="flex-1 min-w-[130px] py-2.5 px-3 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
              >
                <Copy size={14} />
                <span>نسخ ملخص للمشاركة</span>
              </button>

              <button
                type="button"
                disabled={!!busy}
                onClick={handlePrint}
                className="py-2.5 px-3.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
              >
                {busy === 'print' ? <Loader2 size={14} className="animate-spin" /> : <Printer size={14} />}
                <span>طباعة</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default ExportReportModal;
