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
  railHex: string;
  railTextHex: string;
  railBorderHex: string;
  headerBg: string;
  headerBorder: string;
  bottomBarBg: string;
  surfaceBg: string;
  surfaceHex: string;
  surfaceMutedHex: string;
  borderHex: string;
  textPrimary: string;
  textPrimaryHex: string;
  textMuted: string;
  accentHex: string;
  navyHex: string;
  isDark: boolean;
  isRailLight?: boolean;
}

export const CORPORATE_CANVAS_PALETTES: Record<CorporateCanvasId, CorporateCanvasPalette> = {
  executive_white: {
    id: 'executive_white',
    label: 'Executive White',
    description: 'Clean white canvas with deep corporate navy & brand orange',
    swatch: '#002870',
    shellBg: 'bg-[#F4F6FA] text-slate-900',
    railBg: 'bg-[#001F54] text-white border-[#00153A]',
    railHex: '#001F54',
    railTextHex: '#F8FAFC',
    railBorderHex: '#0A2E6E',
    headerBg: 'bg-white/95 text-slate-900',
    headerBorder: 'border-slate-200',
    bottomBarBg: 'bg-white/95 border-slate-200 text-slate-800',
    surfaceBg: 'bg-white',
    surfaceHex: '#FFFFFF',
    surfaceMutedHex: '#F8FAFC',
    borderHex: '#E2E8F0',
    textPrimary: 'text-slate-900',
    textPrimaryHex: '#0F172A',
    textMuted: 'text-slate-500',
    accentHex: ATLAS_BRAND_COLORS.brandOrange,
    navyHex: ATLAS_BRAND_COLORS.deepNavy,
    isDark: false,
    isRailLight: false
  },
  slate_blueprint: {
    id: 'slate_blueprint',
    label: 'Slate Blueprint',
    description: 'Cool architectural blueprint slate & electric cobalt',
    swatch: '#1C38F5',
    shellBg: 'bg-[#E6EEF8] text-slate-900',
    railBg: 'bg-[#162B4D] text-slate-100 border-[#223D6B]',
    railHex: '#162B4D',
    railTextHex: '#F1F5F9',
    railBorderHex: '#254275',
    headerBg: 'bg-[#F2F6FC]/95 text-slate-900',
    headerBorder: 'border-[#CBD8EA]',
    bottomBarBg: 'bg-[#F2F6FC]/95 border-[#CBD8EA] text-slate-800',
    surfaceBg: 'bg-[#F9FBFF]',
    surfaceHex: '#F9FBFF',
    surfaceMutedHex: '#E8EFFA',
    borderHex: '#C8D6EB',
    textPrimary: 'text-slate-900',
    textPrimaryHex: '#0F172A',
    textMuted: 'text-slate-600',
    accentHex: ATLAS_BRAND_COLORS.electricBlue,
    navyHex: '#162B4D',
    isDark: false,
    isRailLight: false
  },
  boardroom_dark: {
    id: 'boardroom_dark',
    label: 'Boardroom Dark',
    description: 'Low-glare obsidian chrome for 3D & CAD review',
    swatch: '#0F172A',
    shellBg: 'bg-[#0B1220] text-slate-100',
    railBg: 'bg-[#070D18] text-slate-100 border-slate-800',
    railHex: '#070D18',
    railTextHex: '#F1F5F9',
    railBorderHex: '#1E293B',
    headerBg: 'bg-[#0F172A]/95 text-slate-100',
    headerBorder: 'border-slate-800',
    bottomBarBg: 'bg-[#0F172A]/95 border-slate-800 text-slate-100',
    surfaceBg: 'bg-[#111C31]',
    surfaceHex: '#111C31',
    surfaceMutedHex: '#1B2842',
    borderHex: '#2D3E5E',
    textPrimary: 'text-slate-100',
    textPrimaryHex: '#F1F5F9',
    textMuted: 'text-slate-400',
    accentHex: ATLAS_BRAND_COLORS.brandOrange,
    navyHex: '#2563EB',
    isDark: true,
    isRailLight: false
  },
  warm_stone: {
    id: 'warm_stone',
    label: 'Warm Stone',
    description: 'Warm sand canvas with shaded stone rail & terracotta accents',
    swatch: '#C2410C',
    shellBg: 'bg-[#F5F0E6] text-stone-900',
    railBg: 'bg-[#E5DEC9] text-stone-900 border-[#D2C8AE]',
    railHex: '#E5DEC9',
    railTextHex: '#1C1917',
    railBorderHex: '#CFC4A8',
    headerBg: 'bg-[#FAF7F0]/95 text-stone-900',
    headerBorder: 'border-[#DDD5C3]',
    bottomBarBg: 'bg-[#FAF7F0]/95 border-[#DDD5C3] text-stone-900',
    surfaceBg: 'bg-[#FFFDF8]',
    surfaceHex: '#FFFDF8',
    surfaceMutedHex: '#EFE9DC',
    borderHex: '#DCD3C0',
    textPrimary: 'text-stone-900',
    textPrimaryHex: '#1C1917',
    textMuted: 'text-stone-600',
    accentHex: '#C2410C',
    navyHex: '#44403C',
    isDark: false,
    isRailLight: true
  }
};

export const CORPORATE_CANVAS_LIST: CorporateCanvasPalette[] = Object.values(
  CORPORATE_CANVAS_PALETTES
);

const CANVAS_STORAGE_KEY = 'mdc_canvas_palette_v2';
const STYLE_ELEMENT_ID = 'mdc-corporate-palette-runtime';

export function loadSavedCanvasId(): CorporateCanvasId {
  try {
    const raw = window.localStorage.getItem(CANVAS_STORAGE_KEY) as CorporateCanvasId | null;
    if (raw && raw in CORPORATE_CANVAS_PALETTES) return raw;
  } catch {
    // Ignore storage errors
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

export function applyCorporatePaletteToDocument(id: CorporateCanvasId): void {
  if (typeof document === 'undefined') return;
  const pal = CORPORATE_CANVAS_PALETTES[id] || CORPORATE_CANVAS_PALETTES.executive_white;
  const root = document.documentElement;
  root.dataset.mdcTheme = pal.id;
  root.style.setProperty('--atlas-accent', pal.accentHex);
  root.style.setProperty('--atlas-navy', pal.navyHex);
  root.style.setProperty('--atlas-rail', pal.railHex);
  root.style.setProperty('--atlas-surface', pal.surfaceHex);
  root.style.setProperty('--atlas-surface-muted', pal.surfaceMutedHex);
  root.style.setProperty('--atlas-border', pal.borderHex);
  root.style.setProperty('--atlas-text', pal.textPrimaryHex);

  let styleEl = document.getElementById(STYLE_ELEMENT_ID) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = STYLE_ELEMENT_ID;
    document.head.appendChild(styleEl);
  }

  styleEl.textContent = `
    .navy-bg { background-color: ${pal.navyHex} !important; }
    .navy-text { color: ${pal.isDark ? '#E2E8F0' : pal.navyHex} !important; }
    .coral-bg { background-color: ${pal.accentHex} !important; }
    .coral-text { color: ${pal.accentHex} !important; }
    .mdc-rail-surface {
      background-color: ${pal.railHex} !important;
      color: ${pal.railTextHex} !important;
      border-color: ${pal.railBorderHex} !important;
    }
    ${
      pal.id !== 'executive_white'
        ? `
      main .bg-white { background-color: ${pal.surfaceHex} !important; }
      main .bg-slate-50 { background-color: ${pal.surfaceMutedHex} !important; }
      main .border-slate-200, main .border-slate-300 { border-color: ${pal.borderHex} !important; }
    `
        : ''
    }
    ${
      pal.isDark
        ? `
      main { color: ${pal.textPrimaryHex}; }
      main .text-slate-900, main .text-slate-800, main .text-slate-700 { color: #E2E8F0 !important; }
      main .text-slate-600, main .text-slate-500 { color: #94A3B8 !important; }
      main input, main select, main textarea {
        background-color: #0F172A !important;
        color: #F8FAFC !important;
        border-color: #334155 !important;
      }
    `
        : ''
    }
  `;
}
