import React, { useState } from 'react';
import { LayoutGrid, Sparkles } from 'lucide-react';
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
import { LiveDealScorecard } from './LiveDealScorecard';
import { QuickWhatIfDrawer } from './QuickWhatIfDrawer';
import { Stage1Inputs } from './Stage1Inputs';
import { Stage1Storyboard, type StoryboardTileId } from './Stage1Storyboard';
import { Stage2Design } from './Stage2Design';
import { Stage2DesignEngine } from './Stage2DesignEngine';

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
  onOpenVault?: () => void;
  onOpenKosh?: () => void;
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

const MODE_STORAGE_KEY = 'mdc_studio_ux_mode_v1';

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
  onOpenVault,
  onOpenKosh,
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
  const [uxMode, setUxMode] = useState<'storyboard' | 'classic'>(() => {
    try {
      return window.localStorage.getItem(MODE_STORAGE_KEY) === 'classic'
        ? 'classic'
        : 'storyboard';
    } catch {
      return 'storyboard';
    }
  });
  const [focusedTile, setFocusedTile] = useState<StoryboardTileId | null>(null);

  const toggleUxMode = (next: 'storyboard' | 'classic') => {
    setUxMode(next);
    try {
      window.localStorage.setItem(MODE_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  };

  // Stage 3: Full-Canvas Visual Deliverables Workspace
  if (stage === 3) {
    return <div className="w-full">{stage3Renderer}</div>;
  }

  return (
    <div className="space-y-3">
      {/* Slim Non-Intrusive Context Bar with 1-Click Classic Form Fallback Switch */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <div className="text-xs font-bold text-slate-500">
          {stage === 1
            ? 'Stage 1 • Visual Storyboard & Site-to-Block Synthesis'
            : 'Stage 2 • Verified Subsystem Engineering & AI Fine-Tuning'}
        </div>

        <div
          className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-0.5 text-[11px] shadow-2xs"
          title="Non-destructive view toggle: switch between AI Graphical Storyboard and Classic Engineering Forms anytime"
        >
          <button
            type="button"
            onClick={() => toggleUxMode('storyboard')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition ${
              uxMode === 'storyboard'
                ? 'coral-bg text-white'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            <span>AI Storyboard</span>
          </button>
          <button
            type="button"
            onClick={() => toggleUxMode('classic')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition ${
              uxMode === 'classic'
                ? 'navy-bg text-white'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <LayoutGrid className="w-3 h-3" />
            <span>Classic Form</span>
          </button>
        </div>
      </div>

      {uxMode === 'storyboard' ? (
        /* NEW 70% GRAPHICAL CANVAS + 30% STICKY LIVE DEAL SCORECARD */
        <div className="flex flex-col lg:flex-row gap-4 items-start">
          <div className="flex-1 min-w-0 w-full">
            {stage === 1 ? (
              <Stage1Storyboard
                project={project}
                eng={eng}
                skus={skus}
                containerCatalog={containerCatalog}
                standards={standards}
                focusedTile={focusedTile}
                onClearFocusedTile={() => setFocusedTile(null)}
                onOpenVault={onOpenVault}
                onOpenKosh={onOpenKosh}
                onUpdateProject={onUpdateProject}
                onGenerateFirstDraft={onGenerateFirstDraft}
              />
            ) : (
              <Stage2DesignEngine
                project={project}
                eng={eng}
                standards={standards}
                containerCatalog={containerCatalog}
                supplyItems={supplyItems}
                nonItCatalog={nonItCatalog}
                palette={palette}
                activeSubTab={designSubTab}
                onChangeSubTab={onChangeDesignSubTab}
                onOpenVault={onOpenVault}
                onOpenKosh={onOpenKosh}
                onUpdateProject={onUpdateProject}
                onSaveContainerToCatalog={onSaveContainerToCatalog}
                onPromoteSkuToMaster={onPromoteSkuToMaster}
                onUpdatePalette={onUpdatePalette}
                onApplyTheme={onApplyTheme}
                onProceedToOutputs={() => onChangeStage(3)}
              />
            )}
          </div>

          <LiveDealScorecard
            project={project}
            eng={eng}
            standards={standards}
            stage={stage}
            onUpdateProject={onUpdateProject}
            onJumpToTile={tile => {
              if (stage !== 1) onChangeStage(1);
              setFocusedTile(tile);
            }}
            onPrimaryAction={() => {
              if (stage === 1) {
                onGenerateFirstDraft();
              } else {
                onChangeStage(3);
              }
            }}
            primaryActionLabel={
              stage === 1
                ? 'Generate Engineering Design'
                : 'Synthesize & View Deliverables'
            }
          />
        </div>
      ) : (
        /* 100% PRESERVED CLASSIC FALLBACK VIEW */
        <div className="flex flex-col lg:flex-row gap-4 items-start">
          <div className="flex-1 min-w-0 w-full space-y-4">
            {stage === 1 ? (
              <Stage1Inputs
                project={project}
                eng={eng}
                skus={skus}
                containerCatalog={containerCatalog}
                onUpdateProject={onUpdateProject}
                onAddRackSku={onAddRackSku}
                onGenerateFirstDraft={onGenerateFirstDraft}
              />
            ) : (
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
      )}
    </div>
  );
};
