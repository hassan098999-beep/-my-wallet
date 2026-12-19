import React from 'react';
import { AlignJustify, Check, Moon, Palette, Pipette, RotateCcw, Sparkles, Sun, Type } from 'lucide-react';
import { useAppContext } from '../../store/AppContext';
import { cn, hapticFeedback } from '../../utils';
import {
  ACCENT_PRESETS,
  DARK_TONES,
  DEFAULT_ACCENT_COLOR,
  DEFAULT_DARK_TONE,
  DEFAULT_DENSITY,
  DEFAULT_FONT_SCALE,
  DENSITY_OPTIONS,
  FONT_SCALE_OPTIONS,
  resolveAccentPalette,
  resolveDarkTone,
} from '../../utils/themePreferences';

export const AppearanceManager: React.FC = () => {
  const {
    theme,
    setTheme,
    accentColor,
    setAccentColor,
    customAccentHex,
    setCustomAccentHex,
    darkTone,
    setDarkTone,
    fontScale,
    setFontScale,
    density,
    setDensity,
    resetAppearance,
  } = useAppContext();

  const activePalette = resolveAccentPalette(accentColor, customAccentHex);
  const activeTone = resolveDarkTone(darkTone);
  const isCustomModified =
    accentColor !== DEFAULT_ACCENT_COLOR ||
    darkTone !== DEFAULT_DARK_TONE ||
    fontScale !== DEFAULT_FONT_SCALE ||
    density !== DEFAULT_DENSITY;

  return (
    <div className="space-y-6 text-right font-tajawal" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0">
            <Palette size={20} />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              تخصيص المظهر والألوان
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              اختر اللون الرئيسي للتطبيق ودرجة الوضع المظلم المريحة لعينيك
            </p>
          </div>
        </div>

        {isCustomModified && (
          <button
            type="button"
            onClick={() => {
              hapticFeedback('light');
              resetAppearance();
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer shrink-0"
          >
            <RotateCcw size={14} />
            <span>استعادة الافتراضي</span>
          </button>
        )}
      </div>

      {/* 1. Light / Dark Mode Switch */}
      <section className="space-y-2.5">
        <h3 className="text-xs font-black text-slate-700 dark:text-slate-200">
          وضع العرض
        </h3>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              hapticFeedback('light');
              setTheme('light');
            }}
            className={cn(
              'p-3.5 rounded-2xl border-2 transition-all flex items-center gap-3 text-right cursor-pointer',
              theme === 'light'
                ? 'border-primary-500 bg-primary-50/70 dark:bg-primary-950/25 shadow-xs'
                : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 hover:border-slate-300 dark:hover:border-slate-700'
            )}
          >
            <div
              className={cn(
                'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border',
                theme === 'light'
                  ? 'bg-white border-primary-200 text-amber-500 shadow-2xs'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400'
              )}
            >
              <Sun size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                الوضع الفاتح
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                مشرق وواضح للنهار
              </p>
            </div>
            {theme === 'light' && (
              <span className="w-5 h-5 rounded-full bg-primary-500 text-white flex items-center justify-center shrink-0">
                <Check size={12} strokeWidth={3} />
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              hapticFeedback('light');
              setTheme('dark');
            }}
            className={cn(
              'p-3.5 rounded-2xl border-2 transition-all flex items-center gap-3 text-right cursor-pointer',
              theme === 'dark'
                ? 'border-primary-500 bg-primary-50/70 dark:bg-primary-950/25 shadow-xs'
                : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 hover:border-slate-300 dark:hover:border-slate-700'
            )}
          >
            <div
              className={cn(
                'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border',
                theme === 'dark'
                  ? 'bg-slate-900 border-primary-500/40 text-primary-400 shadow-2xs'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              )}
            >
              <Moon size={19} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                الوضع المظلم
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                مريح للعين في الليل
              </p>
            </div>
            {theme === 'dark' && (
              <span className="w-5 h-5 rounded-full bg-primary-500 text-white flex items-center justify-center shrink-0">
                <Check size={12} strokeWidth={3} />
              </span>
            )}
          </button>
        </div>
      </section>

      {/* 2. Primary Accent Color Picker */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-black text-slate-700 dark:text-slate-200">
            اللون الرئيسي للتطبيق
          </h3>
          <span className="text-[11px] font-bold text-slate-400">
            يتطبق فوراً على الأزرار والتنقل
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {ACCENT_PRESETS.map((preset) => {
            const isSelected = accentColor === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  hapticFeedback('light');
                  setAccentColor(preset.id);
                }}
                className={cn(
                  'p-3 rounded-2xl border-2 transition-all flex items-center gap-2.5 text-right cursor-pointer active:scale-[0.98]',
                  isSelected
                    ? 'border-primary-500 bg-primary-50/60 dark:bg-primary-950/25 shadow-xs'
                    : 'border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900/60 hover:border-slate-300 dark:hover:border-slate-700'
                )}
              >
                <span
                  className="w-9 h-9 rounded-xl shrink-0 flex items-center justify-center text-white shadow-sm"
                  style={{
                    backgroundImage: `linear-gradient(135deg, ${preset.swatch}, ${preset.accentEnd})`,
                  }}
                >
                  {isSelected && <Check size={16} strokeWidth={3} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black text-slate-900 dark:text-white truncate">
                    {preset.name}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {preset.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Custom Color Picker Row */}
        <label
          className={cn(
            'p-3.5 rounded-2xl border-2 transition-all flex items-center justify-between gap-3 cursor-pointer',
            accentColor === 'custom'
              ? 'border-primary-500 bg-primary-50/50 dark:bg-primary-950/25'
              : 'border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/30 hover:border-primary-400'
          )}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-10 h-10 rounded-xl shrink-0 flex items-center justify-center text-white shadow-sm border border-white/40"
              style={{ backgroundColor: customAccentHex }}
            >
              <Pipette size={17} />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-black text-slate-900 dark:text-white">
                اختيار لون مخصص
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                اضغط لانتقاء أي درجة لون تفضلها
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              dir="ltr"
              className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-700 dark:text-slate-200"
            >
              {customAccentHex.toUpperCase()}
            </span>
            <input
              type="color"
              value={customAccentHex}
              onChange={(e) => setCustomAccentHex(e.target.value)}
              aria-label="اختيار لون مخصص للتطبيق"
              className="w-9 h-9 rounded-lg border-0 bg-transparent cursor-pointer p-0"
            />
          </div>
        </label>
      </section>

      {/* 3. Dark Mode Shades */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-black text-slate-700 dark:text-slate-200">
            درجات الوضع المظلم
          </h3>
          {theme !== 'dark' && (
            <button
              type="button"
              onClick={() => {
                hapticFeedback('light');
                setTheme('dark');
              }}
              className="text-[11px] font-bold text-primary-600 dark:text-primary-400 hover:underline cursor-pointer"
            >
              تفعيل الوضع المظلم للمعاينة
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {DARK_TONES.map((tone) => {
            const isSelected = darkTone === tone.id;
            return (
              <button
                key={tone.id}
                type="button"
                onClick={() => {
                  hapticFeedback('light');
                  setDarkTone(tone.id);
                  if (theme !== 'dark') {
                    setTheme('dark');
                  }
                }}
                className={cn(
                  'rounded-2xl border-2 p-2.5 transition-all text-right cursor-pointer active:scale-[0.98] space-y-2',
                  isSelected
                    ? 'border-primary-500 bg-primary-50/50 dark:bg-primary-950/25 shadow-xs'
                    : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/50 hover:border-slate-300 dark:hover:border-slate-700'
                )}
              >
                {/* Miniature UI swatch showing exact canvas/surface/card/border */}
                <div
                  className="h-16 rounded-xl p-2 flex flex-col justify-between border overflow-hidden"
                  style={{
                    backgroundColor: tone.canvas,
                    borderColor: tone.border,
                  }}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className="h-2.5 w-10 rounded-full"
                      style={{ backgroundColor: tone.elevated }}
                    />
                    <span
                      className="w-3.5 h-3.5 rounded-full"
                      style={{ backgroundColor: activePalette.swatch }}
                    />
                  </div>
                  <div
                    className="rounded-lg p-1.5 border flex items-center justify-between gap-1"
                    style={{
                      backgroundColor: tone.card,
                      borderColor: tone.border,
                    }}
                  >
                    <span
                      className="h-2 w-8 rounded-full"
                      style={{ backgroundColor: tone.border }}
                    />
                    <span
                      className="h-2.5 w-5 rounded-md"
                      style={{ backgroundColor: activePalette.swatch }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-1 px-0.5">
                  <div className="min-w-0">
                    <p className="text-xs font-black text-slate-900 dark:text-white truncate">
                      {tone.name}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {tone.description}
                    </p>
                  </div>
                  {isSelected && (
                    <span className="w-5 h-5 rounded-full bg-primary-500 text-white flex items-center justify-center shrink-0">
                      <Check size={12} strokeWidth={3} />
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Font Scale & Display Density */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-black text-slate-700 dark:text-slate-200">
            <Type size={14} className="text-primary-500" />
            <span>حجم الخط</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {FONT_SCALE_OPTIONS.map((opt) => {
              const isSelected = fontScale === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    hapticFeedback('light');
                    setFontScale(opt.id);
                  }}
                  className={cn(
                    'p-3 rounded-2xl border-2 text-center transition-all cursor-pointer space-y-1',
                    isSelected
                      ? 'border-primary-500 bg-primary-50/60 dark:bg-primary-950/25 shadow-xs'
                      : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/50 hover:border-slate-300 dark:hover:border-slate-700'
                  )}
                >
                  <span className={cn('block font-black text-slate-900 dark:text-white', opt.sampleClass)}>
                    أب
                  </span>
                  <span className="block text-xs font-black text-slate-800 dark:text-slate-100">
                    {opt.name}
                  </span>
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
                    {opt.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-black text-slate-700 dark:text-slate-200">
            <AlignJustify size={14} className="text-primary-500" />
            <span>كثافة العرض والمسافات</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {DENSITY_OPTIONS.map((opt) => {
              const isSelected = density === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    hapticFeedback('light');
                    setDensity(opt.id);
                  }}
                  className={cn(
                    'p-3 rounded-2xl border-2 text-center transition-all cursor-pointer space-y-1',
                    isSelected
                      ? 'border-primary-500 bg-primary-50/60 dark:bg-primary-950/25 shadow-xs'
                      : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/50 hover:border-slate-300 dark:hover:border-slate-700'
                  )}
                >
                  <span className="block text-xs font-black text-slate-900 dark:text-white">
                    {opt.name}
                  </span>
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
                    {opt.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Live Theme Preview */}
      <section className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-1.5 text-xs font-black text-slate-700 dark:text-slate-200">
          <Sparkles size={14} className="text-primary-500" />
          <span>معاينة حية لمظهر التطبيق</span>
        </div>

        <div
          className="rounded-3xl p-4 sm:p-5 border transition-colors"
          style={
            theme === 'dark'
              ? {
                  backgroundColor: activeTone.canvas,
                  borderColor: activeTone.border,
                }
              : undefined
          }
        >
          <div
            className="rounded-2xl p-4 border space-y-3 transition-colors"
            style={
              theme === 'dark'
                ? {
                    backgroundColor: activeTone.card,
                    borderColor: activeTone.border,
                  }
                : {
                    backgroundColor: '#ffffff',
                    borderColor: '#e2e8f0',
                  }
            }
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p
                  className={cn(
                    'text-[11px] font-bold',
                    theme === 'dark' ? 'text-slate-400' : 'text-slate-500'
                  )}
                >
                  الرصيد المتاح
                </p>
                <p
                  dir="ltr"
                  className={cn(
                    'text-xl font-black font-mono tabular-nums mt-0.5',
                    theme === 'dark' ? 'text-white' : 'text-slate-900'
                  )}
                >
                  1,250.500
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-primary-500/15 text-primary-600 dark:text-primary-300">
                ضمن الميزانية
              </span>
            </div>

            <div className="h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full w-2/3 rounded-full"
                style={{
                  backgroundImage: `linear-gradient(to left, ${activePalette.swatch}, ${activePalette.accentEnd})`,
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="btn-primary text-xs py-2 px-4 pointer-events-none">
                إضافة مصروف
              </span>
              <span className="btn-secondary text-xs py-2 px-4 pointer-events-none">
                التفاصيل
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default AppearanceManager;
