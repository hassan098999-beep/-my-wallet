import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sparkles, 
  TrendingDown, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  Lightbulb, 
  ArrowUpRight, 
  ShieldCheck,
  BarChart3
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell
} from 'recharts';
import { Expense, Category, Budget, AISavingsTip } from '../../types';
import { generateAISavingsTips } from '../../services/geminiService';
import { formatCurrency, cn, hapticFeedback } from '../../utils';

interface AISavingsAdvisorProps {
  expenses: Expense[];
  categories: Category[];
  currency: string;
  budget: Budget | null;
  dailyBudget: number;
}

export const AISavingsAdvisor: React.FC<AISavingsAdvisorProps> = ({
  expenses,
  categories,
  currency,
  budget,
  dailyBudget
}) => {
  const [tips, setTips] = useState<AISavingsTip[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTips = async (force = false) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await generateAISavingsTips(expenses, categories, currency, budget, dailyBudget);
      setTips(data);
    } catch (err: any) {
      console.error('Failed to generate AI savings tips:', err);
      setError('تعذر استخراج تحليل الذكاء الاصطناعي حالياً. يرجى المحاولة لاحقاً.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTips();
  }, [expenses.length]);

  const totalPotentialSavings = tips.reduce((sum, t) => sum + (t.potentialSavings || 0), 0);

  // Prepare chart data for Recharts visualization of savings potentials
  const chartData = tips.map(tip => ({
    name: tip.categoryName,
    current: tip.currentSpend,
    savings: tip.potentialSavings,
    color: '#6366f1'
  }));

  return (
    <div className="space-y-6 font-tajawal" dir="rtl">
      {/* Header Banner */}
      <div className="bg-gradient-to-br from-indigo-900 via-indigo-950 to-slate-900 text-white p-6 sm:p-8 rounded-3xl shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-72 h-72 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="relative z-10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-white/10 border border-white/20 rounded-2xl flex items-center justify-center text-indigo-300 shadow-inner shrink-0">
              <Sparkles size={30} className="animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h3 className="text-lg sm:text-xl font-black">تحليل المصاريف الشهرية بالذكاء الاصطناعي</h3>
                <span className="px-2.5 py-0.5 bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-[10px] font-black rounded-full">Gemini Pro</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 font-medium mt-1">
                تقرير تفصيلي ذكي لتشخيص نمط الصرف واكتشاف فرص التوفير الفورية لعائلتك
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              hapticFeedback('light');
              fetchTips(true);
            }}
            disabled={isLoading}
            className="px-4 py-2.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-black rounded-2xl transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 shrink-0"
          >
            <RefreshCw className={cn("size-4", isLoading ? "animate-spin" : "")} />
            <span>تحديث التحليل</span>
          </button>
        </div>

        {/* Potential Savings Summary Pill */}
        {!isLoading && tips.length > 0 && (
          <div className="mt-6 pt-6 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white/5 border border-white/10 p-4 rounded-2xl flex items-center gap-3">
              <div className="p-2.5 bg-emerald-500/20 text-emerald-400 rounded-xl">
                <TrendingDown size={20} />
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-bold block">إجمالي الوفر المقترح شهرياً</span>
                <span className="text-base sm:text-lg font-black font-mono text-emerald-400">
                  {formatCurrency(totalPotentialSavings, currency)}
                </span>
              </div>
            </div>

            <div className="bg-white/5 border border-white/10 p-4 rounded-2xl flex items-center gap-3">
              <div className="p-2.5 bg-indigo-500/20 text-indigo-400 rounded-xl">
                <ShieldCheck size={20} />
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-bold block">مستوى كفاءة الميزانية</span>
                <span className="text-base sm:text-lg font-black text-white">
                  {totalPotentialSavings > 100 ? 'جيد جداً (فرص واعدة)' : 'مستقر ومضبوط'}
                </span>
              </div>
            </div>

            <div className="bg-white/5 border border-white/10 p-4 rounded-2xl flex items-center gap-3">
              <div className="p-2.5 bg-amber-500/20 text-amber-400 rounded-xl">
                <Lightbulb size={20} />
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-bold block">نصائح تكتيكية نشطة</span>
                <span className="text-base sm:text-lg font-black text-white font-mono">{tips.length} توصيات</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Recharts Visualization for Savings Potential by Category */}
      {!isLoading && chartData.length > 0 && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-xl">
                <BarChart3 size={18} />
              </div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white">مقارنة المصاريف الحالية مع الوفر المقترح بالذكاء الاصطناعي</h4>
            </div>
            <span className="text-xs font-mono font-bold text-slate-400">بيانات بالعملة المحلية</span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.3} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 700 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 700 }} />
                <Tooltip 
                  contentStyle={{ borderRadius: '16px', background: '#0f172a', border: 'none', color: '#fff', fontSize: '11px', fontWeight: 'bold' }}
                  formatter={(value: any, name: any) => [formatCurrency(value, currency), name === 'current' ? 'الصرف الحالي' : 'الوفر المقترح']}
                />
                <Bar dataKey="current" name="الصرف الحالي" fill="#f43f5e" radius={[4, 4, 0, 0]} barSize={16} />
                <Bar dataKey="savings" name="الوفر المقترح" fill="#10b981" radius={[4, 4, 0, 0]} barSize={16} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Loading & Error States */}
      {isLoading ? (
        <div className="p-16 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center text-center shadow-xs">
          <div className="w-16 h-16 bg-indigo-50 dark:bg-indigo-950/50 rounded-2xl flex items-center justify-center text-indigo-600 mb-4 animate-bounce">
            <Sparkles size={32} />
          </div>
          <p className="text-sm font-black text-slate-800 dark:text-slate-200">جاري تحليل تفاصيل المصاريف الشهرية عبر نموذج الذكاء الاصطناعي...</p>
          <p className="text-xs text-slate-400 mt-1">نقوم بفحص أنماط الصرف وتقديم تقرير شامل لك</p>
        </div>
      ) : error ? (
        <div className="p-8 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 rounded-3xl text-center space-y-3">
          <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
          <p className="text-sm font-bold text-rose-700 dark:text-rose-300">{error}</p>
          <button 
            onClick={() => fetchTips(true)}
            className="px-4 py-2 bg-rose-600 text-white text-xs font-black rounded-xl cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {tips.map((tip, index) => (
            <motion.div
              key={tip.id || index}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.08 }}
              className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col justify-between space-y-4 hover:border-indigo-500/50 transition-all"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 font-black text-xs flex items-center justify-center shrink-0">
                      #{index + 1}
                    </span>
                    <div>
                      <h4 className="text-sm font-black text-slate-900 dark:text-white">{tip.adviceTitle}</h4>
                      <span className="text-[11px] font-bold text-slate-400">{tip.categoryName} • {tip.periodText}</span>
                    </div>
                  </div>
                  <span className={cn(
                    "px-2.5 py-1 rounded-xl text-[10px] font-black border shrink-0",
                    tip.priority === 'high' ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 border-rose-100 dark:border-rose-900' :
                    tip.priority === 'medium' ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 border-amber-100 dark:border-amber-900' :
                    'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 border-emerald-100 dark:border-emerald-900'
                  )}>
                    {tip.impactBadge}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
                  {tip.adviceMessage}
                </p>

                {/* Trend Note */}
                <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-2">
                  <ArrowUpRight size={14} className="text-indigo-500 shrink-0" />
                  <span>{tip.trendText}</span>
                </div>

                {/* Actionable Steps */}
                <div className="space-y-2 pt-1">
                  <span className="text-[11px] font-black text-slate-800 dark:text-slate-200 block">خطوات تنفيذية مقترحة:</span>
                  <div className="space-y-1.5">
                    {(tip.actionableSteps || []).map((step, sIdx) => (
                      <div key={sIdx} className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400 font-medium">
                        <CheckCircle2 size={14} className="text-emerald-500 shrink-0 mt-0.5" />
                        <span>{step}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-mono font-bold">
                <span className="text-slate-400">الصرف الحالي: <strong className="text-slate-900 dark:text-white">{formatCurrency(tip.currentSpend, currency)}</strong></span>
                <span className="text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1 rounded-xl">
                  وفورات متوقعة: {formatCurrency(tip.potentialSavings, currency)}
                </span>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AISavingsAdvisor;
