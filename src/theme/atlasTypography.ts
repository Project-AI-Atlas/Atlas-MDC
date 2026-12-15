/**
 * ATLAS Corporate Typography & Presentation Governance Rules
 * Applies to ATLAS umbrella UI, MDC Configurator, and all corporate exports (.pptx, .pdf, .xlsx).
 * Strictly enterprise-branded — zero consumer/Sutra typography mixing.
 */

export const ATLAS_BRAND_COLORS = {
  brandOrange: '#FF5539',     // RGB(255, 85, 57)  - Primary highlight / split-header accent
  deepNavy: '#002870',        // RGB(0, 40, 112)   - Primary corporate navy
  electricBlue: '#1C38F5',    // RGB(28, 56, 245)  - Interactive / telemetry blue
  teal: '#00B290',            // RGB(0, 178, 144)  - Efficiency / MII / positive status
  amberGold: '#FFB600',       // RGB(255, 182, 0)  - Warning / what-if / highlight
  black: '#000000',           // RGB(0, 0, 0)      - Split-header secondary & crisp body
  white: '#FFFFFF'            // RGB(255, 255, 255)- 16:9 presentation canvas
} as const;

export const ATLAS_TYPOGRAPHY = {
  /** Web UI font stacks (corporate geometric display + Roboto body + tabular numerals) */
  ui: {
    displayFont: "'Tosh A Black', 'Roboto', 'Inter', system-ui, sans-serif",
    bodyFont: "'Roboto', system-ui, -apple-system, sans-serif",
    monoFont: "'Roboto Mono', ui-monospace, SFMono-Regular, monospace",
    numericClass: 'tabular-nums tracking-tight'
  },

  /** Corporate 16:9 Widescreen PPTX & PDF export rules */
  presentation: {
    canvasAspect: '16:9' as const,
    canvasBackground: '#FFFFFF',
    headerFont: 'Tosh A Black',
    headerSizePt: 24,
    headerStyle: 'Bold Mixed Caps (split Brand Orange #FF5539 + Black #000000)',
    subheaderFont: 'Tosh A Black',
    subheaderSizePt: 22,
    bodyFont: 'Roboto',
    bodyMaxSizePt: 12,
    tableBodySizePt: 10,
    captionSizePt: 9,
    blankBottomFooterInches: 3.1,
    embedTextInsideShapes: true
  }
} as const;

export type AtlasBrandColorKey = keyof typeof ATLAS_BRAND_COLORS;
