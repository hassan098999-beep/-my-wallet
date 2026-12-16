import React, { useState, useEffect, useMemo } from 'react';
import { Category } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Check,
  Trash2,
  Sparkles,
  Plus,
  Pencil,
  Tag,
  Palette,
  SlidersHorizontal,
} from 'lucide-react';
import { IconPickerGrid } from './IconSelect';
import { ColorPicker } from './ColorPicker';
import { DynamicIcon } from './DynamicIcon';
import {
  CATEGORY_TYPE_META,
  CategoryType,
  getIconLabel,
  getSuggestedSubcategories,
  normalizeArabic,
  normalizeCategoryName,
  resolveIconName,
  suggestIconForName,
} from '../constants/categoryCatalog';
import { cn } from '../utils';

interface EditCategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  category: Category | null;
  onSave?: (id: string, updates: Partial<Category>) => void;
  onCreate?: (newCategory: Omit<Category, 'id'>) => void;
  onDelete?: (id: string) => void;
  onRenameSubcategory?: (categoryId: string, oldName: string, newName: string) => void;
  existingCategories?: Category[];
  initialName?: string;
}

type EditorTab = 'details' | 'appearance' | 'subcategories';

export const EditCategoryModal: React.FC<EditCategoryModalProps> = ({
  isOpen,
  onClose,
  category,
  onSave,
  onCreate,
  onDelete,
  onRenameSubcategory,
  existingCategories = [],
  initialName = '',
}) => {
  const isEditing = Boolean(category);

  const [activeTab, setActiveTab] = useState<EditorTab>('details');
  const [name, setName] = useState('');
  const [color, setColor] = useState('#10b981');
  const [icon, setIcon] = useState('ShoppingBag');
  const [type, setType] = useState<CategoryType>('need');
  const [subcategories, setSubcategories] = useState<string[]>([]);
  const [newSubInput, setNewSubInput] = useState('');
  const [editingSubIndex, setEditingSubIndex] = useState<number | null>(null);
  const [editingSubValue, setEditingSubValue] = useState('');
  const [pendingRenames, setPendingRenames] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState('');
  const [iconManuallyPicked, setIconManuallyPicked] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab('details');
    setErrorMsg('');
    setNewSubInput('');
    setEditingSubIndex(null);
    setEditingSubValue('');
    setPendingRenames({});

    if (category) {
      setName(category.name || '');
      setColor(category.color || '#10b981');
      setIcon(resolveIconName(category.icon || 'Circle'));
      setType(category.type === 'want' || category.type === 'saving' ? category.type : 'need');
      setSubcategories([...(category.subcategories || [])]);
      setIconManuallyPicked(true);
    } else {
      const seed = initialName.trim();
      setName(seed);
      setColor('#10b981');
      const suggested = seed ? suggestIconForName(seed) : null;
      setIcon(suggested || 'ShoppingBag');
      setType('need');
      setSubcategories([]);
      setIconManuallyPicked(false);
    }
  }, [isOpen, category, initialName]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const suggestedIcon = useMemo(() => suggestIconForName(name), [name]);
  const showIconHint = Boolean(suggestedIcon && suggestedIcon !== resolveIconName(icon));

  const suggestedSubcategories = useMemo(
    () => getSuggestedSubcategories(name, subcategories),
    [name, subcategories]
  );

  const isDuplicateName = useMemo(() => {
    const norm = normalizeCategoryName(name);
    if (!norm) return false;
    return existingCategories.some(
      (c) => c.id !== category?.id && normalizeCategoryName(c.name) === norm
    );
  }, [name, existingCategories, category?.id]);

  const handleNameChange = (value: string) => {
    setName(value);
    if (errorMsg) setErrorMsg('');
    if (!isEditing && !iconManuallyPicked) {
      const match = suggestIconForName(value);
      if (match) setIcon(match);
    }
  };

  const handleAddSubcategoriesFromInput = () => {
    const raw = newSubInput.trim();
    if (!raw) return;
    const parts = raw
      .split(/[،,\n]/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    setSubcategories((prev) => {
      const seen = new Set(prev.map(normalizeArabic));
      const next = [...prev];
      for (const part of parts) {
        const norm = normalizeArabic(part);
        if (!seen.has(norm)) {
          seen.add(norm);
          next.push(part);
        }
      }
      return next;
    });
    setNewSubInput('');
  };

  const handleAddSuggestedSub = (sub: string) => {
    setSubcategories((prev) => {
      if (prev.some((s) => normalizeArabic(s) === normalizeArabic(sub))) return prev;
      return [...prev, sub];
    });
  };

  const handleAddAllSuggestedSubs = () => {
    if (suggestedSubcategories.length === 0) return;
    setSubcategories((prev) => {
      const seen = new Set(prev.map(normalizeArabic));
      const additions = suggestedSubcategories.filter((s) => !seen.has(normalizeArabic(s)));
      return [...prev, ...additions];
    });
  };

  const handleRemoveSub = (index: number) => {
    setSubcategories((prev) => prev.filter((_, i) => i !== index));
    if (editingSubIndex === index) {
      setEditingSubIndex(null);
      setEditingSubValue('');
    }
  };

  const startEditingSub = (index: number) => {
    setEditingSubIndex(index);
    setEditingSubValue(subcategories[index]);
  };

  const commitEditingSub = () => {
    if (editingSubIndex === null) return;
    const oldVal = subcategories[editingSubIndex];
    const newVal = editingSubValue.trim();
    if (!newVal || newVal === oldVal) {
      setEditingSubIndex(null);
      setEditingSubValue('');
      return;
    }

    const duplicateIdx = subcategories.findIndex(
      (s, i) => i !== editingSubIndex && normalizeArabic(s) === normalizeArabic(newVal)
    );
    if (duplicateIdx !== -1) {
      setEditingSubIndex(null);
      setEditingSubValue('');
      return;
    }

    setSubcategories((prev) => prev.map((s, i) => (i === editingSubIndex ? newVal : s)));

    if (category) {
      setPendingRenames((prev) => {
        const next = { ...prev };
        const originalKey = Object.keys(next).find((k) => next[k] === oldVal);
        if (originalKey) {
          next[originalKey] = newVal;
        } else if ((category.subcategories || []).includes(oldVal)) {
          next[oldVal] = newVal;
        }
        return next;
      });
    }

    setEditingSubIndex(null);
    setEditingSubValue('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMsg('يرجى إدخال اسم للفئة');
      setActiveTab('details');
      return;
    }
    if (isDuplicateName) {
      setErrorMsg('توجد فئة أخرى بنفس هذا الاسم بالفعل');
      setActiveTab('details');
      return;
    }

    // Include any pending typed subcategory text before saving
    let finalSubcategories = [...subcategories];
    if (newSubInput.trim()) {
      const seen = new Set(finalSubcategories.map(normalizeArabic));
      for (const part of newSubInput.split(/[،,\n]/).map((p) => p.trim()).filter(Boolean)) {
        const norm = normalizeArabic(part);
        if (!seen.has(norm)) {
          seen.add(norm);
          finalSubcategories.push(part);
        }
      }
    }

    if (isEditing && category) {
      if (onRenameSubcategory) {
        Object.entries(pendingRenames).forEach(([oldSub, newSub]) => {
          if (oldSub !== newSub && finalSubcategories.includes(newSub)) {
            onRenameSubcategory(category.id, oldSub, newSub);
          }
        });
      }
      onSave?.(category.id, {
        name: trimmedName,
        color,
        icon: resolveIconName(icon),
        type,
        subcategories: finalSubcategories,
      });
    } else {
      onCreate?.({
        name: trimmedName,
        color,
        icon: resolveIconName(icon),
        type,
        subcategories: finalSubcategories,
      });
    }

    onClose();
  };

  const typeMeta = CATEGORY_TYPE_META[type];

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center sm:p-4 font-tajawal"
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-labelledby="category-editor-title"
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
            transition={{ type: 'spring', stiffness: 310, damping: 28 }}
            className="relative z-10 w-full sm:max-w-xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xl overflow-hidden text-right"
          >
            {/* Header + Live Preview */}
            <div className="relative px-5 pt-4 pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div
                className="absolute -right-24 -top-24 w-56 h-56 rounded-full blur-[90px] opacity-20 pointer-events-none"
                style={{ backgroundColor: color }}
              />

              <div className="flex items-center justify-between gap-3 relative z-10 mb-3.5">
                <h2 id="category-editor-title" className="text-base font-black text-slate-900 dark:text-white">
                  {isEditing ? 'تعديل فئة المصاريف' : 'إنشاء فئة مصاريف جديدة'}
                </h2>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="إغلاق"
                  className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Compact Live Preview Strip */}
              <div className="relative z-10 flex items-center gap-3 p-3 rounded-2xl bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0 transition-all shadow-md"
                  style={{
                    backgroundColor: color,
                    boxShadow: `0 8px 18px -6px ${color}66`,
                  }}
                >
                  <DynamicIcon name={icon} size={22} animate={false} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-black text-slate-900 dark:text-white truncate">
                      {name.trim() || 'اسم الفئة الجديدة'}
                    </span>
                    <span className={cn('text-[10px] font-bold px-2 py-0.5 rounded-md border', typeMeta.badgeClass)}>
                      {typeMeta.shortLabel}
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {getIconLabel(icon)} ·{' '}
                    {subcategories.length > 0
                      ? `${subcategories.length} تصنيف فرعي`
                      : 'بدون تصنيفات فرعية بعد'}
                  </p>
                </div>
              </div>

              {/* Editor Tabs */}
              <div className="relative z-10 grid grid-cols-3 gap-1.5 mt-3 p-1 rounded-xl bg-slate-100/90 dark:bg-slate-800/80">
                {(
                  [
                    { id: 'details', label: 'البيانات', icon: SlidersHorizontal },
                    { id: 'appearance', label: 'الرمز واللون', icon: Palette },
                    { id: 'subcategories', label: `الفرعيات (${subcategories.length})`, icon: Tag },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={cn(
                        'flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-black transition-all cursor-pointer',
                        active
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                      )}
                    >
                      <Icon size={13} />
                      <span className="truncate">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Form Body */}
            <form id="category-editor-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-5">
              {activeTab === 'details' && (
                <>
                  {/* Name */}
                  <div className="space-y-1.5">
                    <label htmlFor="cat-name-input" className="text-xs font-black text-slate-700 dark:text-slate-200 block">
                      اسم الفئة
                    </label>
                    <input
                      id="cat-name-input"
                      type="text"
                      value={name}
                      onChange={(e) => handleNameChange(e.target.value)}
                      maxLength={40}
                      placeholder="مثال: القهوة والمقهى، السيارة، الحيوانات الأليفة..."
                      className={cn(
                        'w-full h-11 px-4 rounded-xl border-2 bg-slate-50/60 dark:bg-slate-950/60 text-slate-900 dark:text-white font-bold text-sm outline-none transition-all',
                        isDuplicateName || errorMsg
                          ? 'border-rose-400 focus:ring-2 focus:ring-rose-500/20'
                          : 'border-slate-200/80 dark:border-slate-800 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                      )}
                      autoFocus={!isEditing}
                    />
                    {(errorMsg || isDuplicateName) && (
                      <p className="text-xs font-bold text-rose-500">
                        {errorMsg || 'توجد فئة أخرى بنفس هذا الاسم بالفعل'}
                      </p>
                    )}

                    {showIconHint && suggestedIcon && (
                      <button
                        type="button"
                        onClick={() => {
                          setIcon(suggestedIcon);
                          setIconManuallyPicked(true);
                        }}
                        className="mt-1.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold hover:bg-emerald-100 dark:hover:bg-emerald-950/70 transition-colors cursor-pointer"
                      >
                        <Sparkles size={13} />
                        <span>رمز مقترح:</span>
                        <DynamicIcon name={suggestedIcon} size={14} animate={false} />
                        <span className="font-black">{getIconLabel(suggestedIcon)}</span>
                        <span className="underline">تطبيق</span>
                      </button>
                    )}
                  </div>

                  {/* Type */}
                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-700 dark:text-slate-200 block">
                      طبيعة الإنفاق (قاعدة 50/30/20)
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {(['need', 'want', 'saving'] as CategoryType[]).map((t) => {
                        const meta = CATEGORY_TYPE_META[t];
                        const active = type === t;
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setType(t)}
                            className={cn(
                              'flex sm:flex-col items-center sm:items-center justify-between sm:justify-center gap-2 p-3 rounded-2xl border-2 transition-all text-right sm:text-center cursor-pointer',
                              active
                                ? meta.borderActiveClass
                                : 'border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                            )}
                          >
                            <div className="flex items-center gap-2 sm:flex-col sm:gap-1">
                              <span className={cn('w-2.5 h-2.5 rounded-full', meta.dotClass)} />
                              <span className={cn('text-xs font-black', active ? meta.textClass : 'text-slate-800 dark:text-slate-200')}>
                                {meta.shortLabel}
                              </span>
                            </div>
                            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 leading-snug">
                              {t === 'need'
                                ? 'أساسيات المعيشة (50%)'
                                : t === 'want'
                                ? 'نمط الحياة والترفيه (30%)'
                                : 'الأهداف والطوارئ (20%)'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Quick shortcut to appearance & subcategories */}
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setActiveTab('appearance')}
                      className="flex items-center justify-between p-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-emerald-400 transition-colors cursor-pointer text-right"
                    >
                      <div className="min-w-0">
                        <span className="text-[11px] font-black text-slate-800 dark:text-white block">تغيير الرمز واللون</span>
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate block">
                          {getIconLabel(icon)}
                        </span>
                      </div>
                      <span
                        className="w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: color }}
                      >
                        <DynamicIcon name={icon} size={15} animate={false} />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('subcategories')}
                      className="flex items-center justify-between p-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-emerald-400 transition-colors cursor-pointer text-right"
                    >
                      <div className="min-w-0">
                        <span className="text-[11px] font-black text-slate-800 dark:text-white block">التصنيفات الفرعية</span>
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">
                          {subcategories.length > 0 ? `${subcategories.length} مضافة` : 'إضافة فرعيات'}
                        </span>
                      </div>
                      <span className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                        <Tag size={15} />
                      </span>
                    </button>
                  </div>
                </>
              )}

              {activeTab === 'appearance' && (
                <>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-black text-slate-700 dark:text-slate-200">
                        اللون المميز
                      </label>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
                      <ColorPicker value={color} onChange={setColor} />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-black text-slate-700 dark:text-slate-200">
                        اختر رمزاً تعبيرياً
                      </label>
                      <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                        المختار: {getIconLabel(icon)}
                      </span>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
                      <IconPickerGrid
                        value={icon}
                        accentColor={color}
                        maxHeightClass="max-h-56"
                        onChange={(nextIcon) => {
                          setIcon(nextIcon);
                          setIconManuallyPicked(true);
                        }}
                      />
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'subcategories' && (
                <>
                  <div className="space-y-2">
                    <label htmlFor="new-subcat-input" className="text-xs font-black text-slate-700 dark:text-slate-200 block">
                      إضافة تصنيفات فرعية
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="new-subcat-input"
                        type="text"
                        value={newSubInput}
                        onChange={(e) => setNewSubInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddSubcategoriesFromInput();
                          }
                        }}
                        placeholder="اكتب اسماً أو عدة أسماء مفصولة بفاصلة (خبز، حليب، بيض)..."
                        className="flex-1 h-10 px-3.5 rounded-xl border-2 border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 text-slate-900 dark:text-white text-xs font-bold outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                      />
                      <button
                        type="button"
                        onClick={handleAddSubcategoriesFromInput}
                        disabled={!newSubInput.trim()}
                        className="px-4 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-black flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                      >
                        <Plus size={15} />
                        <span>إضافة</span>
                      </button>
                    </div>
                  </div>

                  {/* Current Subcategories List */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-slate-700 dark:text-slate-200">
                        التصنيفات الحالية ({subcategories.length})
                      </span>
                      {subcategories.length > 0 && (
                        <span className="text-[10px] font-semibold text-slate-400">
                          اضغط على القلم لتعديل أي اسم
                        </span>
                      )}
                    </div>

                    {subcategories.length === 0 ? (
                      <div className="p-5 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 text-center text-xs font-semibold text-slate-400">
                        لم تضف أي تصنيفات فرعية بعد. تساعدك الفرعيات على تتبع تفاصيل الإنفاق بدقة أكبر.
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
                        {subcategories.map((sub, idx) => (
                          <div
                            key={`${sub}-${idx}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100 shadow-2xs"
                          >
                            {editingSubIndex === idx ? (
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  value={editingSubValue}
                                  onChange={(e) => setEditingSubValue(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      commitEditingSub();
                                    } else if (e.key === 'Escape') {
                                      setEditingSubIndex(null);
                                      setEditingSubValue('');
                                    }
                                  }}
                                  autoFocus
                                  className="w-28 px-1.5 py-0.5 rounded-md border border-emerald-500 bg-slate-50 dark:bg-slate-800 text-xs font-bold outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={commitEditingSub}
                                  aria-label="حفظ التعديل"
                                  className="p-0.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded cursor-pointer"
                                >
                                  <Check size={13} />
                                </button>
                              </div>
                            ) : (
                              <>
                                <span>{sub}</span>
                                <button
                                  type="button"
                                  onClick={() => startEditingSub(idx)}
                                  aria-label={`تعديل ${sub}`}
                                  className="p-0.5 text-slate-400 hover:text-emerald-600 transition-colors cursor-pointer"
                                >
                                  <Pencil size={11} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveSub(idx)}
                                  aria-label={`حذف ${sub}`}
                                  className="p-0.5 text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                                >
                                  <X size={12} />
                                </button>
                              </>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Smart Suggestions */}
                  {suggestedSubcategories.length > 0 && (
                    <div className="p-3.5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-800/50 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-black text-emerald-800 dark:text-emerald-300">
                          <Sparkles size={13} />
                          اقتراحات ذكية مناسبة لهذه الفئة
                        </span>
                        <button
                          type="button"
                          onClick={handleAddAllSuggestedSubs}
                          className="text-[11px] font-black text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer"
                        >
                          إضافة الكل ({suggestedSubcategories.length})
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {suggestedSubcategories.map((sub) => (
                          <button
                            key={sub}
                            type="button"
                            onClick={() => handleAddSuggestedSub(sub)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-800/60 text-slate-700 dark:text-slate-200 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 text-[11px] font-bold transition-colors cursor-pointer"
                          >
                            <Plus size={11} />
                            <span>{sub}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </form>

            {/* Footer */}
            <div className="flex items-center gap-2.5 px-5 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
              {isEditing && category && onDelete && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onDelete(category.id);
                  }}
                  className="px-3.5 h-11 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 transition-colors flex items-center justify-center gap-1.5 text-xs font-black shrink-0 cursor-pointer"
                  title="حذف الفئة"
                  aria-label="حذف الفئة"
                >
                  <Trash2 size={15} />
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="flex-1 h-11 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-black text-xs transition-colors cursor-pointer"
              >
                إلغاء
              </button>

              <button
                type="submit"
                form="category-editor-form"
                disabled={!name.trim() || isDuplicateName}
                className="flex-[2] h-11 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-black text-xs shadow-md shadow-emerald-600/20 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Check size={16} />
                <span>{isEditing ? 'حفظ التغييرات' : 'إنشاء الفئة'}</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
