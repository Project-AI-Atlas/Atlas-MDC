import React, { useState } from 'react';
import {
  AlertTriangle,
  Box,
  Building2,
  CheckCircle2,
  Cpu,
  HardHat,
  KeyRound,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X
} from 'lucide-react';
import { formatMoney } from '../engine/engineeringEngine';
import {
  loadAtlasRoutingGoal,
  runAtlasCaaSCompletion,
  saveAtlasRoutingGoal,
  yantraVault,
  type RoutingGoal
} from '../yantra/yantraClient';
import type {
  ColorPalette,
  ContainerSpec,
  EngineeringResult,
  MasterStandards,
  NonItCatalogItem,
  ProjectDeal,
  SupplyChainSku,
  UptimeTier
} from '../types/mdc';
import type { DesignSubTab } from './AppShell';
import { Stage2Design } from './Stage2Design';

interface Stage2DesignEngineProps {
  project: ProjectDeal;
  eng: EngineeringResult;
  standards: MasterStandards;
  containerCatalog: ContainerSpec[];
  supplyItems: SupplyChainSku[];
  nonItCatalog: NonItCatalogItem[];
  palette: ColorPalette;
  activeSubTab: DesignSubTab;
  onChangeSubTab: (tab: DesignSubTab) => void;
  onOpenVault?: () => void;
  onOpenKosh?: () => void;
  onUpdateProject: (patch: Partial<ProjectDeal>) => void;
  onSaveContainerToCatalog: (spec: ContainerSpec) => void;
  onPromoteSkuToMaster: (newItem: NonItCatalogItem, newSupplySku: SupplyChainSku) => void;
  onUpdatePalette: (key: keyof Omit<ColorPalette, 'label'>, hex: string) => void;
  onApplyTheme: (themeKey: string) => void;
  onProceedToOutputs: () => void;
}

export const Stage2DesignEngine: React.FC<Stage2DesignEngineProps> = ({
  project,
  eng,
  standards,
  containerCatalog,
  supplyItems,
  nonItCatalog,
  palette,
  onChangeSubTab,
  onOpenVault,
  onOpenKosh,
  onUpdateProject,
  onSaveContainerToCatalog,
  onPromoteSkuToMaster,
  onUpdatePalette,
  onApplyTheme,
  onProceedToOutputs
}) => {
  const [drawerSubTab, setDrawerSubTab] = useState<DesignSubTab | null>(null);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiDeltaNote, setAiDeltaNote] = useState('');
  const [routingGoal, setRoutingGoal] = useState<RoutingGoal>(() => loadAtlasRoutingGoal());

  const totalPreTax = Math.max(1, eng.totals.sellingPreTax);
  const sumCategoryCapex = (keywords: string[]) =>
    eng.bomItems
      .filter(it =>
        keywords.some(
          kw =>
            it.category.toLowerCase().includes(kw) ||
            it.label.toLowerCase().includes(kw)
        )
      )
      .reduce((acc, it) => acc + it.sellingPreTax, 0);

  const enclosureCapex = sumCategoryCapex(['container', 'shell', 'floor', 'hall', 'containment']);
  const civilCapex = sumCategoryCapex(['civil', 'plinth', 'foundation', 'pile', 'canopy']);
  const mepCapex = Math.max(0, totalPreTax - enclosureCapex - civilCapex);

  const openInspector = (tab: DesignSubTab) => {
    onChangeSubTab(tab);
    setDrawerSubTab(tab);
  };

  const handleFineTunePrompt = async (presetText?: string) => {
    const prompt = (presetText ?? aiPrompt).trim();
    if (!prompt) return;
    setAiBusy(true);
    setAiDeltaNote('');

    const beforeCapex = eng.totals.sellingPreTax;
    const beforePue = eng.pueAnnualized;
    const low = prompt.toLowerCase();
    const patch: Partial<ProjectDeal> = {};
    const applied: string[] = [];

    // Instant deterministic engineering levers
    if (low.includes('cost/mw') || low.includes('optimize cost') || low.includes('lean')) {
      patch.includeLogisticsRigging = false;
      patch.includeTelecomMmr = false;
      patch.raisedFloorEnabled = false;
      patch.futureGrowthReservePct = 10;
      applied.push('Slab-on-grade, 10% growth reserve & trimmed optional rental scope');
    }
    if (low.includes('tier iv') || low.includes('2n')) {
      patch.uptimeTier = 'Tier IV';
      applied.push('Upgraded redundancy to Tier IV (2N)');
    } else if (low.includes('tier iii') || low.includes('n+1')) {
      patch.uptimeTier = 'Tier III';
      applied.push('Set redundancy to Tier III (N+1)');
    }
    if (low.includes('lfp')) {
      patch.batteryChemistry = 'LFP';
      applied.push('Switched battery chemistry to Lithium-Iron-Phosphate (LFP)');
    } else if (low.includes('vrla')) {
      patch.batteryChemistry = 'VRLA';
      applied.push('Switched battery chemistry to VRLA');
    }
    if (low.includes('zero water') || low.includes('dry')) {
      patch.waterAvailability = 'Zero';
      applied.push('Switched heat rejection to Zero-Water Dry Chiller posture');
    } else if (low.includes('adiabatic')) {
      patch.waterAvailability = 'Abundant';
      applied.push('Enabled Adiabatic Free-Cooling Hybrid loop');
    }
    if (low.includes('raised floor') || low.includes('false floor')) {
      patch.raisedFloorEnabled = !low.includes('no raised') && !low.includes('remove');
      applied.push(patch.raisedFloorEnabled ? 'Enabled 700mm Heavy Raised Floor' : 'Switched to Direct Slab');
    }
    const marginMatch = low.match(/margin\s*(?:to|at)?\s*(\d+(?:\.\d+)?)\s*%/);
    if (marginMatch) {
      patch.marginPct = Number(marginMatch[1]);
      applied.push(`Margin set to ${patch.marginPct}%`);
    }
    const runtimeMatch = low.match(/(\d+)\s*min(?:ute)?s?\s*(?:battery|ups)/);
    if (runtimeMatch) {
      patch.batteryRuntimeMin = Number(runtimeMatch[1]);
      applied.push(`UPS battery runtime set to ${patch.batteryRuntimeMin} min`);
    }

    // Routed AI model refinement when Vault is unlocked
    try {
      if (yantraVault.isVaultUnlocked()) {
        const res = await runAtlasCaaSCompletion({
          capability: 'stage2_finetune',
          goal: routingGoal,
          systemPrompt:
            'You are a Principal MEP & Civil Data Center Engineer. Translate the fine-tuning request into STRICT JSON ONLY: {"uptimeTier"?:"Tier II"|"Tier III"|"Tier IV","batteryChemistry"?:"LFP"|"VRLA","batteryRuntimeMin"?:number,"dgAutonomyHours"?:number,"waterAvailability"?:"Abundant"|"Constrained"|"Zero","raisedFloorEnabled"?:boolean,"marginPct"?:number,"contingencyPct"?:number,"futureGrowthReservePct"?:number,"includeZldRecovery"?:boolean,"includeMonsoonCanopy"?:boolean,"explanation":string}',
          userPrompt: `Current Project: ${(eng.totalDesignContKw / 1000).toFixed(2)} MW in ${project.cityQuery}, Tier=${project.uptimeTier}, Battery=${project.batteryChemistry} (${project.batteryRuntimeMin}m), Water=${project.waterAvailability}, PUE=${beforePue}, PreTax=${formatMoney(beforeCapex, project.currency, standards)}. Engineer instruction: "${prompt}"`
        });
        const m = res.text.match(/\{[\s\S]*\}/);
        if (m) {
          const parsed = JSON.parse(m[0]) as Record<string, unknown>;
          if (
            parsed.uptimeTier === 'Tier II' ||
            parsed.uptimeTier === 'Tier III' ||
            parsed.uptimeTier === 'Tier IV'
          ) {
            patch.uptimeTier = parsed.uptimeTier as UptimeTier;
          }
          if (parsed.batteryChemistry === 'LFP' || parsed.batteryChemistry === 'VRLA') {
            patch.batteryChemistry = parsed.batteryChemistry;
          }
          if (typeof parsed.batteryRuntimeMin === 'number') {
            patch.batteryRuntimeMin = parsed.batteryRuntimeMin;
          }
          if (typeof parsed.dgAutonomyHours === 'number') {
            patch.dgAutonomyHours = parsed.dgAutonomyHours;
          }
          if (
            parsed.waterAvailability === 'Abundant' ||
            parsed.waterAvailability === 'Constrained' ||
            parsed.waterAvailability === 'Zero'
          ) {
            patch.waterAvailability = parsed.waterAvailability;
          }
          if (typeof parsed.raisedFloorEnabled === 'boolean') {
            patch.raisedFloorEnabled = parsed.raisedFloorEnabled;
          }
          if (typeof parsed.marginPct === 'number') {
            patch.marginPct = parsed.marginPct;
          }
          if (typeof parsed.contingencyPct === 'number') {
            patch.contingencyPct = parsed.contingencyPct;
          }
          if (typeof parsed.futureGrowthReservePct === 'number') {
            patch.futureGrowthReservePct = parsed.futureGrowthReservePct;
          }
          if (typeof parsed.includeZldRecovery === 'boolean') {
            patch.includeZldRecovery = parsed.includeZldRecovery;
          }
          if (typeof parsed.includeMonsoonCanopy === 'boolean') {
            patch.includeMonsoonCanopy = parsed.includeMonsoonCanopy;
          }
          if (typeof parsed.explanation === 'string' && parsed.explanation.trim()) {
            setAiDeltaNote(`✓ ${parsed.explanation.trim()}`);
          }
        }
      }
    } catch {
      // Deterministic adjustments still apply
    }

    onUpdateProject(patch);
    if (!aiDeltaNote) {
      setAiDeltaNote(
        applied.length > 0
          ? `✓ Applied: ${applied.join(' • ')}`
          : '✓ Updated engineering parameters. Click any card below to inspect granular SKUs.'
      );
    }
    setAiPrompt('');
    setAiBusy(false);
  };

  const vaultOpen = yantraVault.isVaultUnlocked();

  return (
    <div className="space-y-3.5 text-xs">
      {/* Header Title (Clean & Airy, Zero Duplicate Buttons) */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div>
          <h2 className="text-base sm:text-lg font-black navy-text">
            System Engineering & Specifications — Inspect Engine
          </h2>
          <p className="text-slate-500">
            Verified deterministic synthesis for {(eng.totalDesignContKw / 1000).toFixed(2)} MW continuous IT load • Click any block to inspect or override OEM SKUs.
          </p>
        </div>
      </div>

      {/* 4 CLEAN ARCHITECTURAL SYSTEM CARDS (TELECOM REMOVED) */}
      <div className="space-y-3">
        {/* CARD 1: ENCLOSURE & WHITE-SPACE */}
        <div className="bg-white rounded-2xl card-shadow border border-slate-200 p-4 hover:border-[#002870] transition">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Box className="w-4 h-4 coral-text" />
                <h3 className="text-sm font-black navy-text">Enclosure & White-Space</h3>
              </div>
              <p className="text-slate-600">
                {project.shellArchitecture === 'BnM_Hall'
                  ? `Brick-and-Mortar Fire-Rated Hall (${project.bnmHallLengthM}m × ${project.bnmHallWidthM}m, Floor #${project.bnmFloorLevel}) • Fit: ${eng.bnmAux.hallFitStatus}`
                  : `${eng.pods.length}× ISO Corten-A Modular Container Pods (${eng.containerTotalVolumeCum} m³) • ${project.hallTopology}`}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-900 border border-blue-200 text-[10px] font-black uppercase">
                ✓ {eng.pods.length} {project.shellArchitecture === 'BnM_Hall' ? 'Bays' : 'Pods'} • {eng.totalItWhiteSpaceSqm} m²
              </span>
              <button
                type="button"
                onClick={() => openInspector('container_ws')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 font-bold text-slate-800"
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>Inspect</span>
              </button>
            </div>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-3 font-bold text-slate-800">
              <span>{eng.dlcRacks.length} DLC + {eng.acRacks.length} AC Racks</span>
              <span className="text-slate-300">|</span>
              <span>DLC ≤ {eng.governingMaxInletTempC}°C Inlet</span>
              <span className="text-slate-300">|</span>
              <span>{eng.whiteSpace.internalCduCount} Internal CDUs & {eng.whiteSpace.mandatoryPacCount} PACs</span>
              <span className="text-slate-300">|</span>
              <span>{eng.raisedFloor.enabled ? `${eng.raisedFloor.heightMm}mm False Floor` : 'Direct Slab'}</span>
            </div>
            <span className="text-slate-500 font-bold">
              Scope: {formatMoney(enclosureCapex, project.currency, standards)} ({Math.round((enclosureCapex / totalPreTax) * 100)}%)
            </span>
          </div>
        </div>

        {/* CARD 2: CIVIL & PLINTH */}
        <div className="bg-white rounded-2xl card-shadow border border-slate-200 p-4 hover:border-[#002870] transition">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <HardHat className="w-4 h-4 coral-text" />
                <h3 className="text-sm font-black navy-text">Civil, Seismic & Plinth</h3>
              </div>
              <p className="text-slate-600">
                {eng.civil.foundationType} • +{eng.civil.floodPlinthMm}mm RCC flood plinth • IS 1893 {project.seismicZone} anchorage
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-900 border border-emerald-200 text-[10px] font-black uppercase">
                ✓ Bearing FoS {eng.civil.bearingSafetyFactor}×
              </span>
              <button
                type="button"
                onClick={() => openInspector('civil_plinth')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 font-bold text-slate-800"
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>Inspect</span>
              </button>
            </div>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-3 font-bold text-slate-800">
              <span>Campus Footprint: {eng.totalCampusOccupiedSqm.toLocaleString()} m² ({eng.plotUtilizationPct}% Plot)</span>
              <span className="text-slate-300">|</span>
              <span>SBC {eng.civil.sbc} kN/m² (Imposed {eng.civil.imposedBearingKpa} kN/m²)</span>
              <span className="text-slate-300">|</span>
              <span>{eng.civil.unitGrossTonnes}T Unit Rigging Load</span>
            </div>
            <span className="text-slate-500 font-bold">
              Scope: {formatMoney(civilCapex, project.currency, standards)} ({Math.round((civilCapex / totalPreTax) * 100)}%)
            </span>
          </div>
        </div>

        {/* CARD 3: POWER & COOLING MEP BOQ */}
        <div className="bg-white rounded-2xl card-shadow border border-slate-200 p-4 hover:border-[#002870] transition">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 coral-text" />
                <h3 className="text-sm font-black navy-text">Power & Cooling MEP BOQ</h3>
              </div>
              <p className="text-slate-600">
                {eng.transformerUnits}× {eng.selTrafo.ratedCapacity}kVA K-13 Trafos • {eng.upsContainersCount}× {eng.selUps.ratedCapacity}kVA UPS ({project.batteryChemistry}) • {eng.dgUnitsCount}× {eng.selDg.ratedCapacity}kVA CPCB IV+ DGs • {eng.adiabaticUnits}× {eng.selCooler.ratedCapacity}kW Coolers
              </p>
            </div>

            <div className="flex items-center gap-2">
              {eng.dealPlaceholders.length === 0 ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-900 border border-emerald-200 text-[10px] font-black uppercase">
                  ✓ 100% Verified OEMs
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300 text-[10px] font-black uppercase">
                  {eng.dealPlaceholders.length} Placeholder RFQ
                </span>
              )}
              <button
                type="button"
                onClick={() => openInspector('mep_bom')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg navy-bg text-white font-bold"
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>BOQ & SKUs ({eng.bomItems.length})</span>
              </button>
            </div>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-3 font-bold text-slate-800">
              <span>PUE {eng.pueAnnualized} Target</span>
              <span className="text-slate-300">|</span>
              <span>{project.uptimeTier} ({eng.upsCalc.activeN}+{eng.upsCalc.redundantR} Power)</span>
              <span className="text-slate-300">|</span>
              <span>{eng.coolingMode.split('(')[0].trim()}</span>
              <span className="text-slate-300">|</span>
              <span>OEMs: {eng.selTrafo.make}, {eng.selUps.make}, {eng.selCooler.make}</span>
            </div>
            <span className="coral-text font-black">
              MEP & Services: {formatMoney(mepCapex, project.currency, standards)} ({Math.round((mepCapex / totalPreTax) * 100)}%)
            </span>
          </div>
        </div>

        {/* CARD 4: VALIDATION GATE */}
        <div className="bg-white rounded-2xl card-shadow border border-slate-200 p-4 hover:border-[#002870] transition">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 coral-text" />
                <h3 className="text-sm font-black navy-text">Validation & Statutory Gate</h3>
              </div>
              <p className="text-slate-600">
                ASHRAE TC 9.9 thermal loop check, Uptime {project.uptimeTier} topology verification, BIS / NBC fire-lane & PESO HSD storage compliance
              </p>
            </div>

            <div className="flex items-center gap-2">
              {eng.unwaivedFailCount === 0 ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-900 border border-emerald-200 text-[10px] font-black uppercase">
                  <CheckCircle2 className="w-3 h-3" />
                  Compliant • {project.uptimeTier} Ready
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-50 text-red-800 border border-red-200 text-[10px] font-black uppercase">
                  <AlertTriangle className="w-3 h-3" />
                  {eng.unwaivedFailCount} Unwaived Alert(s)
                </span>
              )}
              <button
                type="button"
                onClick={() => openInspector('validation')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 font-bold text-slate-800"
              >
                <span>Audit ({eng.validations.length})</span>
              </button>
            </div>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-3 font-bold text-slate-800">
              <span>{eng.mii.miiClassLabel}</span>
              <span className="text-slate-300">|</span>
              <span>Boundary Noise: {eng.boundaryNoiseDba} dBA</span>
              <span className="text-slate-300">|</span>
              <span>Waivers: {eng.waivedCount} Accepted</span>
            </div>
            <span className="text-emerald-700 font-bold">Soft Gate Open for Export ✓</span>
          </div>
        </div>
      </div>

      {/* BOTTOM AI FINE-TUNE PROMPT BAR */}
      <div className="bg-white rounded-2xl card-shadow border border-slate-200 p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 coral-text" />
            AI Engineering Fine-Tune Prompt
          </span>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              {(
                [
                  ['cheapest', 'Economy'],
                  ['fastest', 'Fast'],
                  ['best_quality', 'Studio']
                ] as const
              ).map(([gId, gLabel]) => (
                <button
                  key={gId}
                  type="button"
                  onClick={() => {
                    setRoutingGoal(gId);
                    saveAtlasRoutingGoal(gId);
                  }}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold transition ${
                    routingGoal === gId ? 'coral-bg text-white' : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  {gLabel}
                </button>
              ))}
            </div>

            {onOpenKosh && (
              <button
                type="button"
                onClick={onOpenKosh}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-white text-[10px] font-bold text-slate-700"
              >
                <Cpu className="w-3 h-3" />
                <span>Models</span>
              </button>
            )}
            {!vaultOpen && onOpenVault && (
              <button
                type="button"
                onClick={onOpenVault}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-100 border border-amber-300 text-amber-950 text-[10px] font-bold"
              >
                <KeyRound className="w-3 h-3" />
                <span>Unlock Vault</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={aiPrompt}
            onChange={e => setAiPrompt(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleFineTunePrompt()}
            placeholder="Ask AI to optimize Cost/MW, switch to LFP 15-min batteries, upgrade to Tier IV 2N, or enable Zero-Water dry cooling..."
            className="flex-1 border border-slate-300 rounded-xl px-3.5 py-2 bg-slate-50 focus:bg-white font-medium"
          />
          <button
            type="button"
            disabled={aiBusy}
            onClick={() => handleFineTunePrompt()}
            className="px-4 py-2 rounded-xl navy-bg text-white font-black whitespace-nowrap disabled:opacity-50"
          >
            {aiBusy ? 'Tuning...' : 'Fine-Tune'}
          </button>
        </div>

        {/* 1-Tap Value-Engineering Chips */}
        <div className="flex flex-wrap gap-1.5">
          {[
            'Optimize for lowest Cost/MW',
            'Switch to LFP + 15 min UPS runtime',
            'Enable Zero-Water Dry Cooling',
            'Upgrade to Tier IV 2N'
          ].map(chip => (
            <button
              key={chip}
              type="button"
              onClick={() => handleFineTunePrompt(chip)}
              className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[10px] transition"
            >
              ✦ {chip}
            </button>
          ))}
        </div>

        {aiDeltaNote && (
          <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold">
            {aiDeltaNote}
          </div>
        )}
      </div>

      {/* NON-DESTRUCTIVE SLIDE-OVER INSPECTOR MOUNTING PRESERVED STAGE2DESIGN */}
      {drawerSubTab !== null && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[1px]">
          <div className="w-full max-w-5xl bg-[#F4F6FA] h-full shadow-2xl border-l border-slate-300 flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 bg-white border-b border-slate-200 flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-black uppercase tracking-wider coral-text">
                  Granular Engineering & OEM Override Inspector
                </div>
                <div className="text-sm font-black navy-text">
                  {drawerSubTab === 'container_ws' && 'Enclosure, White-Space & Branding Overrides'}
                  {drawerSubTab === 'civil_plinth' && 'Civil Foundation, Plinth & BnM Parameters'}
                  {drawerSubTab === 'mep_bom' && 'Yard MEP Synthesis, OEM SKUs & Line-Item BOQ'}
                  {drawerSubTab === 'logistics_rigging' && 'Heavy-Lift Logistics & Rigging'}
                  {drawerSubTab === 'validation' && 'Statutory & Uptime Validation Waivers'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerSubTab(null)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold"
              >
                <X className="w-4 h-4" />
                <span>Done</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5">
              <Stage2Design
                project={project}
                eng={eng}
                standards={standards}
                containerCatalog={containerCatalog}
                supplyItems={supplyItems}
                nonItCatalog={nonItCatalog}
                palette={palette}
                activeSubTab={drawerSubTab}
                onChangeSubTab={tab => {
                  onChangeSubTab(tab);
                  setDrawerSubTab(tab);
                }}
                onUpdateProject={onUpdateProject}
                onSaveContainerToCatalog={onSaveContainerToCatalog}
                onPromoteSkuToMaster={onPromoteSkuToMaster}
                onUpdatePalette={onUpdatePalette}
                onApplyTheme={onApplyTheme}
                onProceedToOutputs={() => {
                  setDrawerSubTab(null);
                  onProceedToOutputs();
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
