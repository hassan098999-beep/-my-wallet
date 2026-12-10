import React, { useState } from 'react';
import { useAppContext } from '../store/AppContext';
import BudgetAlertBanner from '../components/BudgetAlertBanner';
import toast from 'react-hot-toast';
import { ChartPie, Save } from 'lucide-react';

export const Budget: React.FC = () => {
  const { budgets, setBudget } = useAppContext();
  const currentMonthStr = new Date().toISOString().substring(0, 7);
  const existingBudget = (budgets || []).find(b => b.month === currentMonthStr) || { id: 'b-' + currentMonthStr, month: currentMonthStr, amount: 1500, totalLimit: 1500, dailyLimit: 50, categoryBudgets: {} };

  const [totalLimit, setTotalLimit] = useState((existingBudget.amount || existingBudget.totalLimit || 1500).toString());

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const limit = parseFloat(totalLimit);
    if (isNaN(limit) || limit <= 0) {
      toast.error('الرجاء إدخال حد ميزانية صحيح');
      return;
    }

    await setBudget({
      id: existingBudget.id || 'b-' + currentMonthStr,
      month: currentMonthStr,
      amount: limit,
      totalLimit: limit,
      dailyLimit: limit / 30,
      categoryBudgets: existingBudget.categoryBudgets || {}
    });
    toast.success('✨ تم تحديث حد الميزانية الشهرية بنجاح');
  };

  return (
    <div className="space-y-6 font-tajawal max-w-3xl mx-auto">
      <BudgetAlertBanner />

      <div className="bg-white dark:bg-[#0c121e] rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <ChartPie size={24} />
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-900 dark:text-white">إعداد الميزانية الشهرية</h2>
            <p className="text-xs text-slate-500">حدد الحد الأقصى لنفقاتك الشهرية لتتلقى تنبيهات ذكية مبكرة</p>
          </div>
        </div>

        <form onSubmit={handleSaveBudget} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">الحد الاقصى للميزانية الشهرية (دينار تونسي)</label>
            <input
              type="number"
              step="any"
              value={totalLimit}
              onChange={(e) => setTotalLimit(e.target.value)}
              placeholder="1500"
              className="w-full px-4 py-3.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl text-lg font-black text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              required
            />
          </div>

          <button
            type="submit"
            className="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Save size={18} />
            <span>حفظ الميزانية الشهرية</span>
          </button>
        </form>
      </div>
    </div>
  );
};

export default Budget;
