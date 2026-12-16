import React, { useState, useMemo } from 'react';
import toast from 'react-hot-toast';
import { AnimatePresence } from 'motion/react';
import { Link } from 'react-router-dom';
import {
  Layers,
  Plus,
  Search,
  Sparkles,
  Tag,
  X,
  LayoutGrid,
  ListTree,
  Wand2,
  ExternalLink,
  Activity,
} from 'lucide-react';
import { useAppContext } from '../../store/AppContext';
import { Category } from '../../types';
import { EditCategoryModal } from '../../components/EditCategoryModal';
import { CategoryCard, CategoryUsageStat } from '../../components/categories/CategoryCard';
import { DeleteCategoryModal } from '../../components/categories/DeleteCategoryModal';
import { CategoryTemplatesModal } from '../../components/categories/CategoryTemplatesModal';
import {
  CATEGORY_TYPE_META,
  CategoryTemplate,
  CategoryType,
  getSuggestedSubcategories,
  normalizeArabic,
} from '../../constants/categoryCatalog';
import { cn, getBudgetMonth, getBudgetRange, hapticFeedback, safeParseISO } from '../../utils';

interface CategoryManagerProps {
  embedded?: boolean;
}

const CategoryManager: React.FC<CategoryManagerProps> = ({ embedded = false }) => {
  const {
    categories,
    expenses,
    recurringExpenses,
    budgets,
    currency,
    firstDayOfMonth,
    addCategory,
    updateCategory,
    deleteCategory,
    reorderCategories,
    renameSubcategory,
    applyTunisianFamilyTemplate,
  } = useAppContext();

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | CategoryType>('all');
  const [viewMode, setViewMode] = useState<'grouped' | 'flat'>('grouped');

  // Modals state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [editorInitialName, setEditorInitialName] = useState('');
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(null);
  const [templatesOpen, setTemplatesOpen] = useState(false);

  // Usage stats & current month budget lookup
  const usageStats = useMemo(() => {
    const currentMonth = getBudgetMonth(new Date(), firstDayOfMonth || 1);
    const { start, end } = getBudgetRange(currentMonth, firstDayOfMonth || 1);
    const currentBudget = budgets.find((b) => b.month === currentMonth);
    const map = new Map<string, CategoryUsageStat>();

    for (const cat of categories) {
      map.set(cat.id, {
        monthlySpent: 0,
        monthlyCount: 0,
        totalCount: 0,
        budgetLimit: Number(currentBudget?.categoryBudgets?.[cat.id]) || 0,
        subcategoryCounts: {},
      });
    }

    for (const exp of expenses) {
      if (exp.isTransfer) continue;
      const entry = map.get(exp.categoryId);
      if (!entry) continue;
      entry.totalCount += 1;
      if (exp.subcategoryId) {
        entry.subcategoryCounts[exp.subcategoryId] =
          (entry.subcategoryCounts[exp.subcategoryId] || 0) + 1;
      }
      const d = exp.parsedDate || safeParseISO(exp.date);
      if (d >= start && d <= end) {
        entry.monthlySpent += Number(exp.amount) || 0;
        entry.monthlyCount += 1;
      }
    }

    return map;
  }, [categories, expenses, budgets, firstDayOfMonth]);

  // Summary metrics
  const summary = useMemo(() => {
    let needCount = 0;
    let wantCount = 0;
    let savingCount = 0;
    let totalSubcats = 0;
    let activeThisMonth = 0;

    for (const cat of categories) {
      if (cat.type === 'want') wantCount++;
      else if (cat.type === 'saving') savingCount++;
      else needCount++;
      totalSubcats += cat.subcategories?.length || 0;
      if ((usageStats.get(cat.id)?.monthlyCount || 0) > 0) activeThisMonth++;
    }

    return {
      total: categories.length,
      needCount,
      wantCount,
      savingCount,
      totalSubcats,
      activeThisMonth,
    };
  }, [categories, usageStats]);

  // Filter by search (matches category name OR subcategory name) and type
  const filteredCategories = useMemo(() => {
    const normQuery = normalizeArabic(searchQuery);
    return categories.filter((cat) => {
      const catType: CategoryType =
        cat.type === 'want' || cat.type === 'saving' ? cat.type : 'need';
      if (typeFilter !== 'all' && catType !== typeFilter) return false;
      if (!normQuery) return true;
      if (normalizeArabic(cat.name).includes(normQuery)) return true;
      return (cat.subcategories || []).some((sub) => normalizeArabic(sub).includes(normQuery));
    });
  }, [categories, searchQuery, typeFilter]);

  const canReorder = !searchQuery.trim() && typeFilter === 'all';

  const groups = useMemo(() => {
    const types: CategoryType[] = ['need', 'want', 'saving'];
    return types
      .filter((t) => typeFilter === 'all' || typeFilter === t)
      .map((t) => ({
        meta: CATEGORY_TYPE_META[t],
        items: filteredCategories.filter((c) => {
          const ct: CategoryType = c.type === 'want' || c.type === 'saving' ? c.type : 'need';
          return ct === t;
        }),
      }))
      .filter((g) => g.items.length > 0 || (typeFilter === g.meta.id && !searchQuery.trim()));
  }, [filteredCategories, typeFilter, searchQuery]);

  // Handlers
  const openCreateModal = (seedName = '') => {
    hapticFeedback('light');
    setEditingCategory(null);
    setEditorInitialName(seedName);
    setEditorOpen(true);
  };

  const openEditModal = (cat: Category) => {
    hapticFeedback('light');
    setEditingCategory(cat);
    setEditorInitialName('');
    setEditorOpen(true);
  };

  const requestDeleteCategory = (catOrId: Category | string) => {
    const target = typeof catOrId === 'string' ? categories.find((c) => c.id === catOrId) : catOrId;
    if (target) setDeletingCategory(target);
  };

  const handleConfirmDelete = async (categoryId: string, reassignToCategoryId?: string) => {
    await deleteCategory(categoryId, reassignToCategoryId);
    toast.success(
      reassignToCategoryId ? 'تم نقل العمليات المرتبطة وحذف الفئة' : 'تم حذف الفئة بنجاح'
    );
  };

  const handleAddSubcategory = (categoryId: string, rawInput: string) => {
    const cat = categories.find((c) => c.id === categoryId);
    if (!cat) return;
    const parts = rawInput
      .split(/[،,]/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    const current = cat.subcategories || [];
    const seen = new Set(current.map(normalizeArabic));
    const additions = parts.filter((p) => {
      const norm = normalizeArabic(p);
      if (seen.has(norm)) return false;
      seen.add(norm);
      return true;
    });

    if (additions.length === 0) {
      toast.error('هذا التصنيف الفرعي مضاف بالفعل');
      return;
    }

    updateCategory(categoryId, { subcategories: [...current, ...additions] });
    toast.success(
      additions.length === 1
        ? `تمت إضافة «${additions[0]}»`
        : `تمت إضافة ${additions.length} تصنيفات فرعية`
    );
  };

  const handleRenameSubcategory = (categoryId: string, oldName: string, newName: string) => {
    const cat = categories.find((c) => c.id === categoryId);
    if (!cat) return;
    const trimmed = newName.trim();
    if (!trimmed || trimmed === oldName) return;
    const duplicate = (cat.subcategories || []).some(
      (s) => s !== oldName && normalizeArabic(s) === normalizeArabic(trimmed)
    );
    if (duplicate) {
      toast.error('يوجد تصنيف فرعي بنفس هذا الاسم');
      return;
    }
    renameSubcategory(categoryId, oldName, trimmed);
    toast.success(`تم تعديل «${oldName}» إلى «${trimmed}»`);
  };

  const handleDeleteSubcategory = (categoryId: string, subIndex: number) => {
    const cat = categories.find((c) => c.id === categoryId);
    if (!cat || !cat.subcategories) return;
    const removed = cat.subcategories[subIndex];
    const updated = cat.subcategories.filter((_, idx) => idx !== subIndex);
    updateCategory(categoryId, { subcategories: updated });
    toast.success(`تم حذف التصنيف الفرعي «${removed}»`);
  };

  const handleMoveCategory = (categoryId: string, direction: 'up' | 'down', scopeIds?: string[]) => {
    if (!canReorder) return;
    const list = [...categories];
    if (scopeIds && scopeIds.length > 1) {
      const posInScope = scopeIds.indexOf(categoryId);
      const swapPos = direction === 'up' ? posInScope - 1 : posInScope + 1;
      if (posInScope === -1 || swapPos < 0 || swapPos >= scopeIds.length) return;
      const otherId = scopeIds[swapPos];
      const idxA = list.findIndex((c) => c.id === categoryId);
      const idxB = list.findIndex((c) => c.id === otherId);
      if (idxA === -1 || idxB === -1) return;
      [list[idxA], list[idxB]] = [list[idxB], list[idxA]];
      reorderCategories(list);
      return;
    }

    const idx = list.findIndex((c) => c.id === categoryId);
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (idx === -1 || swapIdx < 0 || swapIdx >= list.length) return;
    [list[idx], list[swapIdx]] = [list[swapIdx], list[idx]];
    reorderCategories(list);
  };

  const handleEnrichAllSubcategories = () => {
    let addedTotal = 0;
    let updatedCats = 0;

    for (const cat of categories) {
      const missing = getSuggestedSubcategories(cat.name, cat.subcategories || []);
      if (missing.length > 0) {
        updateCategory(cat.id, {
          subcategories: [...(cat.subcategories || []), ...missing],
        });
        addedTotal += missing.length;
        updatedCats += 1;
      }
    }

    if (addedTotal > 0) {
      toast.success(`تمت إضافة ${addedTotal} تصنيفاً فرعياً مقترحاً لـ ${updatedCats} فئات`);
    } else {
      toast.success('جميع الفئات تحتوي بالفعل على التصنيفات الفرعية المقترحة');
    }
  };

  const handleAddTemplates = async (templates: CategoryTemplate[]) => {
    for (const tpl of templates) {
      await addCategory(
        {
          name: tpl.name,
          icon: tpl.icon,
          color: tpl.color,
          type: tpl.type,
          subcategories: tpl.subcategories,
        },
        { silent: true }
      );
    }
    toast.success(
      templates.length === 1
        ? `تمت إضافة فئة «${templates[0].name}» مع تصنيفاتها الفرعية`
        : `تمت إضافة ${templates.length} فئات جديدة مع رموزها وتصنيفاتها الفرعية`
    );
  };

  const handleMergeTemplateSubcategories = (categoryId: string, missing: string[]) => {
    const cat = categories.find((c) => c.id === categoryId);
    if (!cat || missing.length === 0) return;
    updateCategory(categoryId, {
      subcategories: [...(cat.subcategories || []), ...missing],
    });
    toast.success(`تمت إضافة ${missing.length} تصنيفات فرعية إلى «${cat.name}»`);
  };

  const deletingLinkedExpenses = deletingCategory
    ? expenses.filter((e) => !e.isTransfer && e.categoryId === deletingCategory.id).length
    : 0;
  const deletingLinkedRecurring = deletingCategory
    ? recurringExpenses.filter((re) => re.categoryId === deletingCategory.id).length
    : 0;

  const gridColsClass = embedded
    ? 'grid-cols-1 md:grid-cols-2'
    : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3';

  return (
    <div className="space-y-6 font-tajawal text-right" dir="rtl">
      {/* Embedded Header (only inside Settings tab) */}
      {embedded && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Layers size={20} />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900 dark:text-white">
                إدارة فئات المصاريف والتصنيفات
              </h2>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                تخصيص الفئات، الرموز، الألوان، والتصنيفات الفرعية بمرونة كاملة
              </p>
            </div>
          </div>
          <Link
            to="/categories"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors self-start sm:self-auto"
          >
            <span>فتح الصفحة الكاملة</span>
            <ExternalLink size={13} />
          </Link>
        </div>
      )}

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Layers size={18} />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">إجمالي الفئات</p>
            <p className="text-xl font-black text-slate-900 dark:text-white tabular-nums leading-tight mt-0.5">
              {summary.total}
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Tag size={18} />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">التصنيفات الفرعية</p>
            <p className="text-xl font-black text-slate-900 dark:text-white tabular-nums leading-tight mt-0.5">
              {summary.totalSubcats}
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Activity size={18} />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">نشطة هذا الشهر</p>
            <p className="text-xl font-black text-slate-900 dark:text-white tabular-nums leading-tight mt-0.5">
              {summary.activeThisMonth}
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs flex flex-col justify-center gap-2">
          <div className="flex items-center justify-between text-[10px] font-bold">
            <span className="text-indigo-600 dark:text-indigo-400">احتياجات {summary.needCount}</span>
            <span className="text-amber-600 dark:text-amber-400">رغبات {summary.wantCount}</span>
            <span className="text-emerald-600 dark:text-emerald-400">ادخار {summary.savingCount}</span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
            {summary.total > 0 && (
              <>
                <div
                  className="bg-indigo-500 h-full transition-all"
                  style={{ width: `${(summary.needCount / summary.total) * 100}%` }}
                />
                <div
                  className="bg-amber-500 h-full transition-all"
                  style={{ width: `${(summary.wantCount / summary.total) * 100}%` }}
                />
                <div
                  className="bg-emerald-500 h-full transition-all"
                  style={{ width: `${(summary.savingCount / summary.total) * 100}%` }}
                />
              </>
            )}
          </div>
          <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500">
            توزيع الفئات حسب 50 / 30 / 20
          </p>
        </div>
      </div>

      {/* Action & Filter Toolbar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openCreateModal()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-black shadow-sm shadow-emerald-600/20 active:scale-[0.98] transition-all cursor-pointer"
          >
            <Plus size={16} strokeWidth={2.5} />
            <span>فئة جديدة</span>
          </button>

          <button
            type="button"
            onClick={() => {
              hapticFeedback('light');
              setTemplatesOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-black transition-all cursor-pointer"
          >
            <Sparkles size={14} />
            <span>مكتبة الفئات الجاهزة</span>
          </button>

          <button
            type="button"
            onClick={handleEnrichAllSubcategories}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
            title="إضافة التصنيفات الفرعية المقترحة لكل الفئات الحالية تلقائياً"
          >
            <Wand2 size={14} className="text-emerald-600 dark:text-emerald-400" />
            <span>إثراء الفرعيات تلقائياً</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              hapticFeedback('medium');
              await applyTunisianFamilyTemplate();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/70 hover:bg-emerald-100/80 dark:bg-emerald-950/30 dark:hover:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-xs font-bold transition-colors cursor-pointer"
          >
            <span>قالب العائلة التونسية</span>
          </button>
        </div>

        <div className="flex flex-col md:flex-row md:items-center gap-2.5">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search
              size={15}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث باسم الفئة أو أي تصنيف فرعي (مثال: قهوة، ستاغ، حفاضات)..."
              className="w-full pr-9 pl-8 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-950/50 text-slate-900 dark:text-white text-xs font-semibold outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:bg-white dark:focus:bg-slate-900 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="مسح البحث"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between md:justify-end gap-2 flex-wrap">
            {/* Type Filter Pills */}
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'all', label: `الكل (${summary.total})` },
                  { id: 'need', label: `احتياجات (${summary.needCount})` },
                  { id: 'want', label: `رغبات (${summary.wantCount})` },
                  { id: 'saving', label: `ادخار (${summary.savingCount})` },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setTypeFilter(pill.id)}
                  className={cn(
                    'px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border',
                    typeFilter === pill.id
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  )}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            {/* View Mode Toggle */}
            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('grouped')}
                aria-label="عرض مجمّع حسب النوع"
                title="عرض مجمّع حسب النوع"
                className={cn(
                  'p-1.5 rounded-lg transition-colors cursor-pointer',
                  viewMode === 'grouped'
                    ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                )}
              >
                <ListTree size={15} />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('flat')}
                aria-label="عرض شبكة موحدة"
                title="عرض شبكة موحدة"
                className={cn(
                  'p-1.5 rounded-lg transition-colors cursor-pointer',
                  viewMode === 'flat'
                    ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                )}
              >
                <LayoutGrid size={15} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Categories Display */}
      {filteredCategories.length === 0 ? (
        <div className="p-10 rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/40 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
            <Search size={22} />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-black text-slate-800 dark:text-white">
              لا توجد فئات مطابقة
            </h3>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {searchQuery.trim()
                ? `لم نجد فئة أو تصنيفاً فرعياً يطابق «${searchQuery.trim()}».`
                : 'لا توجد فئات في هذا القسم حالياً.'}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
            {searchQuery.trim() && (
              <button
                type="button"
                onClick={() => openCreateModal(searchQuery.trim())}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer transition-colors"
              >
                <Plus size={14} />
                <span>إنشاء فئة «{searchQuery.trim()}»</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setTypeFilter('all');
              }}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer transition-colors"
            >
              إعادة ضبط الفلاتر
            </button>
          </div>
        </div>
      ) : viewMode === 'grouped' ? (
        <div className="space-y-8">
          {groups.map(({ meta, items }) => {
            const scopeIds = items.map((c) => c.id);
            return (
              <section key={meta.id} className="space-y-3.5">
                <div className="flex items-center justify-between gap-3 px-1">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className={cn('w-3 h-3 rounded-full shrink-0', meta.dotClass)} />
                      <h3 className="text-base md:text-lg font-black text-slate-900 dark:text-white">
                        {meta.label}
                      </h3>
                      <span className={cn('text-[11px] font-black px-2 py-0.5 rounded-lg border', meta.badgeClass)}>
                        {items.length} · {meta.ratioHint}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {meta.description}
                    </p>
                  </div>
                </div>

                {items.length === 0 ? (
                  <div className="p-6 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs font-semibold text-slate-400">
                    لا توجد فئات في قسم {meta.shortLabel} بعد.
                  </div>
                ) : (
                  <div className={cn('grid gap-3.5', gridColsClass)}>
                    <AnimatePresence mode="popLayout">
                      {items.map((cat, idx) => (
                        <CategoryCard
                          key={cat.id}
                          category={cat}
                          stat={
                            usageStats.get(cat.id) || {
                              monthlySpent: 0,
                              monthlyCount: 0,
                              totalCount: 0,
                              budgetLimit: 0,
                              subcategoryCounts: {},
                            }
                          }
                          currency={currency}
                          canReorder={canReorder && items.length > 1}
                          isFirst={idx === 0}
                          isLast={idx === items.length - 1}
                          onEdit={openEditModal}
                          onDelete={requestDeleteCategory}
                          onAddSubcategory={handleAddSubcategory}
                          onRenameSubcategory={handleRenameSubcategory}
                          onDeleteSubcategory={handleDeleteSubcategory}
                          onMove={(id, dir) => handleMoveCategory(id, dir, scopeIds)}
                        />
                      ))}
                    </AnimatePresence>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <div className={cn('grid gap-3.5', gridColsClass)}>
          <AnimatePresence mode="popLayout">
            {filteredCategories.map((cat, idx) => (
              <CategoryCard
                key={cat.id}
                category={cat}
                stat={
                  usageStats.get(cat.id) || {
                    monthlySpent: 0,
                    monthlyCount: 0,
                    totalCount: 0,
                    budgetLimit: 0,
                    subcategoryCounts: {},
                  }
                }
                currency={currency}
                canReorder={canReorder && filteredCategories.length > 1}
                isFirst={idx === 0}
                isLast={idx === filteredCategories.length - 1}
                onEdit={openEditModal}
                onDelete={requestDeleteCategory}
                onAddSubcategory={handleAddSubcategory}
                onRenameSubcategory={handleRenameSubcategory}
                onDeleteSubcategory={handleDeleteSubcategory}
                onMove={(id, dir) => handleMoveCategory(id, dir)}
              />
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Create / Edit Category Modal */}
      <EditCategoryModal
        isOpen={editorOpen}
        onClose={() => {
          setEditorOpen(false);
          setEditingCategory(null);
          setEditorInitialName('');
        }}
        category={editingCategory}
        initialName={editorInitialName}
        existingCategories={categories}
        onCreate={async (newCat) => {
          await addCategory(newCat);
        }}
        onSave={async (id, updates) => {
          await updateCategory(id, updates);
          toast.success('تم تحديث الفئة بنجاح');
        }}
        onRenameSubcategory={renameSubcategory}
        onDelete={requestDeleteCategory}
      />

      {/* Safe Delete & Reassign Modal */}
      <DeleteCategoryModal
        isOpen={Boolean(deletingCategory)}
        category={deletingCategory}
        remainingCategories={categories.filter((c) => c.id !== deletingCategory?.id)}
        linkedExpenseCount={deletingLinkedExpenses}
        linkedRecurringCount={deletingLinkedRecurring}
        onClose={() => setDeletingCategory(null)}
        onConfirm={handleConfirmDelete}
      />

      {/* Curated Category Templates Library Modal */}
      <CategoryTemplatesModal
        isOpen={templatesOpen}
        existingCategories={categories}
        onClose={() => setTemplatesOpen(false)}
        onAddTemplates={handleAddTemplates}
        onMergeSubcategories={handleMergeTemplateSubcategories}
      />
    </div>
  );
};

export default CategoryManager;
