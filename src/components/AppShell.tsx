import React, { useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Box,
  Building2,
  ChevronLeft,
  ChevronRight,
  Database,
  FileOutput,
  FolderKanban,
  FolderOpen,
  HardHat,
  Mail,
  Menu,
  Network,
  Palette,
  Save,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Truck,
  X,
  Zap
} from 'lucide-react';
import { formatMoney } from '../engine/engineeringEngine';
import type { EngineeringResult, MasterStandards, ProjectDeal } from '../types/mdc';
import { AtlasMdcLogo } from './AtlasMdcLogo';
import { WalletPopover } from './WalletPopover';
import { AccountMenu, type AccountProfile } from './AccountMenu';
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
  onNavigateStudio: (stage: 1 | 2 | 3, subTab?: DesignSubTab) => void;
  onOpenSaveModal: (mode: 'save' | 'open') => void;
  onOpenEmailModal: () => void;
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
  deal_hub: 'Deal Hub',
  portfolio: 'Portfolio Cost/MW',
  deal_studio: 'Deal Studio',
  supply_chain: 'Supply Chain Intelligence',
  master_crud: 'Master Catalogs & Racks'
};

export const AppShell: React.FC<AppShellProps> = ({
  pillar,
  studioStage,
  designSubTab,
  projects,
  currentProject,
  eng,
  standards,
  logoDataUrl,
  canvasId,
  lastSavedAt,
  migratedFrom,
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
  onOpenYantraAuth,
  onOpenYantraVault,
  onOpenYantraKosh,
  onYantraSignOut,
  onToggleWhatIf,
  onDismissToast,
  children
}) => {
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [paletteMenuOpen, setPaletteMenuOpen] = useState(false);

  const activeCanvas = CORPORATE_CANVAS_PALETTES[canvasId] || CORPORATE_CANVAS_PALETTES.executive_white;

  const isStudioItemActive = (stage: 1 | 2 | 3, subTab?: DesignSubTab) => {
    if (pillar !== 'deal_studio') return false;
    if (studioStage !== stage) return false;
    if (stage === 2 && subTab) return designSubTab === subTab;
    return true;
  };

  const handleNavClick = (action: () => void) => {
    action();
    setMobileMenuOpen(false);
  };

  const navItemClass = (active: boolean) =>
    `w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
      active
        ? 'bg-[#FF5539] text-white shadow-sm'
        : 'text-slate-300 hover:bg-white/10 hover:text-white'
    }`;

  const renderRailContents = (compact: boolean) => (
    <div className="flex flex-col h-full">
      <div className="px-3.5 py-3.5 border-b border-white/10 flex items-center justify-between gap-2">
        <button
          onClick={() => handleNavClick(() => onNavigatePillar('deal_hub'))}
          className="flex items-center gap-2.5 min-w-0 text-left"
          title="ATLAS | MDC Configurator"
        >
          <AtlasMdcLogo
            compact={compact}
            theme="dark"
            subtitle={`V13.5 • Saved ${lastSavedAt}`}
          />
        </button>

        <button
          onClick={() => setRailCollapsed(prev => !prev)}
          className="hidden lg:flex items-center justify-center w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 flex-shrink-0"
          title={compact ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {compact ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        <div className="space-y-1">
          {!compact && (
            <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Workspace
            </div>
          )}
          <button
            onClick={() => handleNavClick(() => onNavigatePillar('deal_hub'))}
            className={navItemClass(pillar === 'deal_hub')}
            title="Deal Hub"
          >
            <FolderKanban className="w-4 h-4 flex-shrink-0" />
            {!compact && <span className="truncate">Deal Hub ({projects.length})</span>}
          </button>
          <button
            onClick={() => handleNavClick(() => onNavigatePillar('portfolio'))}
            className={navItemClass(pillar === 'portfolio')}
            title="Portfolio & Cost/MW Analyzer"
          >
            <BarChart3 className="w-4 h-4 flex-shrink-0" />
            {!compact && <span className="truncate">Portfolio Cost/MW</span>}
          </button>
        </div>

        <div className="space-y-1">
          {!compact && (
            <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Deal Engineering
            </div>
          )}
          <button
            onClick={() => handleNavClick(() => onNavigateStudio(1))}
            className={navItemClass(isStudioItemActive(1))}
            title="Requirements Wizard (Site, Thermal & Racks)"
          >
            <SlidersHorizontal className="w-4 h-4 flex-shrink-0" />
            {!compact && <span className="truncate">1. Requirements Wizard</span>}
          </button>

          <button
            onClick={() => handleNavClick(() => onNavigateStudio(2, 'container_ws'))}
            className={navItemClass(isStudioItemActive(2, 'container_ws'))}
            title="Container, White-Space & Branding"
          >
            <Box className="w-4 h-4 flex-shrink-0" />
            {!compact && <span className="truncate">2. Container & White-Space</span>}
          </button>

          <button
            onClick={() => handleNavClick(() => onNavigateStudio(2, 'civil_plinth'))}
            className={navItemClass(isStudioItemActive(2, 'civil_plinth'))}
            title="Civil, Plinth & BnM Engineering"
          >
            <HardHat className="w-4 h-4 flex-shrink-0" />
            {!compact && <span className="truncate">3. Civil, Plinth & BnM</span>}
          </button>

          <button
            onClick={() => handleNavClick(() => onNavigateStudio(2, 'mep_bom'))}
            className={navItemClass(isStudioItemActive(2, 'mep_bom'))}
            title="Yard MEP Synthesis & BOQ"
          >
            <Building2 className="w-4 h-4 flex-shrink-0" />
            {!compact && (
              <span className="truncate flex-1 text-left">4. MEP Synthesis & BOQ</span>
            )}
            {!compact && eng.dealPlaceholders.length > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9px] font-black">
                {eng.dealPlaceholders.length}
              </span>
            )}
          </button>

          <button
            onClick={() => handleNavClick(() => onNavigateStudio(2, 'telecom_mmr'))}
            className={navItemClass(isStudioItemActive(2, 'telecom_mmr'))}
            title="Telecom & Carrier MMR"
          >
            <Network className="w-4 h-4 flex-shrink-0" />
            {!compact && <span className="truncate">5. Telecom & MMR</span>}
          </button>

          <button
            onClick={() => handleNavClick(() => onNavigateStudio(2, 'logistics_rigging'))}
            className={navItemClass(isStudioItemActive(2, 'logistics_rigging'))}
            title="Logistics & Heavy-Lift Rigging"
          >
            <Truck className="w-4 h-4 flex-shrink-0" />
            {!compact && <span className="truncate">6. Logistics & Rigging</span>}
          </button>

          <button
            onClick={() => handleNavClick(() => onNavigateStudio(2, 'validation'))}
            className={navItemClass(isStudioItemActive(2, 'validation'))}
            title="Soft Validation Gate"
          >
            <ShieldCheck className="w-4 h-4 flex-shrink-0" />
            {!compact && <span className="truncate flex-1 text-left">7. Validation Gate</span>}
            {!compact && eng.unwaivedFailCount > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-red-500 text-white text-[9px] font-black">
                {eng.unwaivedFailCount}
              </span>
            )}
          </button>

          <button
            onClick={() => handleNavClick(() => onNavigateStudio(3))}
            className={navItemClass(isStudioItemActive(3))}
            title="Stage 3: Outputs, 360° 3D, 8 CAD & PPTX"
          >
            <FileOutput className="w-4 h-4 flex-shrink-0" />
            {!compact && <span className="truncate">8. Outputs, 3D & 8 CAD</span>}
          </button>
        </div>

        <div className="space-y-1">
          {!compact && (
            <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Catalogs & Intel
            </div>
          )}
          <button
            onClick={() => handleNavClick(() => onNavigatePillar('supply_chain'))}
            className={navItemClass(pillar === 'supply_chain')}
            title="India OEM Supply Chain Intelligence"
          >
            <Database className="w-4 h-4 flex-shrink-0" />
            {!compact && <span className="truncate">Supply Chain Intel</span>}
          </button>

          <button
            onClick={() => handleNavClick(() => onNavigatePillar('master_crud'))}
            className={navItemClass(pillar === 'master_crud')}
            title="Master Standards, Racks & Containers CRUD"
          >
            <Settings className="w-4 h-4 flex-shrink-0" />
            {!compact && <span className="truncate">Master Catalogs & Racks</span>}
          </button>
        </div>
      </div>

      {!compact && migratedFrom && (
        <div className="p-2.5 border-t border-white/10">
          <div className="text-[10px] text-center text-slate-400 truncate">
            Migrated from {migratedFrom}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div
      className={`min-h-[100dvh] flex transition-colors duration-200 ${activeCanvas.shellBg}`}
      style={{ fontFamily: ATLAS_TYPOGRAPHY.ui.bodyFont }}
    >
      <aside
        className={`hidden lg:flex flex-col flex-shrink-0 sticky top-0 h-[100dvh] transition-all duration-200 border-r ${activeCanvas.railBg} ${
          railCollapsed ? 'w-[68px]' : 'w-[244px]'
        }`}
      >
        {renderRailContents(railCollapsed)}
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className={`w-[270px] max-w-[82vw] h-full shadow-2xl flex flex-col ${activeCanvas.railBg}`}
          >
            <div className="flex justify-end p-2 border-b border-white/10">
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 text-white"
                aria-label="Close navigation menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{renderRailContents(false)}</div>
          </div>
          <div
            className="flex-1 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col min-h-[100dvh]">
        <header
          className={`sticky top-0 z-30 backdrop-blur border-b px-3 sm:px-5 py-2.5 ${activeCanvas.headerBg} ${activeCanvas.headerBorder}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* LEFT: Context-Aware Header (Section Title vs. Active Deal Context) */}
            <div className="flex items-center gap-2 min-w-0">
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-slate-300 bg-slate-50 text-slate-700"
                aria-label="Open navigation menu"
              >
                <Menu className="w-4 h-4" />
              </button>

              {pillar === 'deal_studio' ? (
                <>
                  <button
                    type="button"
                    onClick={() => onNavigatePillar('deal_hub')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition ${
                      activeCanvas.isDark
                        ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200'
                        : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
                    }`}
                    title="Back to Deal Hub"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Deals</span>
                  </button>

                  <div
                    className={`flex items-center gap-2 border rounded-xl px-2.5 py-1.5 min-w-0 ${
                      activeCanvas.isDark
                        ? 'bg-slate-800/80 border-slate-700'
                        : 'bg-slate-100 border-slate-200'
                    }`}
                  >
                    <select
                      value={currentProject.id}
                      onChange={e => onSelectProject(e.target.value)}
                      className={`bg-transparent text-xs font-bold focus:outline-none max-w-[150px] sm:max-w-[240px] truncate ${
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
                      title="You have unsaved changes in this deal"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                      Unsaved
                    </span>
                  )}

                  {logoDataUrl && (
                    <div
                      className="hidden xl:inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white border border-slate-200"
                      title="Client Logo"
                    >
                      <img
                        src={logoDataUrl}
                        alt="Client Logo"
                        className="h-5 max-w-[84px] w-auto object-contain"
                      />
                    </div>
                  )}
                </>
              ) : (
                <div className="flex items-center gap-2 min-w-0">
                  <h1
                    className={`text-sm sm:text-base font-black tracking-tight truncate ${
                      activeCanvas.isDark ? 'text-white' : 'text-[#002870]'
                    }`}
                    style={{ fontFamily: ATLAS_TYPOGRAPHY.ui.displayFont }}
                  >
                    {PILLAR_TITLES[pillar]}
                  </h1>
                </div>
              )}
            </div>

            {/* RIGHT: Deal Actions (Studio Only) + Always-Visible App Utility Bar */}
            <div className="flex items-center gap-1.5 text-xs">
              {pillar === 'deal_studio' && (
                <>
                  <button
                    onClick={onToggleWhatIf}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl font-bold border transition ${
                      whatIfOpen
                        ? 'coral-bg text-white border-[#FF5539]'
                        : 'bg-amber-50 hover:bg-amber-100 text-amber-950 border-amber-300'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{whatIfOpen ? 'Hide What-If' : 'What-If'}</span>
                  </button>

                  <button
                    onClick={onOpenEmailModal}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-orange-300 bg-orange-50 hover:bg-orange-100 font-bold text-orange-950"
                    title="Email Proposal Pack (Outlook / Gmail)"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span className="hidden md:inline">Email</span>
                  </button>

                  <button
                    onClick={() => onOpenSaveModal('open')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border font-bold ${
                      activeCanvas.isDark
                        ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-100'
                        : 'border-slate-300 bg-white hover:bg-slate-50 navy-text'
                    }`}
                    title="Open Deal (Local / Cloud)"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span className="hidden md:inline">Open</span>
                  </button>

                  <button
                    onClick={() => onOpenSaveModal('save')}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl navy-bg hover:opacity-95 text-white font-bold"
                    title="Save Deal (Local / Cloud)"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save</span>
                  </button>

                  <span className="hidden sm:inline-block h-5 w-px bg-slate-300/60 mx-0.5" />
                </>
              )}

              {/* Corporate Canvas Switcher */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setPaletteMenuOpen(prev => !prev)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition ${
                    activeCanvas.isDark
                      ? 'bg-slate-800 border-slate-700 text-slate-100 hover:bg-slate-700'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                  title={`Theme: ${activeCanvas.label}`}
                >
                  <Palette className="w-3.5 h-3.5 text-[#FF5539]" />
                  <span className="hidden xl:inline">{activeCanvas.label}</span>
                </button>

                {paletteMenuOpen && (
                  <div
                    className={`absolute right-0 mt-2 w-64 max-w-[calc(100vw-1.5rem)] rounded-2xl shadow-xl border p-2 z-50 space-y-1 ${
                      activeCanvas.isDark
                        ? 'bg-[#0F172A] border-slate-700 text-slate-100'
                        : 'bg-white border-slate-200 text-slate-900'
                    }`}
                  >
                    <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Corporate Canvas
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

              {/* Fixed-width WALLET ▾ Credit Passbook Popover */}
              <WalletPopover
                isDark={activeCanvas.isDark}
                onOpenVault={onOpenYantraVault}
                onOpenKosh={onOpenYantraKosh}
              />

              {/* Always-Visible Top-Right Account / DP Menu */}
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

          {pillar === 'deal_studio' && (
            <div
              className={`mt-2 pt-2 border-t flex items-center gap-2 sm:gap-4 overflow-x-auto whitespace-nowrap text-[11px] ${
                activeCanvas.isDark ? 'border-slate-800' : 'border-slate-100'
              } ${ATLAS_TYPOGRAPHY.ui.numericClass}`}
            >
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400 font-semibold">IT Load:</span>
                <span className={`font-black ${activeCanvas.isDark ? 'text-white' : 'navy-text'}`}>
                  {(eng.totalDesignContKw / 1000).toFixed(2)} MW
                </span>
                <span className="text-slate-400">({eng.activeRacks.length} Racks)</span>
              </div>
              <span className="text-slate-400/50">|</span>
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400 font-semibold">PUE:</span>
                <span className="font-black">{eng.pueAnnualized}</span>
              </div>
              <span className="text-slate-400/50">|</span>
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400 font-semibold">
                  {currentProject.shellArchitecture === 'BnM_Hall' ? 'BnM Bays:' : 'Pods:'}
                </span>
                <span className="font-black">
                  {eng.pods.length} ({eng.totalCampusOccupiedSqm} m²)
                </span>
              </div>
              <span className="text-slate-400/50">|</span>
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400 font-semibold">MII:</span>
                <span className="font-black text-emerald-500">{eng.mii.overallMiiPct}%</span>
              </div>
              <span className="text-slate-400/50">|</span>
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400 font-semibold">Pre-Tax CapEx:</span>
                <span className="font-black text-[#FF5539]">
                  {formatMoney(eng.totals.sellingPreTax, currentProject.currency, standards)}
                </span>
              </div>
              <span className="text-slate-400/50">|</span>
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400 font-semibold">Site:</span>
                <span className="font-bold">
                  {currentProject.cityQuery} ({currentProject.seismicZone})
                </span>
              </div>
            </div>
          )}
        </header>

        <main className="flex-1 p-3 sm:p-5 pb-20 lg:pb-6 max-w-[1600px] w-full mx-auto">
          {children}
        </main>

        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 px-2 py-1.5 grid grid-cols-5 gap-1 text-[10px] font-bold">
          <button
            onClick={() => onNavigatePillar('deal_hub')}
            className={`flex flex-col items-center py-1 rounded-lg ${
              pillar === 'deal_hub' ? 'text-[#FF5539] bg-orange-50' : 'text-slate-600'
            }`}
          >
            <FolderKanban className="w-4 h-4 mb-0.5" />
            Deals
          </button>
          <button
            onClick={() => onNavigateStudio(1)}
            className={`flex flex-col items-center py-1 rounded-lg ${
              isStudioItemActive(1) ? 'text-[#FF5539] bg-orange-50' : 'text-slate-600'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4 mb-0.5" />
            Wizard
          </button>
          <button
            onClick={() => onNavigateStudio(2, 'mep_bom')}
            className={`flex flex-col items-center py-1 rounded-lg ${
              pillar === 'deal_studio' && studioStage === 2 ? 'text-[#FF5539] bg-orange-50' : 'text-slate-600'
            }`}
          >
            <Box className="w-4 h-4 mb-0.5" />
            Design
          </button>
          <button
            onClick={() => onNavigateStudio(3)}
            className={`flex flex-col items-center py-1 rounded-lg ${
              isStudioItemActive(3) ? 'text-[#FF5539] bg-orange-50' : 'text-slate-600'
            }`}
          >
            <FileOutput className="w-4 h-4 mb-0.5" />
            3D/CAD
          </button>
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-col items-center py-1 rounded-lg text-slate-600"
          >
            <Menu className="w-4 h-4 mb-0.5" />
            Modules
          </button>
        </nav>
      </div>

      {toasts.length > 0 && (
        <div className="fixed bottom-16 lg:bottom-5 right-4 z-50 space-y-2 max-w-sm w-[calc(100vw-2rem)]">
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
