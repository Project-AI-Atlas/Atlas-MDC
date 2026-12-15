import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CircleDashed,
  SlidersHorizontal
} from 'lucide-react';
import { formatMoney } from '../engine/engineeringEngine';
import type { EngineeringResult, MasterStandards, ProjectDeal } from '../types/mdc';
import { ATLAS_TYPOGRAPHY } from '../theme/atlasTypography';

interface LiveDealScorecardProps {
  project: ProjectDeal;
  eng: EngineeringResult;
  standards: MasterStandards;
  stage: 1 | 2;
  onUpdateProject: (patch: Partial<ProjectDeal>) => void;
  onPrimaryAction: () => void;
  primaryActionLabel: string;
  onJumpToTile?: (tile: 'site' | 'compute' | 'enclosure' | 'resilience') => void;
}

export const LiveDealScorecard: React.FC<LiveDealScorecardProps> = ({
  project,
  eng,
  standards,
  stage,
  onUpdateProject,
  onPrimaryAction,
  primaryActionLabel,
  onJumpToTile
}) => {
  const [showSliders, setShowSliders] = useState(false);

  const conf = project.storyboardConfirmed || {};
  // Site & Compute default to confirmed once valid city + active racks exist;
  // Enclosure & Resilience start pending (grey) on fresh deals until user taps/confirms!
  const siteDone = conf.site !== false && Boolean(project.cityQuery);
  const computeDone = conf.compute !== false && eng.activeRacks.length > 0;
  const enclosureDone = Boolean(conf.enclosure || project.firstDraftGeneratedAt);
  const resilienceDone = Boolean(conf.resilience || project.firstDraftGeneratedAt);

  const blocks: {
    key: 'site' | 'compute' | 'enclosure' | 'resilience';
    title: string;
    detail: string;
    done: boolean;
  }[] = [
    {
      key: 'compute',
      title: 'Thermal Loop',
      detail: `${eng.dlcRacks.length} DLC • ${eng.governingMaxInletTempC}°C Inlet • ${eng.acRacks.length} AC`,
      done: computeDone
    },
    {
      key: 'site',
      title: 'Site & Civil Plinth',
      detail: `${project.cityQuery.split(',')[0]} • ${project.seismicZone} • +${eng.civil.floodPlinthMm}mm`,
      done: siteDone
    },
    {
      key: 'enclosure',
      title: 'Enclosure Footprint',
      detail:
        project.shellArchitecture === 'BnM_Hall'
          ? `BnM Hall ${project.bnmHallLengthM}×${project.bnmHallWidthM}m • ${eng.totalItWhiteSpaceSqm} m²`
          : `${eng.pods.length} ISO Corten-A Pods • ${eng.totalItWhiteSpaceSqm} m²`,
      done: enclosureDone
    },
    {
      key: 'resilience',
      title: 'Power Train & Commercials',
      detail: `${project.uptimeTier} • UPS ${eng.upsCalc.activeN}+${eng.upsCalc.redundantR} • ${
        project.includeAmcContract ? `${project.amcYears}-Yr AMC` : 'CapEx Only'
      }`,
      done: resilienceDone
    }
  ];

  const confirmedCount = blocks.filter(b => b.done).length;
  const mw = Math.max(0.05, eng.totalDesignContKw / 1000);
  const costPerMw = eng.totals.sellingPreTax / mw;

  return (
    <aside className="w-full lg:w-[330px] xl:w-[356px] flex-shrink-0 lg:sticky lg:top-[68px] space-y-3 text-xs">
      <div className="bg-white rounded-2xl card-shadow border border-slate-200 p-4 space-y-3.5">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[11px] font-black uppercase tracking-wider navy-text">
              Live Deal Scorecard
            </span>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
            {stage === 1 ? `${confirmedCount}/4 Confirmed` : `${eng.mii.overallMiiPct}% MII`}
          </span>
        </div>

        {/* 2x3 KPI Grid */}
        <div className={`grid grid-cols-2 gap-2.5 ${ATLAS_TYPOGRAPHY.ui.numericClass}`}>
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
            <div className="text-[10px] font-bold uppercase text-slate-400">IT Load</div>
            <div className="text-base font-black navy-text mt-0.5">
              {(eng.totalDesignContKw / 1000).toFixed(2)} MW
            </div>
            <div className="text-[10px] text-slate-500">{eng.activeRacks.length} Active Racks</div>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
            <div className="text-[10px] font-bold uppercase text-slate-400">Design PUE</div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-base font-black text-slate-900">{eng.pueAnnualized}</span>
              {eng.pueAnnualized <= 1.18 && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-black">
                  Optimal
                </span>
              )}
            </div>
            <div className="text-[10px] text-slate-500">Peak {eng.puePeakDesign}</div>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
            <div className="text-[10px] font-bold uppercase text-slate-400">Pre-Tax CapEx</div>
            <div className="text-sm font-black coral-text mt-0.5 truncate">
              {formatMoney(eng.totals.sellingPreTax, project.currency, standards)}
            </div>
            <div className="text-[10px] text-slate-500 truncate">
              {formatMoney(costPerMw, project.currency, standards)}/MW
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
            <div className="text-[10px] font-bold uppercase text-slate-400">5-Yr TCO</div>
            <div className="text-sm font-black text-slate-900 mt-0.5 truncate">
              {formatMoney(eng.fiveYearTcoInr, project.currency, standards)}
            </div>
            <div className="text-[10px] text-slate-500">
              {project.uptimeTier} • {project.amcYears}y O&M
            </div>
          </div>
        </div>

        {/* Footprint Summary Pill */}
        <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase text-slate-400">Footprint</div>
            <div className="font-black text-slate-800">
              {eng.pods.length}{' '}
              {project.shellArchitecture === 'BnM_Hall' ? 'Hall Bays' : 'Modular Pods'} •{' '}
              {eng.totalItWhiteSpaceSqm} m² White-Space
            </div>
          </div>
          <span className="text-[10px] font-bold text-slate-500">
            {eng.totalCampusOccupiedSqm} m² Yard
          </span>
        </div>

        {/* Assembled Building Blocks */}
        <div className="space-y-1.5 pt-1 border-t border-slate-100">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
              Assembled Building Blocks
            </span>
            <span className="text-[10px] font-bold text-emerald-700">
              {confirmedCount === 4
                ? 'All Verified'
                : `${4 - confirmedCount} Grey Pending`}
            </span>
          </div>

          <div className="space-y-1.5">
            {blocks.map(b => (
              <button
                key={b.key}
                type="button"
                onClick={() => onJumpToTile?.(b.key)}
                className={`w-full flex items-start gap-2 p-2 rounded-xl border text-left transition ${
                  b.done
                    ? 'bg-white border-slate-200 hover:border-slate-300'
                    : 'bg-slate-50/70 border-dashed border-slate-300 hover:border-[#FF5539]'
                }`}
              >
                {b.done ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                ) : (
                  <CircleDashed className="w-4 h-4 coral-text flex-shrink-0 mt-0.5 animate-spin" style={{ animationDuration: '6s' }} />
                )}
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-slate-900 flex items-center justify-between">
                    <span>{b.title}</span>
                    {!b.done && (
                      <span className="text-[9px] font-black uppercase coral-text">Clarify</span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">{b.detail}</div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Inline Quick What-If Accordion (Eliminates need for separate header button!) */}
        <div className="pt-1 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setShowSliders(prev => !prev)}
            className="w-full flex items-center justify-between py-1 text-[11px] font-bold text-slate-600 hover:text-slate-900"
          >
            <span className="inline-flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 coral-text" />
              <span>Quick What-If Levers (Margin, Tariff, Reserve)</span>
            </span>
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showSliders ? 'rotate-180' : ''}`} />
          </button>

          {showSliders && (
            <div className="mt-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div>
                <div className="flex justify-between text-[11px] font-bold">
                  <span>Margin (%)</span>
                  <span className="navy-text">{project.marginPct}%</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={35}
                  step={1}
                  value={project.marginPct}
                  onChange={e => onUpdateProject({ marginPct: Number(e.target.value) })}
                  className="w-full accent-[#FF5539]"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px] font-bold">
                  <span>Grid Tariff (₹/kWh)</span>
                  <span className="navy-text">₹{project.gridTariffInrKwh}</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={14}
                  step={0.5}
                  value={project.gridTariffInrKwh}
                  onChange={e => onUpdateProject({ gridTariffInrKwh: Number(e.target.value) })}
                  className="w-full accent-[#FF5539]"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px] font-bold">
                  <span>Growth Reserve (%)</span>
                  <span className="navy-text">{project.futureGrowthReservePct}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={40}
                  step={5}
                  value={project.futureGrowthReservePct}
                  onChange={e =>
                    onUpdateProject({ futureGrowthReservePct: Number(e.target.value) })
                  }
                  className="w-full accent-[#FF5539]"
                />
              </div>
            </div>
          )}
        </div>

        {/* Primary Stage CTA */}
        <button
          type="button"
          onClick={onPrimaryAction}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl navy-bg hover:opacity-95 text-white font-black shadow-sm transition"
        >
          <span>{primaryActionLabel}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );
};
