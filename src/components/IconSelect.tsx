import React, { useState, useRef, useEffect, useMemo } from 'react';
import { DynamicIcon } from './DynamicIcon';
import { ChevronDown, Search, X } from 'lucide-react';
import {
  ALL_CATALOG_ICONS,
  ICON_GROUPS,
  getIconLabel,
  resolveIconName,
  searchCatalogIcons,
} from '../constants/categoryCatalog';
import { cn } from '../utils';

interface IconPickerGridProps {
  value: string;
  onChange: (icon: string) => void;
  accentColor?: string;
  maxHeightClass?: string;
  showLabelsOnHover?: boolean;
}

export const IconPickerGrid: React.FC<IconPickerGridProps> = ({
  value,
  onChange,
  accentColor = '#10b981',
  maxHeightClass = 'max-h-60',
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeGroup, setActiveGroup] = useState<string>('all');
  const resolvedValue = resolveIconName(value);

  const filteredIcons = useMemo(() => {
    if (searchQuery.trim()) {
      return searchCatalogIcons(searchQuery);
    }
    if (activeGroup === 'all') {
      return ALL_CATALOG_ICONS;
    }
    return ICON_GROUPS.find((g) => g.id === activeGroup)?.icons || [];
  }, [searchQuery, activeGroup]);

  return (
    <div className="space-y-2.5 font-tajawal" dir="rtl">
      <div className="relative">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={14} />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            if (activeGroup !== 'all') setActiveGroup('all');
          }}
          placeholder="ابحث عن رمز (مثال: قهوة، ستاغ، سيارة، قط، رياضة)..."
          className="w-full pr-9 pl-8 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none transition-all"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="مسح البحث"
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
          >
            <X size={13} />
          </button>
        )}
      </div>

      {!searchQuery.trim() && (
        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveGroup('all')}
            className={cn(
              'px-2.5 py-1.5 text-[11px] font-bold rounded-lg whitespace-nowrap transition-all cursor-pointer shrink-0 border',
              activeGroup === 'all'
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700/80 hover:bg-slate-100 dark:hover:bg-slate-800'
            )}
          >
            الكل ({ALL_CATALOG_ICONS.length})
          </button>
          {ICON_GROUPS.map((group) => (
            <button
              key={group.id}
              type="button"
              onClick={() => setActiveGroup(group.id)}
              className={cn(
                'px-2.5 py-1.5 text-[11px] font-bold rounded-lg whitespace-nowrap transition-all cursor-pointer shrink-0 border',
                activeGroup === group.id
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700/80 hover:bg-slate-100 dark:hover:bg-slate-800'
              )}
            >
              {group.label}
            </button>
          ))}
        </div>
      )}

      <div className={cn('overflow-y-auto custom-scrollbar pl-1 select-none', maxHeightClass)}>
        {searchQuery.trim() || activeGroup !== 'all' ? (
          filteredIcons.length > 0 ? (
            <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5 p-0.5">
              {filteredIcons.map((icon) => {
                const isSelected = resolvedValue === icon.name;
                return (
                  <button
                    key={icon.name}
                    type="button"
                    onClick={() => onChange(icon.name)}
                    title={icon.label}
                    aria-label={icon.label}
                    aria-pressed={isSelected}
                    className={cn(
                      'flex flex-col items-center justify-center aspect-square rounded-xl transition-all border cursor-pointer',
                      isSelected
                        ? 'text-white border-transparent scale-105 shadow-md'
                        : 'bg-white dark:bg-slate-900 border-slate-200/70 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-emerald-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:scale-105'
                    )}
                    style={isSelected ? { backgroundColor: accentColor } : undefined}
                  >
                    <DynamicIcon name={icon.name} size={18} animate={false} />
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-8 text-slate-400 text-xs font-semibold">
              لم نعثر على رمز مطابق لـ «{searchQuery}»
            </div>
          )
        ) : (
          <div className="space-y-3.5 p-0.5">
            {ICON_GROUPS.map((group) => (
              <div key={group.id} className="space-y-1.5">
                <div className="flex items-center justify-between px-0.5">
                  <span className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400">
                    {group.label}
                  </span>
                  <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500">
                    {group.icons.length}
                  </span>
                </div>
                <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5">
                  {group.icons.map((icon) => {
                    const isSelected = resolvedValue === icon.name;
                    return (
                      <button
                        key={`${group.id}-${icon.name}`}
                        type="button"
                        onClick={() => onChange(icon.name)}
                        title={icon.label}
                        aria-label={icon.label}
                        aria-pressed={isSelected}
                        className={cn(
                          'flex items-center justify-center aspect-square rounded-xl transition-all border cursor-pointer',
                          isSelected
                            ? 'text-white border-transparent scale-105 shadow-md'
                            : 'bg-white dark:bg-slate-900 border-slate-200/70 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-emerald-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:scale-105'
                        )}
                        style={isSelected ? { backgroundColor: accentColor } : undefined}
                      >
                        <DynamicIcon name={icon.name} size={18} animate={false} />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

interface IconSelectProps {
  value: string;
  onChange: (icon: string) => void;
  availableIcons?: string[];
  className?: string;
  accentColor?: string;
}

export const IconSelect: React.FC<IconSelectProps> = ({
  value,
  onChange,
  className = '',
  accentColor = '#10b981',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const resolvedValue = resolveIconName(value);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  return (
    <div className={cn('relative font-tajawal', className)} ref={dropdownRef} dir="rtl">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full flex items-center justify-between px-3 h-10 rounded-xl border-2 border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:border-emerald-400/60 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all outline-none cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="size-6 rounded-lg flex items-center justify-center text-white shrink-0"
            style={{ backgroundColor: accentColor }}
          >
            <DynamicIcon name={resolvedValue} size={14} animate={false} />
          </div>
          <span className="text-xs font-bold truncate">{getIconLabel(resolvedValue)}</span>
        </div>
        <ChevronDown
          size={14}
          className={cn(
            'text-slate-400 dark:text-slate-500 transition-transform shrink-0',
            isOpen && 'rotate-180 text-emerald-500'
          )}
        />
      </button>

      {isOpen && (
        <div className="absolute z-50 w-80 max-w-[calc(100vw-2rem)] mt-2 right-0 bg-slate-50 dark:bg-slate-950 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-3">
          <IconPickerGrid
            value={resolvedValue}
            accentColor={accentColor}
            maxHeightClass="max-h-56"
            onChange={(icon) => {
              onChange(icon);
              setIsOpen(false);
            }}
          />
        </div>
      )}
    </div>
  );
};
