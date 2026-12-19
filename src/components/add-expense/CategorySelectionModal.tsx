import React from 'react';
import { motion } from 'motion/react';
import { ChevronRight, Layers, AlignLeft, Search, X, Plus, Sparkles, Check } from 'lucide-react';
import { cn, hapticFeedback } from '../../utils';
import { DynamicIcon } from '../DynamicIcon';
import { ColorPicker } from '../ColorPicker';
import { IconSelect } from '../IconSelect';
import { Category } from '../../types';
import { normalizeArabic } from '../../constants/categoryCatalog';
import { AddExpenseSubView, COMMON_INCOME_SOURCES, TransactionType } from './utils';

interface CategorySelectionModalProps {
  type: TransactionType;
  source: string;
  setSource: (src: string) => void;
  categoryId: string;
  onSelectCategory: (id: string, subcategory?: string) => void;
  setActiveView: (view: AddExpenseSubView) => void;
  categorySearchQuery: string;
  setCategorySearchQuery: (q: string) => void;
  categories: Category[];
  favoriteCategories: Category[];
  isAddingCustomCategory: boolean;
  setIsAddingCustomCategory: (val: boolean) => void;
  newCatName: string;
  setNewCatName: (n: string) => void;
  newCatColor: string;
  setNewCatColor: (c: string) => void;
  newCatIcon: string;
  setNewCatIcon: (i: string) => void;
  newCatType: 'need' | 'want' | 'saving';
  setNewCatType: (t: 'need' | 'want' | 'saving') => void;
  handleCreateCustomCategory: () => void;
}

const QUICK_CAT_SUGGESTIONS: Array<{
  name: string;
  icon: string;
  color: string;
  type: 'need' | 'want' | 'saving';
}> = [
  { name: 'مدرسة', icon: 'BookOpen', color: '#3b82f6', type: 'need' },
  { name: 'سيارة', icon: 'Car', color: '#ef4444', type: 'need' },
  { name: 'ديون', icon: 'Wallet', color: '#10b981', type: 'saving' },
  { name: 'صحة', icon: 'HeartPulse', color: '#ec4899', type: 'need' },
  { name: 'سفر', icon: 'Plane', color: '#8b5cf6', type: 'want' },
  { name: 'تسوق', icon: 'ShoppingBag', color: '#f59e0b', type: 'want' },
];

export const CategorySelectionModal: React.FC<CategorySelectionModalProps> = ({
  type,
  source,
  setSource,
  categoryId,
  onSelectCategory,
  setActiveView,
  categorySearchQuery,
  setCategorySearchQuery,
  categories,
  favoriteCategories,
  isAddingCustomCategory,
  setIsAddingCustomCategory,
  newCatName,
  setNewCatName,
  newCatColor,
  setNewCatColor,
  newCatIcon,
  setNewCatIcon,
  newCatType,
  setNewCatType,
  handleCreateCustomCategory,
}) => {
  const normQuery = normalizeArabic(categorySearchQuery);

  const filteredCategories = categories.filter((cat) => {
    if (!normQuery) return true;
    if (normalizeArabic(cat.name).includes(normQuery)) return true;
    return (cat.subcategories || []).some((sub) => normalizeArabic(sub).includes(normQuery));
  });

  const handleClose = () => {
    hapticFeedback('light');
    setCategorySearchQuery('');
    setIsAddingCustomCategory(false);
    setActiveView('main');
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: -24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -24 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className="absolute inset-0 bg-white dark:bg-surface-dark-0 z-20 flex flex-col font-tajawal"
    >
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200/80 dark:border-slate-800 shrink-0 pt-[calc(0.875rem+env(safe-area-inset-top))]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleClose}
            aria-label="العودة"
            className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <ChevronRight size={22} />
          </button>
          <h2 className="text-base md:text-lg font-black text-slate-900 dark:text-white">
            {type === 'income' ? 'اختر مصدر الدخل' : 'جميع الفئات والتصنيفات'}
          </h2>
        </div>
        {type !== 'income' && (
          <span className="text-xs font-bold text-slate-400 dark:text-slate-500 font-mono tabular-nums">
            {categories.length}
          </span>
        )}
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 md:p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        {type === 'income' ? (
          <div className="space-y-6 max-w-lg mx-auto">
            <div className="space-y-3">
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <Layers size={15} /> مصادر شائعة
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {COMMON_INCOME_SOURCES.map((src) => {
                  const isSelected = source === src.name;
                  return (
                    <button
                      type="button"
                      key={src.id}
                      onClick={() => {
                        hapticFeedback('light');
                        setSource(src.name);
                        setActiveView('main');
                      }}
                      className={cn(
                        'flex items-center gap-2.5 px-3.5 py-3 rounded-xl text-xs font-bold transition-all border cursor-pointer',
                        isSelected
                          ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm shadow-emerald-600/20'
                          : 'bg-slate-50 dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-emerald-400/60'
                      )}
                    >
                      <DynamicIcon name={src.icon} size={16} />
                      <span>{src.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3">
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <AlignLeft size={15} /> مصدر مخصص
              </label>
              <input
                type="text"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && source.trim()) {
                    e.preventDefault();
                    setActiveView('main');
                  }
                }}
                placeholder="أدخل مصدر الدخل..."
                className="input-field"
              />
              <button
                type="button"
                onClick={() => {
                  hapticFeedback('light');
                  setActiveView('main');
                }}
                disabled={!source.trim()}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black disabled:opacity-50 shadow-sm shadow-emerald-600/20 transition-all text-sm cursor-pointer"
              >
                تأكيد المصدر
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Search & Add custom trigger */}
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <input
                  type="text"
                  autoFocus
                  placeholder="ابحث عن فئة أو تصنيف فرعي..."
                  value={categorySearchQuery}
                  onChange={(e) => setCategorySearchQuery(e.target.value)}
                  className="input-field pr-10 pl-9"
                />
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
                {categorySearchQuery && (
                  <button
                    type="button"
                    aria-label="مسح البحث"
                    onClick={() => setCategorySearchQuery('')}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>

              {!isAddingCustomCategory && (
                <button
                  type="button"
                  onClick={() => {
                    hapticFeedback('light');
                    setIsAddingCustomCategory(true);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors shrink-0 cursor-pointer"
                >
                  <Plus size={15} />
                  <span>فئة جديدة</span>
                </button>
              )}
            </div>

            {/* Inline custom category form */}
            {isAddingCustomCategory && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-slate-50 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 p-4 rounded-2xl space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-800 dark:text-slate-100">
                    إنشاء تصنيف مخصص جديد
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsAddingCustomCategory(false)}
                    className="p-1.5 hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                  >
                    <X size={15} />
                  </button>
                </div>

                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="اسم التصنيف (مثل: مدرسة، سيارة)..."
                  className="input-field bg-white dark:bg-slate-950/60"
                />

                <div className="flex flex-wrap gap-1.5">
                  {QUICK_CAT_SUGGESTIONS.map((tmpl) => (
                    <button
                      type="button"
                      key={tmpl.name}
                      onClick={() => {
                        hapticFeedback('light');
                        setNewCatName(tmpl.name);
                        setNewCatIcon(tmpl.icon);
                        setNewCatColor(tmpl.color);
                        setNewCatType(tmpl.type);
                      }}
                      className={cn(
                        'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-all cursor-pointer',
                        newCatName === tmpl.name
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-emerald-400/60'
                      )}
                    >
                      <DynamicIcon name={tmpl.icon} size={12} />
                      <span>{tmpl.name}</span>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">النوع</span>
                    <select
                      value={newCatType}
                      onChange={(e) => setNewCatType(e.target.value as 'need' | 'want' | 'saving')}
                      className="input-field bg-white dark:bg-slate-950/60 py-2 text-xs"
                    >
                      <option value="need">احتياجات أساسية</option>
                      <option value="want">رغبات ونمط حياة</option>
                      <option value="saving">ادخار واستثمار</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">اللون</span>
                    <ColorPicker value={newCatColor} onChange={setNewCatColor} compact />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">الأيقونة</span>
                    <IconSelect
                      value={newCatIcon}
                      onChange={setNewCatIcon}
                      accentColor={newCatColor}
                      className="w-full !h-[38px]"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCreateCustomCategory}
                  disabled={!newCatName.trim()}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Check size={15} />
                  <span>حفظ واختيار التصنيف</span>
                </button>
              </motion.div>
            )}

            {/* Most used strip */}
            {favoriteCategories.length > 0 && !normQuery && (
              <div className="space-y-2.5">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Sparkles size={12} className="text-emerald-500" />
                  الأكثر استخداماً (آخر 30 يوماً)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {favoriteCategories.map((cat) => {
                    const isSelected = categoryId === cat.id;
                    return (
                      <button
                        type="button"
                        key={`fav-${cat.id}`}
                        onClick={() => {
                          hapticFeedback('light');
                          onSelectCategory(cat.id);
                          setCategorySearchQuery('');
                          setActiveView('main');
                        }}
                        className={cn(
                          'flex items-center gap-2.5 p-2.5 rounded-xl border transition-all cursor-pointer text-right',
                          isSelected
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-400 dark:border-emerald-700'
                            : 'bg-slate-50 dark:bg-slate-900 border-slate-200/70 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        )}
                      >
                        <span
                          className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0"
                          style={{ backgroundColor: cat.color }}
                        >
                          <DynamicIcon name={cat.icon || 'Circle'} size={17} />
                        </span>
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                          {cat.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* All categories grid */}
            <div className="space-y-2.5">
              {!normQuery && favoriteCategories.length > 0 && (
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
                  كل الفئات
                </span>
              )}
              {filteredCategories.length === 0 ? (
                <div className="py-10 text-center text-xs font-bold text-slate-400 dark:text-slate-500 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-200/60 dark:border-slate-800">
                  لا توجد فئات مطابقة لبحثك
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                  {filteredCategories.map((cat) => {
                    const isSelected = categoryId === cat.id;
                    const matchedSub = normQuery
                      ? (cat.subcategories || []).find((s) => normalizeArabic(s).includes(normQuery))
                      : undefined;
                    return (
                      <button
                        type="button"
                        key={cat.id}
                        onClick={() => {
                          hapticFeedback('light');
                          onSelectCategory(cat.id, matchedSub);
                          setCategorySearchQuery('');
                          setActiveView('main');
                        }}
                        className={cn(
                          'flex flex-col items-center gap-1.5 p-3 rounded-2xl border transition-all cursor-pointer group',
                          isSelected
                            ? 'bg-slate-900 dark:bg-white border-slate-900 dark:border-white shadow-sm'
                            : 'bg-slate-50/80 dark:bg-slate-900/70 border-slate-200/70 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        )}
                      >
                        <div
                          className="w-11 h-11 rounded-xl flex items-center justify-center text-white transition-transform group-hover:scale-105 shrink-0"
                          style={{ backgroundColor: cat.color }}
                        >
                          <DynamicIcon name={cat.icon || 'Circle'} size={21} />
                        </div>
                        <span
                          className={cn(
                            'text-[11px] font-bold text-center line-clamp-2 leading-tight',
                            isSelected ? 'text-white dark:text-slate-900' : 'text-slate-700 dark:text-slate-200'
                          )}
                        >
                          {cat.name}
                        </span>
                        {matchedSub ? (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 truncate max-w-full">
                            {matchedSub}
                          </span>
                        ) : (cat.subcategories?.length || 0) > 0 ? (
                          <span
                            className={cn(
                              'text-[9px] font-semibold -mt-0.5',
                              isSelected ? 'text-slate-300 dark:text-slate-600' : 'text-slate-400'
                            )}
                          >
                            {cat.subcategories!.length} فرعي
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
};
