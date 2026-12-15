import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  Cpu,
  Flame,
  HardHat,
  KeyRound,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Thermometer,
  X,
  Zap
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

type SmeId =
  | 'thermal'
  | 'power'
  | 'container'
  | 'structural'
  | 'uptime'
  | 'safety'
  | 'oem';

interface SmeFinding {
  severity: 'red' | 'amber' | 'ok';
  title: string;
  rationale: string;
  fixLabel?: string;
  fixPatch?: Partial<ProjectDeal>;
}

interface SmeChair {
  id: SmeId;
  shortName: string;
  roleTitle: string;
  inspectorTab: DesignSubTab;
  headlineMetric: string;
  walkthrough: string;
  findings: SmeFinding[];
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
  const [activeSme, setActiveSme] = useState<SmeId>('thermal');
  const [signedOff, setSignedOff] = useState<Record<SmeId, boolean>>({
    thermal: false,
    power: false,
    container: false,
    structural: false,
    uptime: false,
    safety: false,
    oem: false
  });
  const [drawerSubTab, setDrawerSubTab] = useState<DesignSubTab | null>(null);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiResponse, setAiResponse] = useState('');
  const [routingGoal, setRoutingGoal] = useState<RoutingGoal>(() => loadAtlasRoutingGoal());

  const smeBoard: SmeChair[] = useMemo(() => {
    const mw = (eng.totalDesignContKw / 1000).toFixed(2);
    const maxPodTonnes = eng.pods.length
      ? Math.max(...eng.pods.map(p => p.grossRiggingKg / 1000))
      : 0;
    const isNarrowIso =
      project.shellArchitecture === 'Container' && project.containerWidthMm < 3000;
    const hasHighDensityDlc = eng.dlcRacks.some(r => r.peakKw >= 80);
    const isHighAltitude = project.elevationM >= 1000;

    // 1. THERMAL & HYDRAULICS PRINCIPAL
    const thermalFindings: SmeFinding[] = [];
    if (eng.hasDlcRacks && !project.upsBacksUpCooling) {
      thermalFindings.push({
        severity: 'red',
        title: 'Thermal Ride-Through Trap (6–9s GPU Boil-Out Risk)',
        rationale:
          'High-density DLC cold-plates will trip GPUs in under 10 seconds during a 25s DG start sequence if secondary coolant pumps & CDUs are not backed by UPS.',
        fixLabel: 'Back Cooling Pumps/CDUs on UPS',
        fixPatch: { upsBacksUpCooling: true }
      });
    }
    if (eng.inletTempViolation) {
      thermalFindings.push({
        severity: 'red',
        title: `Inlet Temp Violation (> ${eng.governingMaxInletTempC}°C Ceiling)`,
        rationale: `Target supply (${eng.effectiveSupplyTempC}°C) exceeds your governing DLC rack maximum inlet (${eng.governingMaxInletTempC}°C).`,
        fixLabel: `Clamp Supply to ${eng.governingMaxInletTempC}°C`,
        fixPatch: { targetSupplyTempC: eng.governingMaxInletTempC }
      });
    }
    if (thermalFindings.length === 0) {
      thermalFindings.push({
        severity: 'ok',
        title: `Hydraulics & Psychrometrics Verified (PUE ${eng.pueAnnualized})`,
        rationale: `${eng.freeCoolMonths}m Free-Cool + ${eng.adiabaticMonths}m Adiabatic + ${eng.trimChillerMonths}m Chiller Assist • Flow ${Math.round(eng.totalFlowLpm).toLocaleString()} LPM @ ${eng.pumpDesignHeadBar} bar TDH.`
      });
    }

    // 2. POWER SYSTEMS PRINCIPAL (HV / MV / LV, Switchgear, UPS & DG)
    const powerFindings: SmeFinding[] = [];
    if (isHighAltitude && eng.dgDerateFactor < 0.95) {
      powerFindings.push({
        severity: 'amber',
        title: `Altitude DG Derating Active (${project.elevationM}m → ${eng.dgDerateFactor}×)`,
        rationale: `At ${project.elevationM}m elevation, CPCB IV+ turbochargers derate to ${Math.round(eng.effectiveDgKva)} kVA effective per unit. Engine auto-scaled to ${eng.dgUnitsCount}× ${eng.selDg.ratedCapacity} kVA DGs.`
      });
    }
    if (eng.totalDesignContKw >= 8000) {
      powerFindings.push({
        severity: 'amber',
        title: 'LV Short-Circuit Fault Level Check (≥ 65 kA Form-4B)',
        rationale: `At ${mw} MW with ${eng.transformerUnits}× ${eng.selTrafo.ratedCapacity} kVA K-13 transformers, ensure Form-4B LV switchgear & Dual A/B busways are rated 65 kA (1s) with bus-coupler interlocking.`
      });
    }
    if (project.batteryChemistry === 'VRLA' && eng.totalDesignContKw >= 5000) {
      powerFindings.push({
        severity: 'amber',
        title: 'VRLA Footprint & Weight Penalty vs. LFP',
        rationale: `VRLA at ${project.batteryRuntimeMin}m requires heavier battery rooms and 3–4 yr replacement cycles. Switching to LFP cuts weight by ~60%.`,
        fixLabel: 'Switch to LFP Batteries',
        fixPatch: { batteryChemistry: 'LFP' }
      });
    }
    if (powerFindings.length === 0) {
      powerFindings.push({
        severity: 'ok',
        title: `HV/LV Power Train Balanced (${project.uptimeTier})`,
        rationale: `Trafo ${eng.trafoCalc.activeN}+${eng.trafoCalc.redundantR} • ${project.batteryChemistry} UPS ${eng.upsCalc.activeN}+${eng.upsCalc.redundantR} (${project.batteryRuntimeMin}m) • DG ${eng.dgCalc.activeN}+${eng.dgCalc.redundantR} (${project.dgAutonomyHours}h HSD).`
      });
    }

    // 3. CONTAINER & WHITE-SPACE ARCHITECT
    const containerFindings: SmeFinding[] = [];
    if (isNarrowIso && hasHighDensityDlc) {
      containerFindings.push({
        severity: 'red',
        title: 'Aisle Clearance Trap in 2.44m Standard ISO Width',
        rationale:
          '1,200mm deep DLC racks + rear liquid manifolds inside a 2.44m wide ISO shell leave <750mm front aisle — server lifts cannot maneuver. Step up to a 3.6m–4.0m Custom Wide-Body shell.',
        fixLabel: 'Upgrade to Custom 3.8m Wide-Body',
        fixPatch: { containerLengthMode: 'CustomOptimum', containerWidthMm: 3800 }
      });
    }
    if (containerFindings.length === 0) {
      containerFindings.push({
        severity: 'ok',
        title: `White-Space Ergonomics & Cutouts Verified`,
        rationale: `${eng.pods.length} ${
          project.shellArchitecture === 'BnM_Hall' ? 'Hall Bays' : 'Pods'
        } • ${eng.totalItWhiteSpaceSqm} m² White-Space • ${eng.whiteSpace.internalCduCount} internal CDUs & ${eng.whiteSpace.mandatoryPacCount} room PACs.`
      });
    }

    // 4. CIVIL, STRUCTURAL & RIGGING SPECIALIST
    const structuralFindings: SmeFinding[] = [];
    if (eng.raisedFloor.enabled && eng.raisedFloor.exceedsTilePointLoad && !project.raisedFloorSubFrameForHeavyRacks) {
      structuralFindings.push({
        severity: 'red',
        title: 'Raised-Floor Point-Load Punch-Through Risk',
        rationale: `Max rack foot load (${eng.raisedFloor.maxRackPointLoadKn} kN) exceeds tile rating (${eng.raisedFloor.tilePointLoadKn} kN) in ${project.seismicZone}. Direct-to-slab structural steel sub-frames are mandatory.`,
        fixLabel: 'Add Direct-to-Slab Heavy Sub-Frames',
        fixPatch: { raisedFloorSubFrameForHeavyRacks: true }
      });
    }
    if (maxPodTonnes > 28) {
      structuralFindings.push({
        severity: 'amber',
        title: `Heavy-Lift Rigging Alert (${maxPodTonnes.toFixed(1)}T Gross Pod)`,
        rationale: `Requires ${eng.logistics.craneTonnage}T mobile crane with steel outrigger spreader mats (${eng.logistics.outriggerGroundKpa} kPa) and ≥${eng.logistics.minTurningRadiusM}m approach turning radius.`
      });
    }
    if (structuralFindings.length === 0) {
      structuralFindings.push({
        severity: 'ok',
        title: `Foundation & Plinth Verified (FoS ${eng.civil.bearingSafetyFactor}×)`,
        rationale: `${eng.civil.foundationType} • +${eng.civil.floodPlinthMm}mm flood lift • Floor UDL ${eng.civil.floorPressureKpa} kPa • IS 1893 ${project.seismicZone}.`
      });
    }

    // 5. UPTIME / TIER & STATUTORY AUDITOR
    const uptimeFindings: SmeFinding[] = [];
    if (eng.unwaivedFailCount > 0) {
      uptimeFindings.push({
        severity: 'red',
        title: `${eng.unwaivedFailCount} Unwaived Statutory / Tier Alert(s)`,
        rationale:
          'Open the Validation Gate inspector to either remediate the failing check or log a formal Principal Waiver.',
      });
    } else {
      uptimeFindings.push({
        severity: 'ok',
        title: `${project.uptimeTier} & Statutory Gate Clear`,
        rationale: `Boundary noise ${eng.boundaryNoiseDba} dBA • ${eng.waivedCount} formal waiver(s) logged • PESO HSD & NBC fire-lane checks passed.`
      });
    }

    // 6. BMS, FIRE, SAFETY & SECURITY SPECIALIST
    const safetyFindings: SmeFinding[] = [];
    if (eng.hasDlcRacks && !project.includeLeakRope) {
      safetyFindings.push({
        severity: 'red',
        title: 'Missing Sub-Floor Liquid Leak Detection',
        rationale:
          'DLC pods carry pressurized PG25 coolant beneath/behind racks; zoned leak-detection rope tied to BMS solenoid shutoff is mandatory.',
        fixLabel: 'Enable Zoned Leak Rope',
        fixPatch: { includeLeakRope: true }
      });
    }
    if (!project.includeVesdaFire) {
      safetyFindings.push({
        severity: 'amber',
        title: 'VESDA-E + Novec 1230 Suppression Disabled',
        rationale: 'High-value AI GPU clusters require early smoke aspiration + clean-agent suppression.',
        fixLabel: 'Enable VESDA + Novec 1230',
        fixPatch: { includeVesdaFire: true }
      });
    }
    if (safetyFindings.length === 0) {
      safetyFindings.push({
        severity: 'ok',
        title: 'ELV, Fire Suppression & DCIM Complete',
        rationale: `Novec 1230 (${eng.novecGasKg} kg), VESDA-E aspiration, BMS/DCIM telemetry, and leak-detection zones active.`
      });
    }

    // 7. OEM & VALUE-ENGINEERING COMMERCIAL SPECIALIST
    const oemFindings: SmeFinding[] = [];
    if (eng.dealPlaceholders.length > 0) {
      oemFindings.push({
        severity: 'amber',
        title: `${eng.dealPlaceholders.length} Subsystem(s) Using [PLACEHOLDER] ROM Pricing`,
        rationale:
          'Qualify these subsystems in Supply Chain Intel or export the Partner RFQ sheet to replace ROM estimates with firm OEM quotes.'
      });
    }
    if (eng.mii.overallMiiPct < 50) {
      oemFindings.push({
        severity: 'amber',
        title: `MII Content Below Class-I Threshold (${eng.mii.overallMiiPct}%)`,
        rationale:
          'Government/PSU tenders require ≥50% Make-in-India Class-I content. Swap imported chillers/switchgear to India Tier-1 OEMs.'
      });
    }
    oemFindings.push({
      severity: 'ok',
      title: `Commercial Baseline: ${formatMoney(eng.totals.sellingPreTax, project.currency, standards)} (${eng.mii.overallMiiPct}% MII)`,
      rationale: `Matched ${eng.bomItems.length} BOQ lines across ${eng.selTrafo.make}, ${eng.selUps.make}, ${eng.selDg.make}, and ${eng.selCooler.make}. Margin ${project.marginPct}% • Contingency ${project.contingencyPct}%.`
    });

    return [
      {
        id: 'thermal',
        shortName: '1. Thermal',
        roleTitle: 'Thermal & Hydraulics Principal',
        inspectorTab: 'mep_bom',
        headlineMetric: `PUE ${eng.pueAnnualized} • ${eng.freeCoolMonths}m Free-Cool`,
        walkthrough: `Based on ${project.cityQuery.split(',')[0]}'s peak ${project.peakDryBulb}°C DB / ${project.peakWetBulb}°C WB and your governing DLC inlet ceiling of ${eng.governingMaxInletTempC}°C, I sized ${eng.adiabaticUnits}× ${eng.selCooler.ratedCapacity}kW coolers, ${eng.pumpSkidsCount} VFD pump skids (${Math.round(eng.totalFlowLpm).toLocaleString()} LPM), and ${project.airCoolingType} air-side cooling for your ${eng.acRacks.length} AC racks.`,
        findings: thermalFindings
      },
      {
        id: 'power',
        shortName: '2. Power',
        roleTitle: 'Power Systems Principal (HV/MV/LV, UPS & DG)',
        inspectorTab: 'mep_bom',
        headlineMetric: `${eng.transformerUnits}T / ${eng.upsContainersCount}U / ${eng.dgUnitsCount}DG`,
        walkthrough: `For ${mw} MW continuous IT load under ${project.uptimeTier}, I engineered ${eng.transformerUnits}× ${eng.selTrafo.ratedCapacity}kVA K-13 dry-type transformers, ${eng.upsContainersCount}× ${eng.selUps.ratedCapacity}kVA ${project.batteryChemistry} UPS modules (${project.batteryRuntimeMin}m runtime), and ${eng.dgUnitsCount}× ${eng.selDg.ratedCapacity}kVA CPCB IV+ DGs (${eng.dgDerateFactor}× altitude derate).`,
        findings: powerFindings
      },
      {
        id: 'container',
        shortName: '3. Container',
        roleTitle: 'Container & White-Space Architect',
        inspectorTab: 'container_ws',
        headlineMetric: `${eng.pods.length} Pods • ${eng.totalItWhiteSpaceSqm} m²`,
        walkthrough: `I arranged your ${eng.dlcRacks.length} DLC + ${eng.acRacks.length} AC racks across ${eng.pods.length} ${
          project.shellArchitecture === 'BnM_Hall' ? 'BnM Hall Bays' : `${project.containerLengthMode} Corten-A Pods`
        } (${(project.containerWidthMm / 1000).toFixed(1)}m W), embedding ${eng.whiteSpace.internalCduCount} internal CDUs and ${eng.whiteSpace.mandatoryPacCount} room PACs with overhead A/B busway & sub-floor manifold cutouts.`,
        findings: containerFindings
      },
      {
        id: 'structural',
        shortName: '4. Structural',
        roleTitle: 'Civil, Structural & Rigging Specialist',
        inspectorTab: 'civil_plinth',
        headlineMetric: `${maxPodTonnes.toFixed(1)}T Pod • FoS ${eng.civil.bearingSafetyFactor}×`,
        walkthrough: `Factoring wet rack weights + ancillary racks + internal CDU/PAC tare, peak pod mass reaches ${maxPodTonnes.toFixed(1)}T (${eng.civil.floorPressureKpa} kPa). For IS 1893 ${project.seismicZone} and SBC ${eng.civil.sbc} kN/m², I specified ${eng.civil.foundationType} with +${eng.civil.floodPlinthMm}mm flood plinth.`,
        findings: structuralFindings
      },
      {
        id: 'uptime',
        shortName: '5. Uptime/Tier',
        roleTitle: 'Uptime / Tier & Statutory Auditor',
        inspectorTab: 'validation',
        headlineMetric:
          eng.unwaivedFailCount === 0 ? `${project.uptimeTier} Clear` : `${eng.unwaivedFailCount} Alerts`,
        walkthrough: `Auditing concurrent maintainability, N+R topology, NBC fire-lane setbacks, and PESO HSD storage rules against ${project.uptimeTier}. Any intentional client deviation can be formally waived inside the Audit Gate.`,
        findings: uptimeFindings
      },
      {
        id: 'safety',
        shortName: '6. BMS/Safety',
        roleTitle: 'BMS, Fire, Safety & Security Specialist',
        inspectorTab: 'mep_bom',
        headlineMetric: `Novec ${eng.novecGasKg}kg • BMS`,
        walkthrough: `Sized Novec 1230 clean-agent gas suppression (${eng.novecGasKg} kg total), VESDA-E aspiration, sub-floor PG25 leak-detection rope, and DCIM/BMS telemetry points for turnkey Tier-compliant operations.`,
        findings: safetyFindings
      },
      {
        id: 'oem',
        shortName: '7. OEM/Price',
        roleTitle: 'OEM & Value-Engineering Commercial Specialist',
        inspectorTab: 'mep_bom',
        headlineMetric: `${eng.mii.overallMiiPct}% MII • ${eng.bomItems.length} SKUs`,
        walkthrough: `Matched every engineering block to verified India Tier-1/Tier-2 OEMs (${eng.selTrafo.make}, ${eng.selUps.make}, ${eng.selDg.make}, ${eng.selCooler.make}). Use the prompt below to test OEM swaps, margin tuning, or lean Cost/MW optimization.`,
        findings: oemFindings
      }
    ];
  }, [project, eng, standards]);

  const currentChair = smeBoard.find(s => s.id === activeSme) || smeBoard[0];

  const getChairStatus = (chair: SmeChair): 'red' | 'amber' | 'signed' | 'ready' => {
    if (chair.findings.some(f => f.severity === 'red')) return 'red';
    if (signedOff[chair.id]) return 'signed';
    if (chair.findings.some(f => f.severity === 'amber')) return 'amber';
    return 'ready';
  };

  const getChairIcon = (id: SmeId) => {
    switch (id) {
      case 'thermal':
        return Thermometer;
      case 'power':
        return Zap;
      case 'container':
        return Box;
      case 'structural':
        return HardHat;
      case 'uptime':
        return ShieldCheck;
      case 'safety':
        return Flame;
      case 'oem':
        return Tag;
    }
  };

  const handleAskSme = async (preset?: string) => {
    const q = (preset ?? aiPrompt).trim();
    if (!q) return;
    setAiBusy(true);
    setAiResponse('');

    const low = q.toLowerCase();
    const patch: Partial<ProjectDeal> = {};
    if (low.includes('ups') && low.includes('cool')) patch.upsBacksUpCooling = true;
    if (low.includes('lfp')) patch.batteryChemistry = 'LFP';
    if (low.includes('zero water') || low.includes('dry')) patch.waterAvailability = 'Zero';
    if (low.includes('wide') || low.includes('3.8')) {
      patch.containerLengthMode = 'CustomOptimum';
      patch.containerWidthMm = 3800;
    }
    if (low.includes('sub-frame') || low.includes('subframe')) {
      patch.raisedFloorSubFrameForHeavyRacks = true;
    }
    if (low.includes('tier iv') || low.includes('2n')) patch.uptimeTier = 'Tier IV';
    if (Object.keys(patch).length > 0) onUpdateProject(patch);

    try {
      if (yantraVault.isVaultUnlocked()) {
        const res = await runAtlasCaaSCompletion({
          capability: `sme_${currentChair.id}`,
          goal: routingGoal,
          systemPrompt: `You are the ${currentChair.roleTitle} on the MDC Studio Design Review Board. Give a sharp, practical 3-sentence engineering critique or recommendation grounded in the exact project numbers.`,
          userPrompt: `Project: ${project.name}, ${project.cityQuery} (${project.seismicZone}, ${project.elevationM}m), ${(eng.totalDesignContKw / 1000).toFixed(2)} MW, PUE ${eng.pueAnnualized}, Tier ${project.uptimeTier}. Current Chair Summary: ${currentChair.walkthrough}. User question: "${q}"`
        });
        setAiResponse(res.text.trim());
      } else {
        setAiResponse(
          Object.keys(patch).length > 0
            ? `✓ Applied deterministic update for ${currentChair.roleTitle}. Unlock your API Key Vault for deep AI trade-off commentary.`
            : `Unlock your API Key Vault to converse live with the ${currentChair.roleTitle}, or use the 1-tap remediation buttons above.`
        );
      }
    } catch (err) {
      setAiResponse(err instanceof Error ? err.message : 'SME consultation failed.');
    } finally {
      setAiPrompt('');
      setAiBusy(false);
    }
  };

  const openInspector = (tab: DesignSubTab) => {
    onChangeSubTab(tab);
    setDrawerSubTab(tab);
  };

  const redCount = smeBoard.filter(c => getChairStatus(c) === 'red').length;
  const signedCount = Object.values(signedOff).filter(Boolean).length;
  const vaultOpen = yantraVault.isVaultUnlocked();

  return (
    <div className="space-y-3.5 text-xs">
      {/* 1. 7-SME VIRTUAL DESIGN REVIEW BOARD STRIP */}
      <div className="bg-white rounded-2xl card-shadow border border-slate-200 p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider coral-text">
              7-Chair Virtual Engineering & Commercial Review Board
            </span>
            <h2 className="text-sm sm:text-base font-black navy-text">
              Pre-Emptive SME Design Audit & Causal Walkthrough
            </h2>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-bold">
            {redCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-800 border border-red-200">
                {redCount} Red Flag{redCount > 1 ? 's' : ''}
              </span>
            )}
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
              {signedCount}/7 Signed Off
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-1.5">
          {smeBoard.map(chair => {
            const Icon = getChairIcon(chair.id);
            const st = getChairStatus(chair);
            const active = activeSme === chair.id;
            return (
              <button
                key={chair.id}
                type="button"
                onClick={() => {
                  setActiveSme(chair.id);
                  setAiResponse('');
                }}
                className={`p-2 rounded-xl border text-left transition flex flex-col justify-between gap-1 ${
                  active
                    ? 'navy-bg text-white border-transparent shadow-sm'
                    : st === 'red'
                      ? 'bg-red-50/70 border-red-300 text-slate-900 hover:bg-red-50'
                      : st === 'signed'
                        ? 'bg-emerald-50/70 border-emerald-200 text-slate-900 hover:bg-emerald-50'
                        : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-white' : 'coral-text'}`} />
                  <span
                    className={`w-2 h-2 rounded-full ${
                      st === 'red'
                        ? 'bg-red-500 animate-pulse'
                        : st === 'signed'
                          ? 'bg-emerald-500'
                          : st === 'amber'
                            ? 'bg-amber-400'
                            : 'bg-slate-300'
                    }`}
                  />
                </div>
                <div className="font-black text-[11px] truncate">{chair.shortName}</div>
                <div
                  className={`text-[9px] truncate ${
                    active ? 'text-white/80' : 'text-slate-500'
                  }`}
                >
                  {chair.headlineMetric}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. ACTIVE SME CHAIR CAUSAL WALKTHROUGH & PRE-EMPTIVE RED-FLAG PANEL */}
      <div className="bg-white rounded-2xl card-shadow border border-slate-200 p-4 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <div className="text-[10px] font-black uppercase tracking-wider coral-text">
              Active Chair • {currentChair.shortName}
            </div>
            <h3 className="text-base font-black navy-text">{currentChair.roleTitle}</h3>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => openInspector(currentChair.inspectorTab)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 font-bold text-slate-800"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Granular OEM & Form Overrides</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSignedOff(prev => ({ ...prev, [currentChair.id]: true }));
                const idx = smeBoard.findIndex(s => s.id === currentChair.id);
                if (idx >= 0 && idx < smeBoard.length - 1) {
                  setActiveSme(smeBoard[idx + 1].id);
                  setAiResponse('');
                }
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-black"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>
                {signedOff[currentChair.id] ? 'Signed Off ✓' : 'Sign Off & Next SME →'}
              </span>
            </button>
          </div>
        </div>

        {/* Causal Engineering Rationale */}
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 leading-relaxed font-medium">
          {currentChair.walkthrough}
        </div>

        {/* Pre-Emptive Red-Flag / Amber / Verified Findings */}
        <div className="space-y-2">
          {currentChair.findings.map((f, idx) => (
            <div
              key={idx}
              className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                f.severity === 'red'
                  ? 'bg-red-50/80 border-red-300 text-red-950'
                  : f.severity === 'amber'
                    ? 'bg-amber-50/80 border-amber-300 text-amber-950'
                    : 'bg-emerald-50/60 border-emerald-200 text-emerald-950'
              }`}
            >
              <div className="space-y-0.5">
                <div className="font-black flex items-center gap-1.5">
                  {f.severity === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  ) : (
                    <AlertTriangle
                      className={`w-4 h-4 flex-shrink-0 ${
                        f.severity === 'red' ? 'text-red-600' : 'text-amber-600'
                      }`}
                    />
                  )}
                  <span>{f.title}</span>
                </div>
                <p className="text-[11px] opacity-90">{f.rationale}</p>
              </div>

              {f.fixLabel && f.fixPatch && (
                <button
                  type="button"
                  onClick={() => onUpdateProject(f.fixPatch!)}
                  className="px-3 py-1.5 rounded-lg coral-bg text-white font-black whitespace-nowrap shadow-2xs flex-shrink-0"
                >
                  ⚡ {f.fixLabel}
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Direct Consultation Input with Active SME */}
        <div className="pt-2 border-t border-slate-100 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 coral-text" />
              Quiz or Challenge the {currentChair.roleTitle}
            </span>

            <div className="flex items-center gap-1.5">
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
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      routingGoal === gId ? 'coral-bg text-white' : 'text-slate-600'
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
                  className="p-1 rounded-lg border border-slate-200 bg-white text-slate-700"
                  title="AI Models"
                >
                  <Cpu className="w-3.5 h-3.5" />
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
              onKeyDown={e => e.key === 'Enter' && handleAskSme()}
              placeholder={`Ask ${currentChair.roleTitle} to explain a tradeoff, swap an OEM, or stress-test a failure mode...`}
              className="flex-1 border border-slate-300 rounded-xl px-3.5 py-2 bg-slate-50 focus:bg-white font-medium"
            />
            <button
              type="button"
              disabled={aiBusy}
              onClick={() => handleAskSme()}
              className="px-4 py-2 rounded-xl navy-bg text-white font-black whitespace-nowrap disabled:opacity-50"
            >
              {aiBusy ? 'Consulting...' : 'Ask SME'}
            </button>
          </div>

          {aiResponse && (
            <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 text-slate-800 leading-relaxed font-medium">
              {aiResponse}
            </div>
          )}
        </div>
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
                  Classic Stage 2 Parameter & BOQ Editor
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
