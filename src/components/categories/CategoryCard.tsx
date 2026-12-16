import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  Pencil,
  Trash2,
  Plus,
  X,
  Check,
  Sparkles,
  ChevronDown,
  ChevronUp,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { Category } from '../../types';
import {
  CATEGORY_TYPE_META,
  CategoryType,
  getIconLabel,
  getSuggestedSubcategories,
} from '../../constants/categoryCatalog';
import { DynamicIcon } from '../DynamicIcon';
import { cn, formatCurrency } from '../../utils';

export interface CategoryUsageStat {
  monthlySpent: number;
  monthlyCount: number;
  totalCount: number;
  budgetLimit: number;
  subcategoryCounts: Record<string, number>;
}

interface CategoryCardProps {
  category: Category;
  stat: CategoryUsageStat;
  currency: string;
  canReorder: boolean;
  isFirst: boolean;
  isLast: boolean;
  onEdit: (category: Category) => void;
  onDelete: (category: Category) => void;
  onAddSubcategory: (categoryId: string, name: string) => void;
  onRenameSubcategory: (categoryId: string, oldName: string, newName: string) => void;
  onDeleteSubcategory: (categoryId: string, subIndex: number) => void;
  onMove: (categoryId: string, direction: 'up' | 'down') => void;
}

const VISIBLE_SUBCATS_LIMIT = 6;

export const CategoryCard: React.FC<CategoryCardProps> = ({
  category,
  stat,
  currency,
  canReorder,
  isFirst,
  isLast,
  onEdit,
  onDelete,
  onAddSubcategory,
  onRenameSubcategory,
  onDeleteSubcategory,
  onMove,
}) => {
  const [newSub, setNewSub] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingValue, setEditingValue] = useState('');

  const catType: CategoryType =
    category.type === 'want' || category.type === 'saving' ? category.type : 'need';
  const meta = CATEGORY_TYPE_META[catType];
  const subcategories = category.subcategories || [];

  const suggestions = useMemo(
    () => getSuggestedSubcategories(category.name, subcategories),
    [category.name, subcategories]
  );

  const visibleSubcats = expanded
    ? subcategories
    : subcategories.slice(0, VISIBLE_SUBCATS_LIMIT);
  const hiddenCount = Math.max(0, subcategories.length - VISIBLE_SUBCATS_LIMIT);

  const budgetPct =
    stat.budgetLimit > 0 ? Math.round((stat.monthlySpent / stat.budgetLimit) * 100) : null;
  const budgetBarWidth = budgetPct !== null ? Math.min(100, Math.max(0, budgetPct)) : 0;

  const handleAdd = () => {
    const trimmed = newSub.trim();
    if (!trimmed) return;
    onAddSubcategory(category.id, trimmed);
    setNewSub('');
  };

  const commitRename = () => {
    if (editingIndex === null) return;
    const oldName = subcategories[editingIndex];
    const nextName = editingValue.trim();
    if (nextName && nextName !== oldName) {
      onRenameSubcategory(category.id, oldName, nextName);
    }
    setEditingIndex(null);
    setEditingValue('');
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.18 }}
      className="flex flex-col rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs hover:shadow-md hover:border-slate-300/90 dark:hover:border-slate-700 transition-all overflow-hidden text-right"
      dir="rtl"
    >
      {/* Top Color Accent Line */}
      <div className="h-1 w-full" style={{ backgroundColor: category.color }} />

      <div className="p-4 flex flex-col gap-3 flex-1">
        {/* Header Row */}
        <div className="flex items-start justify-between gap-2.5">
          <button
            type="button"
            onClick={() => onEdit(category)}
            className="flex items-center gap-3 min-w-0 flex-1 text-right group cursor-pointer"
          >
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-md transition-transform group-hover:scale-105"
              style={{
                backgroundColor: category.color,
                boxShadow: `0 6px 14px -4px ${category.color}55`,
              }}
              title={getIconLabel(category.icon)}
            >
              <DynamicIcon name={category.icon || 'Circle'} size={20} animate={false} />
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="text-sm font-black text-slate-900 dark:text-white truncate group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                {category.name}
              </h4>
              <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                <span className={cn('text-[10px] font-bold px-2 py-0.5 rounded-md border', meta.badgeClass)}>
                  {meta.shortLabel}
                </span>
                <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500">
                  {subcategories.length} {subcategories.length === 1 ? 'فرعي' : 'فرعيات'}
                </span>
              </div>
            </div>
          </button>

          {/* Action Buttons (always visible for touch usability) */}
          <div className="flex items-center gap-1 shrink-0">
            {canReorder && (
              <div className="flex flex-col gap-0.5 ml-0.5">
                <button
                  type="button"
                  disabled={isFirst}
                  onClick={() => onMove(category.id, 'up')}
                  aria-label="نقل للأعلى"
                  title="نقل للأعلى"
                  className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <ArrowUp size={11} />
                </button>
                <button
                  type="button"
                  disabled={isLast}
                  onClick={() => onMove(category.id, 'down')}
                  aria-label="نقل للأسفل"
                  title="نقل للأسفل"
                  className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <ArrowDown size={11} />
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => onEdit(category)}
              aria-label={`تعديل ${category.name}`}
              title="تعديل الفئة والرمز والفرعيات"
              className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/80 hover:bg-emerald-50 hover:text-emerald-600 dark:hover:bg-emerald-950/50 dark:hover:text-emerald-400 transition-colors cursor-pointer"
            >
              <Pencil size={14} />
            </button>
            <button
              type="button"
              onClick={() => onDelete(category)}
              aria-label={`حذف ${category.name}`}
              title="حذف الفئة"
              className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-600 bg-slate-50 dark:bg-slate-800/80 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>

        {/* Monthly Activity & Budget Strip */}
        <div className="px-3 py-2 rounded-xl bg-slate-50/90 dark:bg-slate-950/50 border border-slate-100 dark:border-slate-800/80 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-slate-500 dark:text-slate-400">
              صرف هذا الشهر{' '}
              {stat.monthlyCount > 0 && (
                <span className="text-slate-400 dark:text-slate-500">({stat.monthlyCount})</span>
              )}
            </span>
            <span className="font-mono font-black text-slate-800 dark:text-slate-100 tabular-nums" dir="ltr">
              {formatCurrency(stat.monthlySpent, currency)}
            </span>
          </div>

          {budgetPct !== null && (
            <div className="space-y-1">
              <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                <div
                  className={cn(
                    'h-full rounded-full transition-all duration-300',
                    budgetPct >= 100
                      ? 'bg-rose-500'
                      : budgetPct >= 80
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  )}
                  style={{ width: `${budgetBarWidth}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 dark:text-slate-500">
                <span>
                  السقف: <span className="font-mono" dir="ltr">{formatCurrency(stat.budgetLimit, currency)}</span>
                </span>
                <span
                  className={cn(
                    budgetPct >= 100
                      ? 'text-rose-500'
                      : budgetPct >= 80
                      ? 'text-amber-500'
                      : 'text-emerald-600 dark:text-emerald-400'
                  )}
                >
                  {budgetPct}%
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Subcategories Section */}
        <div className="space-y-2 flex-1 flex flex-col">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400">
              التصنيفات الفرعية
            </span>
            {suggestions.length > 0 && (
              <button
                type="button"
                onClick={() => setShowSuggestions((prev) => !prev)}
                className={cn(
                  'inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold transition-colors cursor-pointer',
                  showSuggestions
                    ? 'bg-emerald-600 text-white'
                    : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/70'
                )}
              >
                <Sparkles size={10} />
                <span>اقتراحات ({suggestions.length})</span>
              </button>
            )}
          </div>

          {subcategories.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {visibleSubcats.map((sub, i) => {
                const subCount = stat.subcategoryCounts[sub] || 0;
                return (
                  <span
                    key={`${sub}-${i}`}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700/60 text-[11px] font-bold text-slate-700 dark:text-slate-200"
                  >
                    {editingIndex === i ? (
                      <>
                        <input
                          type="text"
                          value={editingValue}
                          onChange={(e) => setEditingValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              commitRename();
                            } else if (e.key === 'Escape') {
                              setEditingIndex(null);
                              setEditingValue('');
                            }
                          }}
                          autoFocus
                          className="w-24 px-1 py-0.5 rounded bg-white dark:bg-slate-900 border border-emerald-500 text-[11px] font-bold outline-none"
                        />
                        <button
                          type="button"
                          onClick={commitRename}
                          aria-label="حفظ"
                          className="text-emerald-600 hover:text-emerald-700 cursor-pointer"
                        >
                          <Check size={12} />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingIndex(i);
                            setEditingValue(sub);
                          }}
                          title="اضغط لإعادة التسمية"
                          className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                        >
                          {sub}
                        </button>
                        {subCount > 0 && (
                          <span className="text-[9px] font-mono font-black text-slate-400 dark:text-slate-500">
                            {subCount}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteSubcategory(category.id, i)}
                          aria-label={`حذف ${sub}`}
                          className="text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                        >
                          <X size={11} />
                        </button>
                      </>
                    )}
                  </span>
                );
              })}

              {hiddenCount > 0 && (
                <button
                  type="button"
                  onClick={() => setExpanded((prev) => !prev)}
                  className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-300 dark:border-slate-700 text-[10px] font-black text-slate-500 dark:text-slate-400 hover:text-emerald-600 hover:border-emerald-400 cursor-pointer transition-colors"
                >
                  {expanded ? (
                    <>
                      <span>أقل</span>
                      <ChevronUp size={11} />
                    </>
                  ) : (
                    <>
                      <span>+{hiddenCount} المزيد</span>
                      <ChevronDown size={11} />
                    </>
                  )}
                </button>
              )}
            </div>
          ) : (
            <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
              لا توجد تصنيفات فرعية بعد
            </p>
          )}

          {/* Expandable Smart Suggestions Row */}
          {showSuggestions && suggestions.length > 0 && (
            <div className="flex flex-wrap gap-1 p-2 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/40">
              {suggestions.slice(0, 6).map((sug) => (
                <button
                  key={sug}
                  type="button"
                  onClick={() => onAddSubcategory(category.id, sug)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-800/50 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white transition-colors cursor-pointer"
                >
                  <Plus size={10} />
                  <span>{sug}</span>
                </button>
              ))}
            </div>
          )}

          {/* Quick Inline Add Subcategory */}
          <div className="flex gap-1.5 mt-auto pt-1">
            <input
              type="text"
              value={newSub}
              onChange={(e) => setNewSub(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAdd();
                }
              }}
              placeholder="إضافة تصنيف فرعي..."
              aria-label={`إضافة تصنيف فرعي لفئة ${category.name}`}
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs font-semibold text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 transition-all"
            />
            <button
              type="button"
              onClick={handleAdd}
              disabled={!newSub.trim()}
              aria-label="إضافة"
              title="إضافة التصنيف الفرعي"
              className="w-8 h-8 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 disabled:opacity-35 hover:bg-emerald-600 dark:hover:bg-emerald-500 dark:hover:text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <Plus size={15} />
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
