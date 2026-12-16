import React from 'react';
import { Check, Pipette } from 'lucide-react';
import { COLOR_PALETTE } from '../constants/categoryCatalog';
import { cn } from '../utils';

interface ColorPickerProps {
  value: string;
  onChange: (color: string) => void;
  compact?: boolean;
}

export const ColorPicker: React.FC<ColorPickerProps> = ({ value, onChange, compact = false }) => {
  const normalizedValue = (value || '#10b981').toLowerCase();

  return (
    <div className="space-y-3 font-tajawal" dir="rtl">
      <div
        className={cn(
          'grid gap-2',
          compact ? 'grid-cols-8' : 'grid-cols-6 sm:grid-cols-8'
        )}
      >
        {COLOR_PALETTE.map((swatch) => {
          const isSelected = normalizedValue === swatch.hex.toLowerCase();
          return (
            <button
              key={swatch.hex}
              type="button"
              title={swatch.label}
              aria-label={`لون ${swatch.label}`}
              aria-pressed={isSelected}
              onClick={() => onChange(swatch.hex)}
              className={cn(
                'rounded-xl flex items-center justify-center transition-all cursor-pointer relative',
                compact ? 'w-7 h-7' : 'w-8 h-8 sm:w-9 sm:h-9',
                isSelected
                  ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900 scale-105 shadow-md'
                  : 'hover:scale-110 ring-1 ring-black/10 dark:ring-white/15'
              )}
              style={{ backgroundColor: swatch.hex }}
            >
              {isSelected && <Check size={14} strokeWidth={3} className="text-white drop-shadow-xs" />}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2.5 pt-1">
        <label className="flex items-center gap-2 flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 cursor-pointer hover:border-emerald-400 transition-colors">
          <Pipette size={14} className="text-slate-400 shrink-0" />
          <span className="text-xs font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">
            لون مخصص
          </span>
          <input
            type="color"
            value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#10b981'}
            onChange={(e) => onChange(e.target.value)}
            aria-label="اختيار لون مخصص"
            className="mr-auto w-7 h-6 rounded-md cursor-pointer border-0 bg-transparent p-0"
          />
        </label>
        <span
          dir="ltr"
          className="px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700/70 uppercase"
        >
          {normalizedValue}
        </span>
      </div>
    </div>
  );
};
