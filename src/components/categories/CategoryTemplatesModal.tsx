import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check, Plus, Search, Sparkles, X, GitMerge } from 'lucide-react';
import { Category } from '../../types';
import {
  CATEGORY_TEMPLATES,
  CATEGORY_TYPE_META,
  CategoryTemplate,
  CategoryType,
  normalizeArabic,
  normalizeCategoryName,
} from '../../constants/categoryCatalog';
import { DynamicIcon } from '../DynamicIcon';
import { cn } from '../../utils';

interface CategoryTemplatesModalProps {
  isOpen: boolean;
  existingCategories: Category[];
  onClose: () => void;
  onAddTemplates: (templates: CategoryTemplate[]) => void;
  onMergeSubcategories: (categoryId: string, missingSubcategories: string[]) => void;
}

export const CategoryTemplatesModal: React.FC<CategoryTemplatesModalProps> = ({
  isOpen,
  existingCategories,
  onClose,
  onAddTemplates,
  onMergeSubcategories,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | CategoryType>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    if (isOpen) {
      setSearch('');
      setTypeFilter('all');
      setSelectedIds([]);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const existingByNorm = useMemo(() => {
    const map = new Map<string, Category>();
    for (const cat of existingCategories) {
      map.set(normalizeCategoryName(cat.name), cat);
    }
    return map;
  }, [existingCategories]);

  const enrichedTemplates = useMemo(() => {
    const cleanQuery = normalizeArabic(search);
    return CATEGORY_TEMPLATES.filter((tpl) => {
      if (typeFilter !== 'all' && tpl.type !== typeFilter) return false;
      if (!cleanQuery) return true;
      const hay = normalizeArabic(
        `${tpl.name} ${tpl.description} ${tpl.subcategories.join(' ')} ${tpl.tags.join(' ')}`
      );
      return hay.includes(cleanQuery);
    }).map((tpl) => {
      const existing = existingByNorm.get(normalizeCategoryName(tpl.name));
      const existingSubNorm = new Set((existing?.subcategories || []).map(normalizeArabic));
      const missingSubcategories = existing
        ? tpl.subcategories.filter((s) => !existingSubNorm.has(normalizeArabic(s)))
        : tpl.subcategories;
      return { tpl, existing, missingSubcategories };
    });
  }, [search, typeFilter, existingByNorm]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleConfirmAdd = () => {
    const chosen = CATEGORY_TEMPLATES.filter((t) => selectedIds.includes(t.id));
    if (chosen.length === 0) return;
    onAddTemplates(chosen);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[115] flex items-end sm:items-center justify-center sm:p-4 font-tajawal"
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-labelledby="templates-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            className="relative z-10 w-full sm:max-w-3xl max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xl overflow-hidden text-right"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Sparkles size={20} />
                </div>
                <div>
                  <h3 id="templates-modal-title" className="text-base font-black text-slate-900 dark:text-white">
                    مكتبة الفئات والتصنيفات الجاهزة
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    اختر فئة أو أكثر لإضافتها فوراً مع رموزها وتصنيفاتها الفرعية المقترحة
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Search & Filter Bar */}
            <div className="px-5 py-3 bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row gap-2.5 shrink-0">
              <div className="relative flex-1">
                <Search size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ابحث في الفئات أو التصنيفات الفرعية (مثل: قهوة، سيارة، حيوانات)..."
                  className="w-full pr-9 pl-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-white outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'all', label: 'الكل' },
                    { id: 'need', label: 'احتياجات' },
                    { id: 'want', label: 'رغبات' },
                    { id: 'saving', label: 'ادخار' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTypeFilter(tab.id)}
                    className={cn(
                      'px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border',
                      typeFilter === tab.id
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Templates Grid */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-5">
              {enrichedTemplates.length === 0 ? (
                <div className="text-center py-12 text-slate-400 text-xs font-bold">
                  لا توجد قوالب مطابقة لبحثك
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {enrichedTemplates.map(({ tpl, existing, missingSubcategories }) => {
                    const isSelected = selectedIds.includes(tpl.id);
                    const meta = CATEGORY_TYPE_META[tpl.type];
                    const isFullyAdded = Boolean(existing && missingSubcategories.length === 0);

                    return (
                      <div
                        key={tpl.id}
                        onClick={() => {
                          if (!existing) toggleSelect(tpl.id);
                        }}
                        className={cn(
                          'p-3.5 rounded-2xl border-2 transition-all flex flex-col gap-2.5 text-right',
                          existing
                            ? 'bg-slate-50/80 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-800'
                            : isSelected
                            ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-500 shadow-sm cursor-pointer'
                            : 'bg-white dark:bg-slate-900 border-slate-200/70 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700 cursor-pointer'
                        )}
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm"
                              style={{ backgroundColor: tpl.color }}
                            >
                              <DynamicIcon name={tpl.icon} size={19} animate={false} />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
                                  {tpl.name}
                                </h4>
                                <span className={cn('text-[10px] font-bold px-1.5 py-0.5 rounded-md border', meta.badgeClass)}>
                                  {meta.shortLabel}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium line-clamp-1 mt-0.5">
                                {tpl.description}
                              </p>
                            </div>
                          </div>

                          {existing ? (
                            isFullyAdded ? (
                              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-black shrink-0">
                                <Check size={12} strokeWidth={3} />
                                مضافة
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onMergeSubcategories(existing.id, missingSubcategories);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-black shrink-0 cursor-pointer transition-colors"
                              >
                                <GitMerge size={11} />
                                دمج +{missingSubcategories.length}
                              </button>
                            )
                          ) : (
                            <div
                              className={cn(
                                'w-6 h-6 rounded-lg flex items-center justify-center border-2 shrink-0 transition-all',
                                isSelected
                                  ? 'bg-emerald-600 border-emerald-600 text-white'
                                  : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900'
                              )}
                            >
                              {isSelected ? <Check size={14} strokeWidth={3} /> : <Plus size={12} className="text-slate-400" />}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-1">
                          {tpl.subcategories.slice(0, 6).map((sub) => (
                            <span
                              key={sub}
                              className="px-2 py-0.5 rounded-lg bg-slate-100/90 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-semibold"
                            >
                              {sub}
                            </span>
                          ))}
                          {tpl.subcategories.length > 6 && (
                            <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-400 text-[10px] font-bold">
                              +{tpl.subcategories.length - 6}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3 shrink-0">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                {selectedIds.length > 0
                  ? `تم تحديد ${selectedIds.length} ${selectedIds.length === 1 ? 'فئة' : 'فئات'}`
                  : 'اضغط على أي فئة جديدة لتحديدها'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-black cursor-pointer transition-colors"
                >
                  إغلاق
                </button>
                <button
                  type="button"
                  disabled={selectedIds.length === 0}
                  onClick={handleConfirmAdd}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-black shadow-md shadow-emerald-600/20 flex items-center gap-1.5 cursor-pointer transition-all"
                >
                  <Plus size={15} />
                  <span>إضافة المحدد ({selectedIds.length})</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
