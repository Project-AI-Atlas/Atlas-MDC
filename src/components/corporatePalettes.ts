import { ATLAS_BRAND_COLORS } from './atlasTypography';

export type CorporateCanvasId =
  | 'executive_white'
  | 'slate_blueprint'
  | 'boardroom_dark'
  | 'warm_stone';

export interface CorporateCanvasPalette {
  id: CorporateCanvasId;
  label: string;
  description: string;
  swatch: string;
  shellBg: string;
  railBg: string;
  headerBg: string;
  headerBorder: string;
  surfaceBg: string;
  textPrimary: string;
  textMuted: string;
  accentHex: string;
  navyHex: string;
  isDark: boolean;
}

export const CORPORATE_CANVAS_PALETTES: Record<CorporateCanvasId, CorporateCanvasPalette> = {
  executive_white: {
    id: 'executive_white',
    label: 'Executive White',
    description: 'Clean white canvas with deep navy rail & brand orange accents',
    swatch: '#F4F6FA',
    shellBg: 'bg-[#F4F6FA] text-slate-900',
    railBg: 'bg-[#001F54] text-white border-slate-800',
    headerBg: 'bg-white/95 text-slate-900',
    headerBorder: 'border-slate-200',
    surfaceBg: 'bg-white',
    textPrimary: 'text-slate-900',
    textMuted: 'text-slate-500',
    accentHex: ATLAS_BRAND_COLORS.brandOrange,
    navyHex: ATLAS_BRAND_COLORS.deepNavy,
    isDark: false
  },
  slate_blueprint: {
    id: 'slate_blueprint',
    label: 'Slate Blueprint',
    description: 'Cool architectural slate workspace for CAD & MEP review',
    swatch: '#E2E8F0',
    shellBg: 'bg-[#E9EEF5] text-slate-900',
    railBg: 'bg-[#0F172A] text-white border-slate-800',
    headerBg: 'bg-[#F8FAFC]/95 text-slate-900',
    headerBorder: 'border-slate-300',
    surfaceBg: 'bg-white',
    textPrimary: 'text-slate-900',
    textMuted: 'text-slate-600',
    accentHex: ATLAS_BRAND_COLORS.electricBlue,
    navyHex: '#0F172A',
    isDark: false
  },
  boardroom_dark: {
    id: 'boardroom_dark',
    label: 'Boardroom Dark',
    description: 'Low-glare dark chrome for 3D studio & executive demos',
    swatch: '#0F172A',
    shellBg: 'bg-[#0B1220] text-slate-100',
    railBg: 'bg-[#060B14] text-slate-100 border-slate-800',
    headerBg: 'bg-[#0F172A]/95 text-slate-100',
    headerBorder: 'border-slate-800',
    surfaceBg: 'bg-[#111C31]',
    textPrimary: 'text-slate-100',
    textMuted: 'text-slate-400',
    accentHex: ATLAS_BRAND_COLORS.brandOrange,
    navyHex: ATLAS_BRAND_COLORS.deepNavy,
    isDark: true
  },
  warm_stone: {
    id: 'warm_stone',
    label: 'Warm Stone',
    description: 'Soft neutral paper tone for extended BOQ & proposal sessions',
    swatch: '#F5F3EE',
    shellBg: 'bg-[#F5F3EE] text-stone-900',
    railBg: 'bg-[#1C2434] text-white border-stone-800',
    headerBg: 'bg-[#FAF9F6]/95 text-stone-900',
    headerBorder: 'border-stone-200',
    surfaceBg: 'bg-white',
    textPrimary: 'text-stone-900',
    textMuted: 'text-stone-500',
    accentHex: ATLAS_BRAND_COLORS.brandOrange,
    navyHex: ATLAS_BRAND_COLORS.deepNavy,
    isDark: false
  }
};

export const CORPORATE_CANVAS_LIST: CorporateCanvasPalette[] = Object.values(
  CORPORATE_CANVAS_PALETTES
);

const CANVAS_STORAGE_KEY = 'atlas_mdc_canvas_palette_v1';

export function loadSavedCanvasId(): CorporateCanvasId {
  try {
    const raw = window.localStorage.getItem(CANVAS_STORAGE_KEY) as CorporateCanvasId | null;
    if (raw && raw in CORPORATE_CANVAS_PALETTES) return raw;
  } catch {
    // Ignore storage errors in restricted contexts
  }
  return 'executive_white';
}

export function saveCanvasId(id: CorporateCanvasId): void {
  try {
    window.localStorage.setItem(CANVAS_STORAGE_KEY, id);
  } catch {
    // Ignore storage errors
  }
}
