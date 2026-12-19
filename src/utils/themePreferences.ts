import { safeStorage } from '../utils';

export type ThemeMode = 'light' | 'dark';

export type AccentPresetId =
  | 'emerald'
  | 'blue'
  | 'indigo'
  | 'violet'
  | 'rose'
  | 'amber'
  | 'teal'
  | 'cyan'
  | 'custom';

export type DarkToneId =
  | 'midnight'
  | 'oled'
  | 'charcoal'
  | 'graphite'
  | 'nordic'
  | 'forest';

export type FontScaleId = 'small' | 'normal' | 'large';
export type DensityId = 'compact' | 'comfortable' | 'spacious';

export type ShadeKey =
  | '50'
  | '100'
  | '200'
  | '300'
  | '400'
  | '500'
  | '600'
  | '700'
  | '800'
  | '900'
  | '950';

export type ShadeScale = Record<ShadeKey, string>;

export interface AccentPreset {
  id: Exclude<AccentPresetId, 'custom'>;
  name: string;
  description: string;
  swatch: string;
  accentEnd: string;
  shades: ShadeScale;
}

export interface DarkTonePreset {
  id: DarkToneId;
  name: string;
  description: string;
  canvas: string;
  surface: string;
  card: string;
  elevated: string;
  border: string;
}

export const THEME_STORAGE_KEYS = {
  mode: 'masarifi_theme',
  accent: 'masarifi_accent_color',
  customHex: 'masarifi_custom_accent_hex',
  darkTone: 'masarifi_dark_tone',
  fontScale: 'masarifi_font_scale',
  density: 'masarifi_density',
} as const;

export const DEFAULT_ACCENT_COLOR: AccentPresetId = 'emerald';
export const DEFAULT_CUSTOM_ACCENT_HEX = '#10b981';
export const DEFAULT_DARK_TONE: DarkToneId = 'midnight';
export const DEFAULT_FONT_SCALE: FontScaleId = 'normal';
export const DEFAULT_DENSITY: DensityId = 'comfortable';

export const FONT_SCALE_OPTIONS: Array<{
  id: FontScaleId;
  name: string;
  description: string;
  rootPx: string;
  sampleClass: string;
}> = [
  { id: 'small', name: 'صغير', description: 'عرض معلومات أكثر', rootPx: '14.5px', sampleClass: 'text-xs' },
  { id: 'normal', name: 'متوسط', description: 'الافتراضي المتوازن', rootPx: '16px', sampleClass: 'text-sm' },
  { id: 'large', name: 'كبير', description: 'مريح وواضح للقراءة', rootPx: '17.5px', sampleClass: 'text-base' },
];

export const DENSITY_OPTIONS: Array<{
  id: DensityId;
  name: string;
  description: string;
  spacingScale: string;
}> = [
  { id: 'compact', name: 'مضغوط', description: 'مسافات أقل ومحتوى أكثر', spacingScale: '0.88' },
  { id: 'comfortable', name: 'متوازن', description: 'المسافات الافتراضية', spacingScale: '1' },
  { id: 'spacious', name: 'مريح', description: 'مساحات تنفس أوسع', spacingScale: '1.12' },
];

export const ACCENT_PRESETS: AccentPreset[] = [
  {
    id: 'emerald',
    name: 'زمردي',
    description: 'الهوية الكلاسيكية',
    swatch: '#10b981',
    accentEnd: '#0d9488',
    shades: {
      '50': '#ecfdf5',
      '100': '#d1fae5',
      '200': '#a7f3d0',
      '300': '#6ee7b7',
      '400': '#34d399',
      '500': '#10b981',
      '600': '#059669',
      '700': '#047857',
      '800': '#065f46',
      '900': '#064e3b',
      '950': '#022c22',
    },
  },
  {
    id: 'teal',
    name: 'فيروزي',
    description: 'هادئ ومتوازن',
    swatch: '#14b8a6',
    accentEnd: '#0891b2',
    shades: {
      '50': '#f0fdfa',
      '100': '#ccfbf1',
      '200': '#99f6e4',
      '300': '#5eead4',
      '400': '#2dd4bf',
      '500': '#14b8a6',
      '600': '#0d9488',
      '700': '#0f766e',
      '800': '#115e59',
      '900': '#134e4a',
      '950': '#042f2e',
    },
  },
  {
    id: 'cyan',
    name: 'سماوي',
    description: 'منعش ومشرق',
    swatch: '#06b6d4',
    accentEnd: '#0284c7',
    shades: {
      '50': '#ecfeff',
      '100': '#cffafe',
      '200': '#a5f3fc',
      '300': '#67e8f9',
      '400': '#22d3ee',
      '500': '#06b6d4',
      '600': '#0891b2',
      '700': '#0e7490',
      '800': '#155e75',
      '900': '#164e63',
      '950': '#083344',
    },
  },
  {
    id: 'blue',
    name: 'أزرق ملكي',
    description: 'احترافي وواضح',
    swatch: '#3b82f6',
    accentEnd: '#4f46e5',
    shades: {
      '50': '#eff6ff',
      '100': '#dbeafe',
      '200': '#bfdbfe',
      '300': '#93c5fd',
      '400': '#60a5fa',
      '500': '#3b82f6',
      '600': '#2563eb',
      '700': '#1d4ed8',
      '800': '#1e40af',
      '900': '#1e3a8a',
      '950': '#172554',
    },
  },
  {
    id: 'indigo',
    name: 'نيلي',
    description: 'عميق وعصري',
    swatch: '#6366f1',
    accentEnd: '#7c3aed',
    shades: {
      '50': '#eef2ff',
      '100': '#e0e7ff',
      '200': '#c7d2fe',
      '300': '#a5b4fc',
      '400': '#818cf8',
      '500': '#6366f1',
      '600': '#4f46e5',
      '700': '#4338ca',
      '800': '#3730a3',
      '900': '#312e81',
      '950': '#1e1b4b',
    },
  },
  {
    id: 'violet',
    name: 'بنفسجي',
    description: 'أنيق ومميز',
    swatch: '#8b5cf6',
    accentEnd: '#c026d3',
    shades: {
      '50': '#f5f3ff',
      '100': '#ede9fe',
      '200': '#ddd6fe',
      '300': '#c4b5fd',
      '400': '#a78bfa',
      '500': '#8b5cf6',
      '600': '#7c3aed',
      '700': '#6d28d9',
      '800': '#5b21b6',
      '900': '#4c1d95',
      '950': '#2e1065',
    },
  },
  {
    id: 'rose',
    name: 'وردي',
    description: 'دافئ وحيوي',
    swatch: '#f43f5e',
    accentEnd: '#db2777',
    shades: {
      '50': '#fff1f2',
      '100': '#ffe4e6',
      '200': '#fecdd3',
      '300': '#fda4af',
      '400': '#fb7185',
      '500': '#f43f5e',
      '600': '#e11d48',
      '700': '#be123c',
      '800': '#9f1239',
      '900': '#881337',
      '950': '#4c0519',
    },
  },
  {
    id: 'amber',
    name: 'كهرماني',
    description: 'ذهبي وفخم',
    swatch: '#f59e0b',
    accentEnd: '#ea580c',
    shades: {
      '50': '#fffbeb',
      '100': '#fef3c7',
      '200': '#fde68a',
      '300': '#fcd34d',
      '400': '#fbbf24',
      '500': '#f59e0b',
      '600': '#d97706',
      '700': '#b45309',
      '800': '#92400e',
      '900': '#78350f',
      '950': '#451a03',
    },
  },
];

export const DARK_TONES: DarkTonePreset[] = [
  {
    id: 'midnight',
    name: 'ليلي عميق',
    description: 'الافتراضي المتوازن',
    canvas: '#070b14',
    surface: '#0c121e',
    card: '#0f172a',
    elevated: '#1e293b',
    border: '#334155',
  },
  {
    id: 'oled',
    name: 'أسود OLED',
    description: 'أسود خالص وموفر للطاقة',
    canvas: '#000000',
    surface: '#050507',
    card: '#0d0d10',
    elevated: '#18181b',
    border: '#27272a',
  },
  {
    id: 'charcoal',
    name: 'فحمي ناعم',
    description: 'رمادي محايد ومريح للعين',
    canvas: '#111315',
    surface: '#16181c',
    card: '#1b1e23',
    elevated: '#262a31',
    border: '#373c46',
  },
  {
    id: 'graphite',
    name: 'دافئ قهوي',
    description: 'درجة دافئة للقراءة الليلية',
    canvas: '#141210',
    surface: '#191614',
    card: '#1f1b18',
    elevated: '#2c2623',
    border: '#413934',
  },
  {
    id: 'nordic',
    name: 'نورديك هادئ',
    description: 'أزرق رمادي لطيف وهادئ',
    canvas: '#0f1419',
    surface: '#141b22',
    card: '#19222b',
    elevated: '#24303c',
    border: '#344454',
  },
  {
    id: 'forest',
    name: 'غابة داكنة',
    description: 'مسحة خضراء ليلية ناعمة',
    canvas: '#07110e',
    surface: '#0b1713',
    card: '#10201a',
    elevated: '#193028',
    border: '#26463b',
  },
];

function isValidHex(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value.trim());
}

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  return { h: h * 360, s: s * 100, l: l * 100 };
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const light = Math.max(0, Math.min(100, l)) / 100;

  const a = sat * Math.min(light, 1 - light);
  const f = (n: number) => {
    const k = (n + hue / 30) % 12;
    const color = light - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

export function generateShadeScaleFromHex(hex: string): {
  shades: ShadeScale;
  accentEnd: string;
} {
  const safeHex = isValidHex(hex) ? hex.trim() : DEFAULT_CUSTOM_ACCENT_HEX;
  const { h, s } = hexToHsl(safeHex);
  const clampedS = Math.max(25, Math.min(92, s));

  const shades: ShadeScale = {
    '50': hslToHex(h, Math.min(95, clampedS), 96),
    '100': hslToHex(h, Math.min(92, clampedS), 91),
    '200': hslToHex(h, Math.min(90, clampedS), 82),
    '300': hslToHex(h, Math.min(88, clampedS), 71),
    '400': hslToHex(h, clampedS, 58),
    '500': safeHex,
    '600': hslToHex(h, Math.min(96, clampedS + 4), 40),
    '700': hslToHex(h, Math.min(96, clampedS + 6), 33),
    '800': hslToHex(h, Math.min(96, clampedS + 6), 27),
    '900': hslToHex(h, Math.min(94, clampedS + 4), 22),
    '950': hslToHex(h, Math.min(90, clampedS), 13),
  };

  return {
    shades,
    accentEnd: hslToHex(h + 18, Math.min(92, clampedS + 2), 42),
  };
}

export function resolveAccentPalette(
  accentId: AccentPresetId,
  customHex: string
): { shades: ShadeScale; accentEnd: string; swatch: string } {
  if (accentId === 'custom') {
    const safeHex = isValidHex(customHex) ? customHex.trim() : DEFAULT_CUSTOM_ACCENT_HEX;
    const generated = generateShadeScaleFromHex(safeHex);
    return { ...generated, swatch: safeHex };
  }
  const preset = ACCENT_PRESETS.find((p) => p.id === accentId) || ACCENT_PRESETS[0];
  return { shades: preset.shades, accentEnd: preset.accentEnd, swatch: preset.swatch };
}

export function resolveDarkTone(toneId: DarkToneId): DarkTonePreset {
  return DARK_TONES.find((t) => t.id === toneId) || DARK_TONES[0];
}

export function isAccentPresetId(val: unknown): val is AccentPresetId {
  return (
    typeof val === 'string' &&
    (val === 'custom' || ACCENT_PRESETS.some((p) => p.id === val))
  );
}

export function isDarkToneId(val: unknown): val is DarkToneId {
  return typeof val === 'string' && DARK_TONES.some((t) => t.id === val);
}

export function isFontScaleId(val: unknown): val is FontScaleId {
  return typeof val === 'string' && FONT_SCALE_OPTIONS.some((f) => f.id === val);
}

export function isDensityId(val: unknown): val is DensityId {
  return typeof val === 'string' && DENSITY_OPTIONS.some((d) => d.id === val);
}

export function loadStoredThemePreferences(): {
  theme: ThemeMode;
  accentColor: AccentPresetId;
  customAccentHex: string;
  darkTone: DarkToneId;
  fontScale: FontScaleId;
  density: DensityId;
} {
  const rawMode = safeStorage.getItem(THEME_STORAGE_KEYS.mode);
  const rawAccent = safeStorage.getItem(THEME_STORAGE_KEYS.accent);
  const rawCustomHex = safeStorage.getItem(THEME_STORAGE_KEYS.customHex);
  const rawDarkTone = safeStorage.getItem(THEME_STORAGE_KEYS.darkTone);
  const rawFontScale = safeStorage.getItem(THEME_STORAGE_KEYS.fontScale);
  const rawDensity = safeStorage.getItem(THEME_STORAGE_KEYS.density);

  return {
    theme: rawMode === 'dark' ? 'dark' : 'light',
    accentColor: isAccentPresetId(rawAccent) ? rawAccent : DEFAULT_ACCENT_COLOR,
    customAccentHex:
      rawCustomHex && isValidHex(rawCustomHex)
        ? rawCustomHex.trim()
        : DEFAULT_CUSTOM_ACCENT_HEX,
    darkTone: isDarkToneId(rawDarkTone) ? rawDarkTone : DEFAULT_DARK_TONE,
    fontScale: isFontScaleId(rawFontScale) ? rawFontScale : DEFAULT_FONT_SCALE,
    density: isDensityId(rawDensity) ? rawDensity : DEFAULT_DENSITY,
  };
}

export function applyThemePreferences(params: {
  theme: ThemeMode;
  accentColor: AccentPresetId;
  customAccentHex: string;
  darkTone: DarkToneId;
  fontScale?: FontScaleId;
  density?: DensityId;
}): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const isDark = params.theme === 'dark';

  root.classList.toggle('dark', isDark);
  root.dataset.accent = params.accentColor;
  root.dataset.darkTone = params.darkTone;

  const fontScaleOpt =
    FONT_SCALE_OPTIONS.find((f) => f.id === (params.fontScale || DEFAULT_FONT_SCALE)) ||
    FONT_SCALE_OPTIONS[1];
  root.dataset.fontScale = fontScaleOpt.id;
  root.style.fontSize = fontScaleOpt.rootPx;

  const densityOpt =
    DENSITY_OPTIONS.find((d) => d.id === (params.density || DEFAULT_DENSITY)) ||
    DENSITY_OPTIONS[1];
  root.dataset.density = densityOpt.id;
  root.style.setProperty('--app-density-scale', densityOpt.spacingScale);

  const palette = resolveAccentPalette(params.accentColor, params.customAccentHex);
  (Object.keys(palette.shades) as ShadeKey[]).forEach((shade) => {
    root.style.setProperty(`--color-primary-${shade}`, palette.shades[shade]);
    root.style.setProperty(`--color-emerald-${shade}`, palette.shades[shade]);
  });
  root.style.setProperty('--color-accent-end', palette.accentEnd);

  const tone = resolveDarkTone(params.darkTone);
  root.style.setProperty('--app-dark-canvas', tone.canvas);
  root.style.setProperty('--app-dark-surface', tone.surface);
  root.style.setProperty('--app-dark-card', tone.card);
  root.style.setProperty('--app-dark-elevated', tone.elevated);
  root.style.setProperty('--app-dark-border', tone.border);

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', isDark ? tone.surface : '#f8fafc');
  }
}

export function applyStoredThemeEarly(): void {
  applyThemePreferences(loadStoredThemePreferences());
}
