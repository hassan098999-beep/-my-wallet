import React from 'react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { ChartPie } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import CategoryManager from './settings/CategoryManager';
import { useAppContext } from '../store/AppContext';

export const Categories: React.FC = () => {
  const { categories } = useAppContext();

  const totalSubcategories = categories.reduce(
    (sum, cat) => sum + (cat.subcategories?.length || 0),
    0
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="w-full pb-24 font-tajawal text-right"
      dir="rtl"
    >
      <PageHeader
        title="إدارة فئات المصاريف"
        badge={`${categories.length} فئة · ${totalSubcategories} فرعي`}
        subtitle="خصّص فئاتك اليومية بمكتبة رموز عربية وألوان متنوعة، وأضف أو عدّل التصنيفات الفرعية بدقة لتسهيل تتبع مصاريفك."
        action={
          <Link
            to="/budget"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-400 text-slate-700 dark:text-slate-200 text-xs font-bold shadow-2xs transition-colors"
          >
            <ChartPie size={15} className="text-emerald-600 dark:text-emerald-400" />
            <span>ضبط الميزانية</span>
          </Link>
        }
      />

      <CategoryManager />
    </motion.div>
  );
};

export default Categories;
