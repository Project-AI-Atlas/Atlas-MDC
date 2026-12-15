import React from 'react';
import { ArrowRight, CheckCircle2, PenTool } from 'lucide-react';
import { formatMoney } from '../engine/engineeringEngine';
import type {
  ColorPalette,
  ContainerSpec,
  EngineeringResult,
  MasterStandards,
  NonItCatalogItem,
  ProjectDeal,
  RackSku,
  SupplyChainSku
} from '../types/mdc';
import type { DesignSubTab } from './AppShell';
import { QuickWhatIfDrawer } from './QuickWhatIfDrawer';
import { Stage1Inputs } from './Stage1Inputs';
import { Stage2Design } from './Stage2Design';

interface DealStudioProps {
  project: ProjectDeal;
  eng: EngineeringResult;
  skus: RackSku[];
  containerCatalog: ContainerSpec[];
  nonItCatalog: NonItCatalogItem[];
  standards: MasterStandards;
  supplyItems: SupplyChainSku[];
  palette: ColorPalette;
  stage: 1 | 2 | 3;
  designSubTab: DesignSubTab;
  whatIfOpen: boolean;
  onOpenReviewNotes?: () => void;
  onChangeStage: (stage: 1 | 2 | 3) => void;
  onChangeDesignSubTab: (tab: DesignSubTab) => void;
  onCloseWhatIf: () => void;
  onUpdateProject: (patch: Partial<ProjectDeal>) => void;
  onAddRackSku: (newSku: RackSku, initialQty: number) => void;
  onSaveContainerToCatalog: (spec: ContainerSpec) => void;
  onGenerateFirstDraft: () => void;
  onPromoteSkuToMaster: (newItem: NonItCatalogItem, newSupplySku: SupplyChainSku) => void;
  onUpdatePalette: (key: keyof Omit<ColorPalette, 'label'>, hex: string) => void;
  onApplyTheme: (themeKey: string) => void;
  stage3Renderer: React.ReactNode;
}

const STAGE_STEPS: { id: 1 | 2 | 3; title: string; subtitle: string }[] = [
  { id: 1, title: '1. Input', subtitle: 'Site, Climate & Rack Mix' },
  { id: 2, title: '2. Design', subtitle: 'Container, Civil & MEP BOQ' },
  { id: 3, title: '3. Output', subtitle: '3D, 8 CAD, Deck & Workbook' }
];

export const DealStudio: React.FC<DealStudioProps> = ({
  project,
  eng,
  skus,
  containerCatalog,
  nonItCatalog,
  standards,
  supplyItems,
  palette,
  stage,
  designSubTab,
  whatIfOpen,
  onOpenReviewNotes,
  onChangeStage,
  onChangeDesignSubTab,
  onCloseWhatIf,
  onUpdateProject,
  onAddRackSku,
  onSaveContainerToCatalog,
  onGenerateFirstDraft,
  onPromoteSkuToMaster,
  onUpdatePalette,
  onApplyTheme,
  stage3Renderer
}) => {
  const noteCount = project.reviewNotes?.length || 0;

  return (
    <div className="space-y-4">
      {/* Unmistakable 3-Step Deal Journey Bar + Compact Deal Summary */}
      <div className="bg-white rounded-2xl card-shadow border border-slate-200 p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="grid grid-cols-3 gap-2 flex-1">
          {STAGE_STEPS.map((st, idx) => {
            const active = stage === st.id;
            const completed = stage > st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onChangeStage(st.id)}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left transition ${
                  active
                    ? 'coral-bg text-white border-transparent shadow-sm'
                    : completed
                      ? 'bg-emerald-50/70 border-emerald-200 text-slate-900 hover:bg-emerald-50'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-black flex items-center gap-1.5">
                    {completed && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />}
                    <span className="truncate">{st.title}</span>
                  </div>
                  <div
                    className={`text-[10px] truncate hidden sm:block ${
                      active ? 'text-white/85' : 'text-slate-500'
                    }`}
                  >
                    {st.subtitle}
                  </div>
                </div>
                {idx < 2 && !active && (
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 hidden md:block flex-shrink-0" />
                )}
              </button>
            );
          })}
        </div>

        {/* Calm Deal Vital Signs + Review Notes Pill */}
        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2.5 text-xs pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
          <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200">
            <div>
              <span className="text-[10px] text-slate-400 font-bold uppercase block">IT Load</span>
              <span className="font-black navy-text">{(eng.totalDesignContKw / 1000).toFixed(2)} MW</span>
            </div>
            <span className="h-6 w-px bg-slate-200" />
            <div>
              <span className="text-[10px] text-slate-400 font-bold uppercase block">PUE</span>
              <span className="font-black text-slate-800">{eng.pueAnnualized}</span>
            </div>
            <span className="h-6 w-px bg-slate-200" />
            <div>
              <span className="text-[10px] text-slate-400 font-bold uppercase block">Pre-Tax</span>
              <span className="font-black coral-text">
                {formatMoney(eng.totals.sellingPreTax, project.currency, standards)}
              </span>
            </div>
          </div>

          {onOpenReviewNotes && (
            <button
              type="button"
              onClick={onOpenReviewNotes}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-bold navy-text"
              title="Open Client Review Notes & Stylus Sketch Drawer"
            >
              <PenTool className="w-3.5 h-3.5 coral-text" />
              <span>Notes & Sketch</span>
              {noteCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full coral-bg text-white text-[10px] font-black">
                  {noteCount}
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Active Stage Workspace + Optional What-If Drawer */}
      <div className="flex flex-col lg:flex-row gap-4 items-start">
        <div className="flex-1 min-w-0 w-full space-y-4">
          {stage === 1 && (
            <Stage1Inputs
              project={project}
              eng={eng}
              skus={skus}
              containerCatalog={containerCatalog}
              onUpdateProject={onUpdateProject}
              onAddRackSku={onAddRackSku}
              onGenerateFirstDraft={onGenerateFirstDraft}
            />
          )}

          {stage === 2 && (
            <Stage2Design
              project={project}
              eng={eng}
              standards={standards}
              containerCatalog={containerCatalog}
              supplyItems={supplyItems}
              nonItCatalog={nonItCatalog}
              palette={palette}
              activeSubTab={designSubTab}
              onChangeSubTab={onChangeDesignSubTab}
              onUpdateProject={onUpdateProject}
              onSaveContainerToCatalog={onSaveContainerToCatalog}
              onPromoteSkuToMaster={onPromoteSkuToMaster}
              onUpdatePalette={onUpdatePalette}
              onApplyTheme={onApplyTheme}
              onProceedToOutputs={() => onChangeStage(3)}
            />
          )}

          {stage === 3 && stage3Renderer}
        </div>

        <QuickWhatIfDrawer
          isOpen={whatIfOpen}
          onClose={onCloseWhatIf}
          project={project}
          eng={eng}
          skus={skus}
          nonItCatalog={nonItCatalog}
          standards={standards}
          supplyItems={supplyItems}
          onUpdateProject={onUpdateProject}
        />
      </div>
    </div>
  );
};
