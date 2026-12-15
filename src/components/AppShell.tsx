import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Box,
  ChevronUp,
  Cpu,
  Database,
  FileOutput,
  FolderOpen,
  Home,
  Mail,
  Palette,
  PenTool,
  Save,
  Settings,
  SlidersHorizontal,
  X,
  Zap
} from 'lucide-react';
import type { EngineeringResult, MasterStandards, ProjectDeal } from '../types/mdc';
import { AtlasMdcLogo } from './AtlasMdcLogo';
import { WalletPopover } from './WalletPopover';
import { AccountMenu, type AccountProfile } from './AccountMenu';
import type { OutputSubView } from './Stage3Outputs';
import {
  CORPORATE_CANVAS_LIST,
  CORPORATE_CANVAS_PALETTES,
  type CorporateCanvasId
} from '../theme/corporatePalettes';
import { ATLAS_TYPOGRAPHY } from '../theme/atlasTypography';

export type TopPillar = 'deal_hub' | 'portfolio' | 'deal_studio' | 'supply_chain' | 'master_crud';
export type DesignSubTab =
  | 'container_ws'
  | 'civil_plinth'
  | 'mep_bom'
  | 'telecom_mmr'
  | 'logistics_rigging'
  | 'validation';

export interface ToastNotice {
  id: string;
  message: string;
  tone?: 'success' | 'info' | 'warning';
}

interface AppShellProps {
  pillar: TopPillar;
  studioStage: 1 | 2 | 3;
  designSubTab: DesignSubTab;
  outputSubView: OutputSubView;
  projects: ProjectDeal[];
  currentProject: ProjectDeal;
  eng: EngineeringResult;
  standards: MasterStandards;
  logoDataUrl: string;
  canvasId: CorporateCanvasId;
  lastSavedAt: string;
  migratedFrom: string | null;
  driveToken: string;
  driveStatus: string;
  yantraSignedIn: boolean;
  yantraVaultUnlocked: boolean;
  accountProfile: AccountProfile | null;
  isDirty: boolean;
  whatIfOpen: boolean;
  toasts: ToastNotice[];
  onSelectProject: (id: string) => void;
  onChangeCanvasId: (id: CorporateCanvasId) => void;
  onNavigatePillar: (pillar: TopPillar) => void;
  onNavigateStudio: (stage: 1 | 2 | 3, subTab?: DesignSubTab, outView?: OutputSubView) => void;
  onOpenSaveModal: (mode: 'save' | 'open') => void;
  onOpenEmailModal: () => void;
  onOpenReviewNotes: () => void;
  onOpenYantraAuth: () => void;
  onOpenYantraVault: () => void;
  onOpenYantraKosh: () => void;
  onYantraSignOut: () => void;
  onGoogleSignIn: () => void;
  onToggleWhatIf: () => void;
  onDismissToast: (id: string) => void;
  children: React.ReactNode;
}

const PILLAR_TITLES: Record<TopPillar, string> = {
  deal_hub: 'Deals Home',
  portfolio: 'Portfolio Cost/MW',
  deal_studio: 'Deal Studio',
  supply_chain: 'Supply Chain Data',
  master_crud: 'Master Data Catalogs'
};

const DESIGN_SUBMENU: { id: DesignSubTab; label: string }[] = [
  { id: 'container_ws', label: '1. Container & White-Space' },
  { id: 'civil_plinth', label: '2. Civil, Plinth & BnM' },
  { id: 'mep_bom', label: '3. MEP Synthesis & BOQ' },
  { id: 'telecom_mmr', label: '4. Telecom & Carrier MMR' },
  { id: 'logistics_rigging', label: '5. Logistics & Rigging' },
  { id: 'validation', label: '6. Validation Gate' }
];

const OUTPUT_SUBMENU: { id: OutputSubView; label: string }[] = [
  { id: 'summary_ashrae', label: '1. 15-Point Summary & Climate' },
  { id: 'cad_8', label: '2. 8 Vector CAD Sheets' },
  { id: 'studio_3d', label: '3. 360° 3D Studio' },
  { id: 'equip_schedule', label: '4. Equipment Schedule' },
  { id: 'boq_readonly', label: '5. Consolidated BOQ & TCO' },
  { id: 'l1_l5_civil', label: '6. L1–L5 & Unit Datasheets' }
];

export const AppShell: React.FC<AppShellProps> = ({
  pillar,
  studioStage,
  designSubTab,
  outputSubView,
  projects,
  currentProject,
  eng,
  canvasId,
  lastSavedAt,
  yantraSignedIn,
  yantraVaultUnlocked,
  accountProfile,
  isDirty,
  whatIfOpen,
  toasts,
  onSelectProject,
  onChangeCanvasId,
  onNavigatePillar,
  onNavigateStudio,
  onOpenSaveModal,
  onOpenEmailModal,
  onOpenReviewNotes,
  onOpenYantraAuth,
  onOpenYantraVault,
  onOpenYantraKosh,
  onYantraSignOut,
  onToggleWhatIf,
  onDismissToast,
  children
}) => {
  const [paletteMenuOpen, setPaletteMenuOpen] = useState(false);
  const [popMenuStage, setPopMenuStage] = useState<1 | 2 | 3 | null>(null);
  const paletteRef = useRef<HTMLDivElement | null>(null);
  const bottomPopRef = useRef<HTMLDivElement | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef<boolean>(false);

  const activeCanvas =
    CORPORATE_CANVAS_PALETTES[canvasId] || CORPORATE_CANVAS_PALETTES.executive_white;

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (paletteRef.current && !paletteRef.current.contains(e.target as Node)) {
        setPaletteMenuOpen(false);
      }
      if (bottomPopRef.current && !bottomPopRef.current.contains(e.target as Node)) {
        setPopMenuStage(null);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const startLongPress = (stage: 1 | 2 | 3) => {
    longPressTriggeredRef.current = false;
    if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTriggeredRef.current = true;
      setPopMenuStage(prev => (prev === stage ? null : stage));
    }, 420);
  };

  const cancelLongPress = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleDealStepTap = (stage: 1 | 2 | 3) => {
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      return;
    }
    setPopMenuStage(null);
    onNavigateStudio(stage);
  };

  const noteCount = currentProject.reviewNotes?.length || 0;

  return (
    <div
      className={`min-h-[100dvh] flex flex-col transition-colors duration-200 ${activeCanvas.shellBg}`}
      style={{ fontFamily: ATLAS_TYPOGRAPHY.ui.bodyFont }}
    >
      {/* TOP HEADER: Left = Logo & Context | Right = App-Level Utility Bar */}
      <header
        className={`sticky top-0 z-30 backdrop-blur border-b px-3 sm:px-5 py-2.5 ${activeCanvas.headerBg} ${activeCanvas.headerBorder}`}
      >
        <div className="max-w-[1600px] mx-auto flex items-center justify-between gap-2">
          {/* LEFT: MDC Brand + Active Context */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => onNavigatePillar('deal_hub')}
              className="flex items-center gap-2 text-left flex-shrink-0"
              title={`MDC Studio • Saved ${lastSavedAt}`}
            >
              <AtlasMdcLogo compact={false} theme={activeCanvas.isDark ? 'dark' : 'light'} />
            </button>

            <span className="h-5 w-px bg-slate-300/60 hidden sm:inline-block" />

            {pillar === 'deal_studio' ? (
              <div className="flex items-center gap-1.5 min-w-0">
                <div
                  className={`flex items-center border rounded-xl px-2.5 py-1 min-w-0 ${
                    activeCanvas.isDark
                      ? 'bg-slate-800/80 border-slate-700'
                      : 'bg-slate-100 border-slate-200'
                  }`}
                >
                  <select
                    value={currentProject.id}
                    onChange={e => onSelectProject(e.target.value)}
                    className={`bg-transparent text-xs font-bold focus:outline-none max-w-[130px] sm:max-w-[230px] truncate ${
                      activeCanvas.isDark ? 'text-white' : 'navy-text'
                    }`}
                  >
                    {projects.map(p => (
                      <option key={p.id} value={p.id} className="text-slate-900">
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                {isDirty && (
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold flex-shrink-0"
                    title="Unsaved changes in active deal"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                    <span className="hidden md:inline">Unsaved</span>
                  </span>
                )}
              </div>
            ) : (
              <span
                className={`text-xs sm:text-sm font-black tracking-tight truncate hidden sm:inline ${
                  activeCanvas.isDark ? 'text-slate-200' : 'navy-text'
                }`}
              >
                {PILLAR_TITLES[pillar]}
              </span>
            )}
          </div>

          {/* RIGHT: Deal Quick Actions (when in Deal) + Component 4 Global App Controls */}
          <div className="flex items-center gap-1.5 text-xs flex-shrink-0">
            {pillar === 'deal_studio' && (
              <div className="hidden lg:flex items-center gap-1.5 mr-1 pr-2 border-r border-slate-300/60">
                <button
                  onClick={onToggleWhatIf}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl font-bold border transition ${
                    whatIfOpen
                      ? 'coral-bg text-white border-transparent'
                      : 'bg-amber-50 hover:bg-amber-100 text-amber-950 border-amber-300'
                  }`}
                  title="Quick What-If Simulator"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>What-If</span>
                </button>

                <button
                  onClick={onOpenEmailModal}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-orange-300 bg-orange-50 hover:bg-orange-100 font-bold text-orange-950"
                  title="Email Proposal Pack"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Email</span>
                </button>

                <button
                  onClick={() => onOpenSaveModal('open')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border font-bold ${
                    activeCanvas.isDark
                      ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-100'
                      : 'border-slate-300 bg-white hover:bg-slate-50 navy-text'
                  }`}
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>Open</span>
                </button>

                <button
                  onClick={() => onOpenSaveModal('save')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl navy-bg hover:opacity-95 text-white font-bold"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save</span>
                </button>
              </div>
            )}

            {/* Easel Full-Palette Switcher */}
            <div ref={paletteRef} className="relative">
              <button
                type="button"
                onClick={() => setPaletteMenuOpen(prev => !prev)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition ${
                  activeCanvas.isDark
                    ? 'bg-slate-800 border-slate-700 text-slate-100 hover:bg-slate-700'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
                title={`Palette: ${activeCanvas.label}`}
              >
                <Palette className="w-3.5 h-3.5 coral-text" />
                <span className="hidden xl:inline">{activeCanvas.label}</span>
              </button>

              {paletteMenuOpen && (
                <div
                  className={`absolute right-0 mt-2 w-64 max-w-[calc(100vw-1.5rem)] rounded-2xl shadow-2xl border p-2 z-50 space-y-1 ${
                    activeCanvas.isDark
                      ? 'bg-[#0F172A] border-slate-700 text-slate-100'
                      : 'bg-white border-slate-200 text-slate-900'
                  }`}
                >
                  <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    MDC Workspace Palette
                  </div>
                  {CORPORATE_CANVAS_LIST.map(pal => (
                    <button
                      key={pal.id}
                      type="button"
                      onClick={() => {
                        onChangeCanvasId(pal.id);
                        setPaletteMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition ${
                        pal.id === canvasId
                          ? 'bg-[#FF5539]/15 border border-[#FF5539]/40'
                          : activeCanvas.isDark
                            ? 'hover:bg-slate-800'
                            : 'hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-slate-400/50 flex-shrink-0"
                        style={{ backgroundColor: pal.swatch }}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{pal.label}</div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {pal.description}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* AI Models */}
            <button
              type="button"
              onClick={onOpenYantraKosh}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition ${
                activeCanvas.isDark
                  ? 'bg-slate-800 border-slate-700 text-slate-100 hover:bg-slate-700'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
              title="AI Models & Economy / Fast / Studio Routing"
            >
              <Cpu className="w-3.5 h-3.5 text-[#1C38F5]" />
              <span className="hidden md:inline">AI Models</span>
            </button>

            {/* Wallet Passbook */}
            <WalletPopover
              isDark={activeCanvas.isDark}
              onOpenVault={onOpenYantraVault}
              onOpenKosh={onOpenYantraKosh}
            />

            {/* DP + Account Menu (Sign In / Sign Out) */}
            <AccountMenu
              signedIn={yantraSignedIn}
              vaultUnlocked={yantraVaultUnlocked}
              profile={accountProfile}
              isDark={activeCanvas.isDark}
              onSignIn={onOpenYantraAuth}
              onSignOut={onYantraSignOut}
              onOpenKosh={onOpenYantraKosh}
              onOpenVault={onOpenYantraVault}
            />
          </div>
        </div>

        {/* Compact Mobile/Tablet Deal Action Strip (only on <lg screens inside Deal Studio) */}
        {pillar === 'deal_studio' && (
          <div className="lg:hidden mt-2 pt-2 border-t border-slate-200/60 flex items-center justify-between gap-1.5 text-[11px]">
            <div className="flex items-center gap-1.5">
              <button
                onClick={onToggleWhatIf}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold border ${
                  whatIfOpen
                    ? 'coral-bg text-white border-transparent'
                    : 'bg-amber-50 text-amber-950 border-amber-300'
                }`}
              >
                <Zap className="w-3 h-3" />
                <span>What-If</span>
              </button>
              <button
                onClick={onOpenReviewNotes}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-800 font-bold"
              >
                <PenTool className="w-3 h-3 coral-text" />
                <span>Notes{noteCount > 0 ? ` (${noteCount})` : ''}</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={onOpenEmailModal}
                className="px-2.5 py-1 rounded-lg border border-orange-300 bg-orange-50 text-orange-950 font-bold"
              >
                Email
              </button>
              <button
                onClick={() => onOpenSaveModal('open')}
                className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-800 font-bold"
              >
                Open
              </button>
              <button
                onClick={() => onOpenSaveModal('save')}
                className="px-2.5 py-1 rounded-lg navy-bg text-white font-bold"
              >
                Save
              </button>
            </div>
          </div>
        )}
      </header>

      {/* MAIN WORKSPACE */}
      <main className="flex-1 p-3 sm:p-5 pb-24 max-w-[1600px] w-full mx-auto">
        {children}
      </main>

      {/* UNIFIED LIGHTWEIGHT BOTTOM NAVIGATION BAR (Context-Aware: App Level vs. Individual Deal Level) */}
      <div
        ref={bottomPopRef}
        className="fixed bottom-0 inset-x-0 z-40 pointer-events-none flex flex-col items-center pb-2 px-2"
      >
        {/* Long-Press / Chevron Sub-Menu Popover for Deal Stages */}
        {pillar === 'deal_studio' && popMenuStage !== null && (
          <div className="pointer-events-auto mb-2 w-72 max-w-[calc(100vw-1.5rem)] rounded-2xl shadow-2xl border border-slate-200 bg-white text-slate-900 p-2 space-y-1">
            <div className="px-2.5 py-1 flex items-center justify-between border-b border-slate-100">
              <span className="text-[10px] font-black uppercase tracking-wider coral-text">
                {popMenuStage === 1 && '1. Input Wizard Sections'}
                {popMenuStage === 2 && '2. Design Engineering Modules'}
                {popMenuStage === 3 && '3. Output Views & Deliverables'}
              </span>
              <button
                type="button"
                onClick={() => setPopMenuStage(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {popMenuStage === 1 && (
              <div className="space-y-0.5 text-xs">
                {[
                  '1. Mandate & Site Climate',
                  '2. Thermal & Rack Mix',
                  '3. Container / Hall Baseline',
                  '4. Plot, Tier & AMC'
                ].map(lbl => (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => {
                      onNavigateStudio(1);
                      setPopMenuStage(null);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl font-bold hover:bg-slate-100 text-slate-800"
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            )}

            {popMenuStage === 2 && (
              <div className="space-y-0.5 text-xs">
                {DESIGN_SUBMENU.map(item => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onNavigateStudio(2, item.id);
                      setPopMenuStage(null);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl font-bold flex items-center justify-between ${
                      studioStage === 2 && designSubTab === item.id
                        ? 'coral-bg text-white'
                        : 'hover:bg-slate-100 text-slate-800'
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.id === 'mep_bom' && eng.dealPlaceholders.length > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black">
                        {eng.dealPlaceholders.length} PH
                      </span>
                    )}
                    {item.id === 'validation' && eng.unwaivedFailCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-red-500 text-white text-[10px] font-black">
                        {eng.unwaivedFailCount}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}

            {popMenuStage === 3 && (
              <div className="space-y-0.5 text-xs">
                {OUTPUT_SUBMENU.map(item => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onNavigateStudio(3, undefined, item.id);
                      setPopMenuStage(null);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl font-bold ${
                      studioStage === 3 && outputSubView === item.id
                        ? 'coral-bg text-white'
                        : 'hover:bg-slate-100 text-slate-800'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Docked Pill Bar (Adopts Palette Rail Shading!) */}
        <nav className="pointer-events-auto mdc-rail-surface backdrop-blur-md shadow-2xl border rounded-2xl px-2 py-1.5 flex items-center gap-1 sm:gap-2 max-w-full">
          {pillar !== 'deal_studio' ? (
            /* APP-LEVEL MODE: 4 Clear Components (Home Deals · Portfolio · Supply Chain · Master Data) */
            <>
              {(
                [
                  ['deal_hub', 'Home', Home],
                  ['portfolio', 'Portfolio', BarChart3],
                  ['supply_chain', 'Supply Chain', Database],
                  ['master_crud', 'Master Data', Settings]
                ] as const
              ).map(([id, label, Icon]) => {
                const active = pillar === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onNavigatePillar(id)}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${
                      active
                        ? 'coral-bg text-white shadow-sm'
                        : 'opacity-80 hover:opacity-100 hover:bg-black/10'
                    }`}
                  >
                    <Icon className="w-4 h-4 flex-shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </>
          ) : (
            /* INDIVIDUAL DEAL MODE: [Home] | [1. Input ▴] · [2. Design ▴] · [3. Output ▴] */
            <>
              <button
                type="button"
                onClick={() => {
                  setPopMenuStage(null);
                  onNavigatePillar('deal_hub');
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold opacity-85 hover:opacity-100 hover:bg-black/10 transition"
                title="Back to Home (All Deals)"
              >
                <Home className="w-4 h-4 flex-shrink-0" />
                <span className="hidden sm:inline">Home</span>
              </button>

              <span className="h-5 w-px bg-current opacity-20 mx-0.5" />

              {(
                [
                  [1, '1. Input', SlidersHorizontal],
                  [2, '2. Design', Box],
                  [3, '3. Output', FileOutput]
                ] as const
              ).map(([stNum, label, Icon]) => {
                const active = studioStage === stNum;
                return (
                  <div key={stNum} className="flex items-center rounded-xl overflow-hidden">
                    <button
                      type="button"
                      onPointerDown={() => startLongPress(stNum)}
                      onPointerUp={cancelLongPress}
                      onPointerLeave={cancelLongPress}
                      onClick={() => handleDealStepTap(stNum)}
                      className={`flex items-center gap-1.5 pl-3 pr-2 py-2 text-xs font-extrabold transition select-none ${
                        active
                          ? 'coral-bg text-white'
                          : 'opacity-85 hover:opacity-100 hover:bg-black/10'
                      }`}
                      title={`${label} (Long-press or click ▴ for sub-menu)`}
                    >
                      <Icon className="w-4 h-4 flex-shrink-0" />
                      <span>{label}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPopMenuStage(prev => (prev === stNum ? null : stNum))
                      }
                      className={`pr-2 pl-1 py-2 text-xs transition ${
                        active
                          ? 'coral-bg text-white border-l border-white/20'
                          : 'opacity-70 hover:opacity-100 hover:bg-black/10'
                      }`}
                      title={`Open ${label} menu`}
                    >
                      <ChevronUp
                        className={`w-3.5 h-3.5 transition-transform ${
                          popMenuStage === stNum ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </>
          )}
        </nav>
      </div>

      {/* TOAST NOTIFICATIONS */}
      {toasts.length > 0 && (
        <div className="fixed bottom-20 right-4 z-50 space-y-2 max-w-sm w-[calc(100vw-2rem)]">
          {toasts.map(t => (
            <div
              key={t.id}
              className={`px-3.5 py-2.5 rounded-xl shadow-lg border text-xs font-semibold flex items-center justify-between gap-2 ${
                t.tone === 'warning'
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : t.tone === 'info'
                    ? 'bg-slate-900 border-slate-700 text-white'
                    : 'bg-emerald-900 border-emerald-700 text-white'
              }`}
            >
              <span>{t.message}</span>
              <button
                onClick={() => onDismissToast(t.id)}
                className="opacity-70 hover:opacity-100 p-0.5"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
