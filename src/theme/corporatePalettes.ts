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
  surfaceHex: string;
  surfaceMutedHex: string;
  borderHex: string;
  textPrimary: string;
  textPrimaryHex: string;
  textMuted: string;
  accentHex: string;
  navyHex: string;
  isDark: boolean;
}

export const CORPORATE_CANVAS_PALETTES: Record<CorporateCanvasId, CorporateCanvasPalette> = {
  executive_white: {
    id: 'executive_white',
    label: 'Executive White',
    description: 'Clean white canvas with deep navy & brand orange',
    swatch: '#F4F6FA',
    shellBg: 'bg-[#F4F6FA] text-slate-900',
    railBg: 'bg-[#001F54] text-white border-slate-800',
    headerBg: 'bg-white/95 text-slate-900',
    headerBorder: 'border-slate-200',
    surfaceBg: 'bg-white',
    surfaceHex: '#FFFFFF',
    surfaceMutedHex: '#F8FAFC',
    borderHex: '#E2E8F0',
    textPrimary: 'text-slate-900',
    textPrimaryHex: '#0F172A',
    textMuted: 'text-slate-500',
    accentHex: ATLAS_BRAND_COLORS.brandOrange,
    navyHex: ATLAS_BRAND_COLORS.deepNavy,
    isDark: false
  },
  slate_blueprint: {
    id: 'slate_blueprint',
    label: 'Slate Blueprint',
    description: 'Architectural slate & cobalt blue for CAD & MEP review',
    swatch: '#1C38F5',
    shellBg: 'bg-[#E6EDF6] text-slate-900',
    railBg: 'bg-[#0F172A] text-white border-slate-800',
    headerBg: 'bg-[#F1F5F9]/95 text-slate-900',
    headerBorder: 'border-slate-300',
    surfaceBg: 'bg-[#F8FAFC]',
    surfaceHex: '#F8FAFC',
    surfaceMutedHex: '#E2E8F0',
    borderHex: '#CBD5E1',
    textPrimary: 'text-slate-900',
    textPrimaryHex: '#0F172A',
    textMuted: 'text-slate-600',
    accentHex: ATLAS_BRAND_COLORS.electricBlue,
    navyHex: '#1E293B',
    isDark: false
  },
  boardroom_dark: {
    id: 'boardroom_dark',
    label: 'Boardroom Dark',
    description: 'Full low-glare dark palette for 3D studio & demos',
    swatch: '#0F172A',
    shellBg: 'bg-[#0B1220] text-slate-100',
    railBg: 'bg-[#060B14] text-slate-100 border-slate-800',
    headerBg: 'bg-[#0F172A]/95 text-slate-100',
    headerBorder: 'border-slate-800',
    surfaceBg: 'bg-[#111C31]',
    surfaceHex: '#111C31',
    surfaceMutedHex: '#1E293B',
    borderHex: '#334155',
    textPrimary: 'text-slate-100',
    textPrimaryHex: '#F1F5F9',
    textMuted: 'text-slate-400',
    accentHex: ATLAS_BRAND_COLORS.brandOrange,
    navyHex: '#1D4ED8',
    isDark: true
  },
  warm_stone: {
    id: 'warm_stone',
    label: 'Warm Stone',
    description: 'Warm sand paper tone with terracotta & charcoal accents',
    swatch: '#D97706',
    shellBg: 'bg-[#F3EFE6] text-stone-900',
    railBg: 'bg-[#1F242D] text-stone-100 border-stone-800',
    headerBg: 'bg-[#FAF7F0]/95 text-stone-900',
    headerBorder: 'border-stone-300',
    surfaceBg: 'bg-[#FFFDF9]',
    surfaceHex: '#FFFDF9',
    surfaceMutedHex: '#F5EFE4',
    borderHex: '#DDD6C7',
    textPrimary: 'text-stone-900',
    textPrimaryHex: '#1C1917',
    textMuted: 'text-stone-600',
    accentHex: '#C2410C',
    navyHex: '#292524',
    isDark: false
  }
};

export const CORPORATE_CANVAS_LIST: CorporateCanvasPalette[] = Object.values(
  CORPORATE_CANVAS_PALETTES
);

const CANVAS_STORAGE_KEY = 'atlas_mdc_canvas_palette_v1';
const STYLE_ELEMENT_ID = 'atlas-corporate-palette-runtime';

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

/**
 * Applies the selected corporate palette across the ENTIRE app (cards, primary buttons,
 * accent colors, borders, and dark-mode surfaces) via CSS custom properties & runtime overrides.
 */
export function applyCorporatePaletteToDocument(id: CorporateCanvasId): void {
  if (typeof document === 'undefined') return;
  const pal = CORPORATE_CANVAS_PALETTES[id] || CORPORATE_CANVAS_PALETTES.executive_white;
  const root = document.documentElement;
  root.dataset.atlasTheme = pal.id;
  root.style.setProperty('--atlas-accent', pal.accentHex);
  root.style.setProperty('--atlas-navy', pal.navyHex);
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
