import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Cpu,
  KeyRound,
  MapPin,
  Mic,
  MicOff,
  Play,
  Scale,
  Search,
  Shield,
  Sparkles,
  Square,
  Volume2,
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
  ContainerSpec,
  EngineeringResult,
  MasterStandards,
  MonthlyClimatePoint,
  ProjectDeal,
  RackSku,
  UptimeTier
} from '../types/mdc';

export type StoryboardTileId = 'site' | 'compute' | 'enclosure' | 'resilience';

interface Stage1StoryboardProps {
  project: ProjectDeal;
  eng: EngineeringResult;
  skus: RackSku[];
  containerCatalog: ContainerSpec[];
  standards: MasterStandards;
  focusedTile?: StoryboardTileId | null;
  onClearFocusedTile?: () => void;
  onOpenVault?: () => void;
  onOpenKosh?: () => void;
  onUpdateProject: (patch: Partial<ProjectDeal>) => void;
  onGenerateFirstDraft: () => void;
}

interface CityPreset {
  label: string;
  lat: number;
  lon: number;
  elev: number;
  zone: 'Zone II' | 'Zone III' | 'Zone IV' | 'Zone V';
  zFactor: number;
  db: number;
  wb: number;
  rh: number;
}

interface GeoCandidate {
  id: number;
  name: string;
  admin1?: string;
  country?: string;
  country_code?: string;
  latitude: number;
  longitude: number;
  elevation?: number;
  population?: number;
}

const INDIA_CITY_PRESETS: CityPreset[] = [
  { label: 'Navi Mumbai, Maharashtra (India)', lat: 19.03, lon: 73.03, elev: 14, zone: 'Zone III', zFactor: 0.16, db: 38.2, wb: 27.4, rh: 78 },
  { label: 'Mumbai, Maharashtra (India)', lat: 19.08, lon: 72.88, elev: 11, zone: 'Zone III', zFactor: 0.16, db: 37.5, wb: 27.6, rh: 80 },
  { label: 'Hyderabad, Telangana (India)', lat: 17.39, lon: 78.49, elev: 542, zone: 'Zone II', zFactor: 0.10, db: 41.4, wb: 24.2, rh: 48 },
  { label: 'Bengaluru, Karnataka (India)', lat: 12.97, lon: 77.59, elev: 920, zone: 'Zone II', zFactor: 0.10, db: 35.6, wb: 21.8, rh: 54 },
  { label: 'Chennai, Tamil Nadu (India)', lat: 13.08, lon: 80.27, elev: 7, zone: 'Zone III', zFactor: 0.16, db: 39.8, wb: 28.1, rh: 76 },
  { label: 'Pune, Maharashtra (India)', lat: 18.52, lon: 73.86, elev: 560, zone: 'Zone III', zFactor: 0.16, db: 39.2, wb: 23.1, rh: 50 },
  { label: 'New Delhi / NCR (India)', lat: 28.61, lon: 77.21, elev: 216, zone: 'Zone IV', zFactor: 0.24, db: 44.5, wb: 26.8, rh: 45 },
  { label: 'Guwahati, Assam (India)', lat: 26.14, lon: 91.74, elev: 55, zone: 'Zone V', zFactor: 0.36, db: 36.4, wb: 27.2, rh: 82 },
  { label: 'Dharamshala, Himachal Pradesh (India)', lat: 32.22, lon: 76.32, elev: 1457, zone: 'Zone V', zFactor: 0.36, db: 31.2, wb: 21.5, rh: 58 },
  { label: 'Shimla, Himachal Pradesh (India)', lat: 31.10, lon: 77.17, elev: 2073, zone: 'Zone V', zFactor: 0.36, db: 28.5, wb: 19.2, rh: 56 }
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function synthesizeMonthlyClimate(peakDb: number, peakWb: number, lat: number): MonthlyClimatePoint[] {
  const seasonalOffsets = [-9.5, -7.2, -3.4, -0.6, 0, -2.8, -4.6, -5.0, -4.2, -3.5, -6.4, -8.8];
  const wbOffsets = [-7.0, -5.5, -3.0, -1.0, 0, +0.4, +0.2, 0, -0.6, -2.0, -4.8, -6.5];
  const latCool = lat > 27 ? 1.15 : 1.0;
  return MONTHS.map((m, idx) => {
    const db = Number(Math.max(6, peakDb + seasonalOffsets[idx] * latCool).toFixed(1));
    const wb = Number(Math.min(db - 2.2, Math.max(4, peakWb + wbOffsets[idx])).toFixed(1));
    return { month: m, dryBulbC: db, wetBulbC: wb };
  });
}

function inferSeismicZoneFromCoords(lat: number, lon: number): {
  zone: 'Zone II' | 'Zone III' | 'Zone IV' | 'Zone V';
  zFactor: number;
} {
  if (lat > 30.5 || lon > 89.5 || (lat > 22.5 && lon < 71.0)) {
    return { zone: 'Zone V', zFactor: 0.36 };
  }
  if (lat > 27.2) {
    return { zone: 'Zone IV', zFactor: 0.24 };
  }
  if (lon < 74.5 || lon > 80.0 || lat > 21.0) {
    return { zone: 'Zone III', zFactor: 0.16 };
  }
  return { zone: 'Zone II', zFactor: 0.10 };
}

// Accurate equirectangular projection calibrated to Survey of India sovereign bounding box (68.0E..97.4E, 6.7N..37.1N)
function projectIndiaCoords(lat: number, lon: number): { x: number; y: number } {
  const clampedLon = Math.max(68.0, Math.min(97.4, lon));
  const clampedLat = Math.max(6.7, Math.min(37.1, lat));
  const x = 18 + ((clampedLon - 68.0) / 29.4) * 244;
  const y = 8 + ((37.1 - clampedLat) / 30.4) * 246;
  return { x, y };
}

export const Stage1Storyboard: React.FC<Stage1StoryboardProps> = ({
  project,
  eng,
  skus,
  standards,
  focusedTile,
  onClearFocusedTile,
  onOpenVault,
  onOpenKosh,
  onUpdateProject,
  onGenerateFirstDraft
}) => {
  const [activePopover, setActivePopover] = useState<StoryboardTileId | null>(null);
  const [citySearch, setCitySearch] = useState('');
  const [searchingCity, setSearchingCity] = useState(false);
  const [cityCandidates, setCityCandidates] = useState<GeoCandidate[]>([]);

  const [aiPrompt, setAiPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiFeedback, setAiFeedback] = useState('');
  const [listening, setListening] = useState(false);

  const [routingGoal, setRoutingGoal] = useState<RoutingGoal>(() => loadAtlasRoutingGoal());
  const [briefingBusy, setBriefingBusy] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    if (focusedTile) {
      setActivePopover(focusedTile);
      onClearFocusedTile?.();
    }
  }, [focusedTile, onClearFocusedTile]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const conf = project.storyboardConfirmed || {};
  const siteConfirmed = conf.site !== false && Boolean(project.cityQuery);
  const computeConfirmed = conf.compute !== false && eng.activeRacks.length > 0;
  const enclosureConfirmed = Boolean(conf.enclosure || project.firstDraftGeneratedAt);
  const resilienceConfirmed = Boolean(conf.resilience || project.firstDraftGeneratedAt);

  const dlcCatalog = skus.filter(s => s.coolingType === 'DLC' || s.liquidSplitPct >= 50);
  const acCatalog = skus.filter(s => s.coolingType === 'AC' && s.liquidSplitPct < 50);

  const markConfirmed = (key: StoryboardTileId, extraPatch: Partial<ProjectDeal> = {}) => {
    onUpdateProject({
      ...extraPatch,
      storyboardConfirmed: {
        site: siteConfirmed,
        compute: computeConfirmed,
        enclosure: enclosureConfirmed,
        resilience: resilienceConfirmed,
        ...(project.storyboardConfirmed || {}),
        [key]: true
      }
    });
  };

  const applyCityPreset = (c: CityPreset) => {
    markConfirmed('site', {
      cityQuery: c.label,
      lat: c.lat,
      lon: c.lon,
      elevationM: c.elev,
      seismicZone: c.zone,
      seismicZFactor: c.zFactor,
      seismicLabel: `IS 1893 ${c.zone} (Z=${c.zFactor})`,
      peakDryBulb: c.db,
      peakWetBulb: c.wb,
      relHumidityPct: c.rh,
      monthlyClimate: synthesizeMonthlyClimate(c.db, c.wb, c.lat)
    });
    setCityCandidates([]);
    setActivePopover(null);
  };

  const applyGeoCandidate = (hit: GeoCandidate) => {
    const lat = Number(hit.latitude);
    const lon = Number(hit.longitude);
    const elev = Math.round(Number(hit.elevation || 50));
    const sz = inferSeismicZoneFromCoords(lat, lon);
    const estDb = Number(
      Math.max(24, Math.min(46, 43 - Math.abs(lat - 22) * 0.45 - elev * 0.005)).toFixed(1)
    );
    const estWb = Number(
      Math.min(estDb - 3.5, Math.max(14, 27.5 - elev * 0.004)).toFixed(1)
    );
    const label = `${hit.name}${hit.admin1 ? `, ${hit.admin1}` : ''} (${hit.country || 'India'})`;

    markConfirmed('site', {
      cityQuery: label,
      lat,
      lon,
      elevationM: elev,
      seismicZone: sz.zone,
      seismicZFactor: sz.zFactor,
      seismicLabel: `IS 1893 ${sz.zone} (Z=${sz.zFactor})`,
      peakDryBulb: estDb,
      peakWetBulb: estWb,
      monthlyClimate: synthesizeMonthlyClimate(estDb, estWb, lat)
    });
    setCitySearch('');
    setCityCandidates([]);
    setActivePopover(null);
  };

  // Multi-match Open-Meteo geocoder with explicit disambiguation (fixes Dharamshala UP vs HP!)
  const handleOpenMeteoLookup = async () => {
    const q = citySearch.trim();
    if (!q) return;

    // First check exact/fuzzy match in curated India presets
    const low = q.toLowerCase();
    const presetHit = INDIA_CITY_PRESETS.find(p =>
      p.label.toLowerCase().includes(low) ||
      (low.includes('dharam') && p.label.toLowerCase().includes('dharamshala'))
    );
    if (presetHit && low.length >= 4) {
      applyCityPreset(presetHit);
      return;
    }

    setSearchingCity(true);
    setCityCandidates([]);
    try {
      const geoRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json`
      );
      const geoData = await geoRes.json();
      const results: GeoCandidate[] = Array.isArray(geoData?.results) ? geoData.results : [];
      if (results.length === 0) throw new Error('City not found');

      // Sort: India first, then highest population
      results.sort((a, b) => {
        const aIn = a.country_code === 'IN' ? 1 : 0;
        const bIn = b.country_code === 'IN' ? 1 : 0;
        if (aIn !== bIn) return bIn - aIn;
        return (b.population || 0) - (a.population || 0);
      });

      if (results.length === 1) {
        applyGeoCandidate(results[0]);
      } else {
        setCityCandidates(results.slice(0, 5));
      }
    } catch {
      setAiFeedback(`Could not resolve "${q}" online — select an India preset or retry.`);
    } finally {
      setSearchingCity(false);
    }
  };

  const updateSkuQty = (skuId: string, qty: number) => {
    const cleanQty = Math.max(0, Math.round(qty));
    const nextQ = { ...(project.rackQuantities || {}), [skuId]: cleanQty };
    const anyDlc = skus.some(
      s => (s.coolingType === 'DLC' || s.liquidSplitPct > 0) && (nextQ[s.id] || 0) > 0
    );
    markConfirmed('compute', {
      rackQuantities: nextQ,
      includeLiquidLoop: anyDlc,
      includePumpSkids: anyDlc,
      includeWaterTanks: anyDlc,
      includeGlycolDosing: anyDlc,
      includeRoomDehum: true
    });
  };

  const handleCoArchitectInstruction = async (rawText?: string) => {
    const prompt = (rawText ?? aiPrompt).trim();
    if (!prompt) return;
    setAiBusy(true);
    setAiFeedback('');

    const low = prompt.toLowerCase();
    const patch: Partial<ProjectDeal> = {};
    const nextConf = {
      site: siteConfirmed,
      compute: computeConfirmed,
      enclosure: enclosureConfirmed,
      resilience: resilienceConfirmed,
      ...(project.storyboardConfirmed || {})
    };
    const notes: string[] = [];

    for (const c of INDIA_CITY_PRESETS) {
      const cityShort = c.label.split(',')[0].toLowerCase();
      if (low.includes(cityShort)) {
        patch.cityQuery = c.label;
        patch.lat = c.lat;
        patch.lon = c.lon;
        patch.elevationM = c.elev;
        patch.seismicZone = c.zone;
        patch.seismicZFactor = c.zFactor;
        patch.peakDryBulb = c.db;
        patch.peakWetBulb = c.wb;
        patch.monthlyClimate = synthesizeMonthlyClimate(c.db, c.wb, c.lat);
        nextConf.site = true;
        notes.push(c.label.split(',')[0]);
        break;
      }
    }

    if (low.includes('rdhx')) {
      patch.airCoolingType = 'RDHX';
      nextConf.compute = true;
      notes.push('AC Cooling: RDHX');
    } else if (low.includes('in-row') || low.includes('inrow')) {
      patch.airCoolingType = 'In-Row';
      nextConf.compute = true;
      notes.push('AC Cooling: In-Row');
    } else if (low.includes('pac')) {
      patch.airCoolingType = 'PAC';
      nextConf.compute = true;
      notes.push('AC Cooling: Room PAC');
    }

    const tempMatch = low.match(/(\d{2})\s*°?\s*c\s*(?:inlet|water|supply)/);
    if (tempMatch) {
      patch.targetSupplyTempC = Number(tempMatch[1]);
      nextConf.compute = true;
      notes.push(`Supply Temp ${tempMatch[1]}°C`);
    }

    if (low.includes('brick') || low.includes('bnm') || low.includes('hall')) {
      patch.shellArchitecture = 'BnM_Hall';
      nextConf.enclosure = true;
      notes.push('BnM Hall');
    } else if (low.includes('iso 40') || low.includes('40ft')) {
      patch.shellArchitecture = 'Container';
      patch.containerLengthMode = 'ISO40';
      nextConf.enclosure = true;
      notes.push('ISO 40ft Pods');
    } else if (low.includes('iso 20') || low.includes('20ft')) {
      patch.shellArchitecture = 'Container';
      patch.containerLengthMode = 'ISO20';
      nextConf.enclosure = true;
      notes.push('ISO 20ft Pods');
    } else if (low.includes('custom') || low.includes('wide')) {
      patch.shellArchitecture = 'Container';
      patch.containerLengthMode = 'CustomOptimum';
      nextConf.enclosure = true;
      notes.push('Custom Wide-Body Pods');
    }

    if (low.includes('tier iv') || low.includes('tier 4') || low.includes('2n')) {
      patch.uptimeTier = 'Tier IV';
      nextConf.resilience = true;
      notes.push('Tier IV (2N)');
    } else if (low.includes('tier iii') || low.includes('tier 3')) {
      patch.uptimeTier = 'Tier III';
      nextConf.resilience = true;
      notes.push('Tier III');
    }

    try {
      if (yantraVault.isVaultUnlocked()) {
        const res = await runAtlasCaaSCompletion({
          capability: 'storyboard_architect',
          goal: routingGoal,
          systemPrompt:
            'You are the MDC Principal Data Center Consultant. Extract engineering parameters from the user request as STRICT JSON ONLY: {"shellArchitecture"?:"Container"|"BnM_Hall","containerLengthMode"?:"CustomOptimum"|"ISO20"|"ISO40"|"AllInOne","airCoolingType"?:"RDHX"|"In-Row"|"PAC","targetSupplyTempC"?:number,"uptimeTier"?:"Tier II"|"Tier III"|"Tier IV","waterAvailability"?:"Abundant"|"Constrained"|"Zero","amcYears"?:number,"summary":string}',
          userPrompt: `Current Deal: ${project.name}, City: ${project.cityQuery}, DLC Racks: ${eng.dlcRacks.length}, AC Racks: ${eng.acRacks.length}, Tier: ${project.uptimeTier}. Instruction: "${prompt}"`
        });
        const m = res.text.match(/\{[\s\S]*\}/);
        if (m) {
          const parsed = JSON.parse(m[0]) as Record<string, unknown>;
          if (parsed.shellArchitecture === 'Container' || parsed.shellArchitecture === 'BnM_Hall') {
            patch.shellArchitecture = parsed.shellArchitecture;
            nextConf.enclosure = true;
          }
          if (
            parsed.containerLengthMode === 'CustomOptimum' ||
            parsed.containerLengthMode === 'ISO20' ||
            parsed.containerLengthMode === 'ISO40' ||
            parsed.containerLengthMode === 'AllInOne'
          ) {
            patch.containerLengthMode = parsed.containerLengthMode;
          }
          if (
            parsed.airCoolingType === 'RDHX' ||
            parsed.airCoolingType === 'In-Row' ||
            parsed.airCoolingType === 'PAC'
          ) {
            patch.airCoolingType = parsed.airCoolingType;
            nextConf.compute = true;
          }
          if (typeof parsed.targetSupplyTempC === 'number') {
            patch.targetSupplyTempC = parsed.targetSupplyTempC;
          }
          if (
            parsed.uptimeTier === 'Tier II' ||
            parsed.uptimeTier === 'Tier III' ||
            parsed.uptimeTier === 'Tier IV'
          ) {
            patch.uptimeTier = parsed.uptimeTier;
            nextConf.resilience = true;
          }
          if (typeof parsed.summary === 'string' && parsed.summary.trim()) {
            setAiFeedback(`✓ ${parsed.summary.trim()}`);
          }
        }
      }
    } catch {
      // Deterministic patch applies seamlessly
    }

    patch.storyboardConfirmed = nextConf;
    onUpdateProject(patch);
    if (!aiFeedback) {
      setAiFeedback(
        notes.length > 0 ? `✓ Applied: ${notes.join(' • ')}` : '✓ Storyboard updated.'
      );
    }
    setAiPrompt('');
    setAiBusy(false);
  };

  const toggleVoiceInput = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setAiFeedback('Browser voice dictation is not supported on this device.');
      return;
    }
    if (listening) {
      setListening(false);
      return;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rec = new (SpeechRec as any)();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (ev: { results?: { transcript?: string }[][] }) => {
      const transcript = ev.results?.[0]?.[0]?.transcript || '';
      setListening(false);
      if (transcript) {
        setAiPrompt(transcript);
        handleCoArchitectInstruction(transcript);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  const speakNarrative = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1.02;
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const stopSpeaking = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  };

  const handleRunStoryboardBriefing = async () => {
    setBriefingBusy(true);
    const mw = (eng.totalDesignContKw / 1000).toFixed(2);
    const preTax = formatMoney(eng.totals.sellingPreTax, project.currency, standards);
    const tco5 = formatMoney(eng.fiveYearTcoInr, project.currency, standards);
    const maxPodTonnes = Math.max(...eng.pods.map(p => p.grossRiggingKg / 1000), 0).toFixed(1);

    let text = `Executive Architectural Briefing for ${project.name}. Located in ${
      project.cityQuery
    } (${project.seismicZone}, elevation ${project.elevationM} meters), this ${mw} megawatt mixed AI deployment combines ${
      eng.dlcRacks.length
    } direct-liquid-cooled compute racks governed at ${eng.governingMaxInletTempC} degrees Celsius inlet with ${
      eng.acRacks.length
    } air-cooled ${project.airCoolingType} ancillary racks. Packaged into ${
      project.shellArchitecture === 'BnM_Hall'
        ? `a Brick-and-Mortar technical hall`
        : `${eng.pods.length} ${project.containerLengthMode} modular pods weighing up to ${maxPodTonnes} tonnes gross (${eng.civil.floorPressureKpa} kilopascals floor load)`
    }, the facility achieves ${eng.pueAnnualized} annualized PUE under ${
      project.uptimeTier
    } availability at ${preTax} pre-tax CapEx and ${tco5} five-year TCO.`;

    try {
      if (yantraVault.isVaultUnlocked()) {
        const res = await runAtlasCaaSCompletion({
          capability: 'storyboard_briefing',
          goal: routingGoal,
          systemPrompt:
            'You are a Principal Data Center Architect delivering a crisp, authoritative 3-sentence spoken executive storyboard briefing (65-90 words, plain prose, zero markdown).',
          userPrompt: `Summarize this engineered baseline: ${text}`
        });
        if (res.text && res.text.trim().length > 40) {
          text = res.text.trim().replace(/[*#_`]/g, '');
        }
      }
    } catch {
      // Deterministic executive narrative
    }

    onUpdateProject({
      storyboardBriefing: text,
      storyboardConfirmed: {
        site: true,
        compute: true,
        enclosure: true,
        resilience: true
      }
    });
    setBriefingBusy(false);
    speakNarrative(text);
  };

  const pin = projectIndiaCoords(project.lat, project.lon);
  const dlcShareCurrent =
    eng.totalDesignContKw > 0
      ? Math.round((eng.dlcDesignKw / eng.totalDesignContKw) * 100)
      : 0;
  const maxPodTonnes = eng.pods.length
    ? Math.max(...eng.pods.map(p => p.grossRiggingKg / 1000)).toFixed(1)
    : '0.0';
  const totalWetTonnes = (
    eng.activeRacks.reduce((acc, r) => acc + r.totalWeightKg, 0) / 1000
  ).toFixed(1);
  const vaultOpen = yantraVault.isVaultUnlocked();

  const nonItCount = [
    project.includeIntegratedBms,
    project.includeVesdaFire,
    project.includeLeakRope,
    project.includeCctvSecurity,
    project.includeK12Mantrap,
    project.includeMonsoonCanopy,
    project.includeZldRecovery,
    project.includeAcousticBarrier
  ].filter(Boolean).length;

  return (
    <div className="space-y-3.5 text-xs">
      {/* 1. COMPACT 12-MONTH ASHRAE THERMAL COOLING CALENDAR STRIP */}
      <div className="bg-white rounded-2xl card-shadow border border-slate-200 p-3.5 sm:p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-black uppercase tracking-wider navy-text">
              ASHRAE 12-Month Thermal Calendar — {project.cityQuery.split(',')[0]}
            </span>
            <span className="text-[11px] text-slate-500 ml-2">
              Peak {project.peakDryBulb}°C DB / {project.peakWetBulb}°C WB • Loop ≤{' '}
              {(eng.effectiveSupplyTempC - 3).toFixed(1)}°C
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[10px] font-bold">
            <span className="inline-flex items-center gap-1 text-emerald-700">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
              Free Cool ({eng.freeCoolMonths}m)
            </span>
            <span className="inline-flex items-center gap-1 text-amber-700">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" />
              Adiabatic ({eng.adiabaticMonths}m)
            </span>
            <span className="inline-flex items-center gap-1 coral-text">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#FF5539]" />
              Chiller ({eng.trimChillerMonths}m)
            </span>
          </div>
        </div>

        <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
          {eng.monthlyProfile.map(m => {
            const isFree = m.mode === 'FreeCooling';
            const isAdiab = m.mode === 'AdiabaticSpray';
            return (
              <div
                key={m.month}
                title={`${m.month}: ${m.dryBulbC}°C DB / ${m.wetBulbC}°C WB • ${m.monthlyWaterKl} kL`}
                className="text-center space-y-1"
              >
                <div className="text-[10px] font-bold text-slate-500">{m.month}</div>
                <div
                  className={`h-2.5 rounded-full ${
                    isFree ? 'bg-emerald-500' : isAdiab ? 'bg-amber-400' : 'bg-[#FF5539]'
                  }`}
                />
                <div
                  className={`py-0.5 px-1 rounded text-[9px] font-extrabold truncate ${
                    isFree
                      ? 'bg-emerald-50 text-emerald-800'
                      : isAdiab
                        ? 'bg-amber-50 text-amber-900'
                        : 'bg-orange-50 text-[#D93F24]'
                  }`}
                >
                  {m.dryBulbC}°
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. 2×2 DEEP-ENGINEERING GRAPHICAL STORYBOARD GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {/* TILE 1: OFFICIAL SURVEY OF INDIA MAP & MULTI-MATCH CITY DISAMBIGUATION */}
        <div
          onClick={() => setActivePopover(prev => (prev === 'site' ? null : 'site'))}
          className="relative bg-white rounded-2xl card-shadow border border-slate-200 hover:border-[#002870] p-4 cursor-pointer transition overflow-hidden min-h-[250px] flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2 z-10">
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                01 • Site, Altitude & Seismic Map
              </div>
              <div className="text-sm font-black navy-text truncate max-w-[230px]">
                {project.cityQuery}
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
              <CheckCircle2 className="w-3 h-3" />
              {project.seismicZone}
            </span>
          </div>

          {/* Official Survey of India Sovereign Boundary SVG (Complete J&K, Ladakh, Arunachal Pradesh, A&N, Lakshadweep) */}
          <div className="relative my-1 flex items-center justify-center h-[154px]">
            <svg viewBox="0 0 280 264" className="w-full h-full max-h-[154px]">
              <defs>
                <pattern id="soiGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#E2E8F0" strokeWidth="0.6" />
                </pattern>
              </defs>
              <rect x="0" y="0" width="280" height="264" rx="12" fill="#F8FAFC" />
              <rect x="0" y="0" width="280" height="264" rx="12" fill="url(#soiGrid)" />

              {/* Complete Sovereign India Mainland Outline (including full J&K, Gilgit-Baltistan, Ladakh, Aksai Chin, Sikkim, Arunachal Pradesh & Seven Sisters) */}
              <path
                d="M74,24 L82,14 L96,9 L112,13 L124,22 L134,34 L128,44 L118,46 L112,54 L120,62 L130,68 L138,76 L152,82 L166,86 L180,88 L188,82 L196,84 L204,88 L216,80 L232,72 L248,70 L260,78 L254,90 L244,96 L236,108 L234,124 L226,128 L220,118 L212,124 L206,114 L202,104 L192,102 L188,114 L182,124 L172,132 L162,144 L152,158 L142,168 L132,182 L126,198 L120,214 L112,232 L103,244 L96,238 L88,220 L80,198 L72,174 L66,154 L60,136 L52,126 L40,126 L28,118 L32,108 L44,104 L34,96 L42,88 L56,82 L68,70 L78,56 L72,42 Z"
                fill="#E2E8F0"
                stroke="#64748B"
                strokeWidth="1.35"
                strokeLinejoin="round"
              />
              {/* Lakshadweep Islands */}
              <circle cx="58" cy="220" r="1.4" fill="#64748B" />
              <circle cx="62" cy="226" r="1.2" fill="#64748B" />
              <circle cx="59" cy="233" r="1.3" fill="#64748B" />
              {/* Andaman & Nicobar Islands */}
              <path
                d="M214,198 L216,208 M216,214 L218,220 M219,230 L222,240"
                stroke="#64748B"
                strokeWidth="2.2"
                strokeLinecap="round"
              />

              {/* Live Seismic & Site Pin */}
              <circle cx={pin.x} cy={pin.y} r="20" fill="#FF5539" fillOpacity="0.14" />
              <circle cx={pin.x} cy={pin.y} r="10" fill="#FF5539" fillOpacity="0.28" />
              <circle cx={pin.x} cy={pin.y} r="4.2" fill="#FF5539" stroke="#FFFFFF" strokeWidth="1.6" />
            </svg>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1.5 z-10 text-[11px]">
            <span className="px-2 py-0.5 rounded-lg bg-slate-100 font-bold text-slate-700">
              {project.peakDryBulb}°C DB / {project.peakWetBulb}°C WB
            </span>
            <span className="px-2 py-0.5 rounded-lg bg-slate-100 font-bold text-slate-700">
              Elev {project.elevationM}m • DG Derate {eng.dgDerateFactor}×
            </span>
          </div>

          {/* Tile 1 Popover with Multi-Match City Disambiguation */}
          {activePopover === 'site' && (
            <div
              onClick={e => e.stopPropagation()}
              className="absolute inset-2 z-20 bg-white/98 backdrop-blur rounded-xl border border-slate-300 shadow-xl p-3 flex flex-col justify-between space-y-2 overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-1">
                <span className="font-black navy-text flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 coral-text" />
                  Site, Client & City Disambiguation
                </span>
                <button
                  type="button"
                  onClick={() => setActivePopover(null)}
                  className="p-0.5 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={project.name}
                  onChange={e => onUpdateProject({ name: e.target.value })}
                  placeholder="Deal Name..."
                  className="border border-slate-300 rounded-lg px-2 py-1 text-[11px] font-bold"
                />
                <input
                  type="text"
                  value={project.client}
                  onChange={e => onUpdateProject({ client: e.target.value })}
                  placeholder="Client / Authority..."
                  className="border border-slate-300 rounded-lg px-2 py-1 text-[11px]"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={citySearch}
                  onChange={e => setCitySearch(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleOpenMeteoLookup()}
                  placeholder="Enter city (e.g. Dharamshala, Guwahati)..."
                  className="flex-1 border border-slate-300 rounded-lg px-2.5 py-1 text-[11px]"
                />
                <button
                  type="button"
                  disabled={searchingCity}
                  onClick={handleOpenMeteoLookup}
                  className="px-2.5 py-1 rounded-lg navy-bg text-white font-bold inline-flex items-center gap-1"
                >
                  <Search className="w-3 h-3" />
                  <span>{searchingCity ? '...' : 'Find'}</span>
                </button>
              </div>

              {/* Explicit Disambiguation List when multiple cities match */}
              {cityCandidates.length > 0 && (
                <div className="p-2 rounded-lg bg-amber-50 border border-amber-300 space-y-1">
                  <div className="text-[10px] font-black text-amber-950">
                    Multiple matches found — confirm exact location:
                  </div>
                  {cityCandidates.map(cand => (
                    <button
                      key={cand.id}
                      type="button"
                      onClick={() => applyGeoCandidate(cand)}
                      className="w-full text-left px-2 py-1 rounded bg-white hover:bg-blue-50 border border-amber-200 text-[10px] font-bold text-slate-800 flex justify-between"
                    >
                      <span>
                        {cand.name}
                        {cand.admin1 ? `, ${cand.admin1}` : ''} ({cand.country})
                      </span>
                      <span className="text-slate-500">
                        {Math.round(cand.elevation || 0)}m
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-1">
                {INDIA_CITY_PRESETS.map(c => {
                  const short = c.label.split(',')[0];
                  const active = project.cityQuery.startsWith(short);
                  return (
                    <button
                      key={c.label}
                      type="button"
                      onClick={() => applyCityPreset(c)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition ${
                        active
                          ? 'coral-bg text-white border-transparent'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {short}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* TILE 2: MIXED DLC + AIR-COOLED RACK PHYSICS, MAX INLET °C & WET WEIGHT */}
        <div
          onClick={() => setActivePopover(prev => (prev === 'compute' ? null : 'compute'))}
          className="relative bg-white rounded-2xl card-shadow border border-slate-200 hover:border-[#002870] p-4 cursor-pointer transition overflow-hidden min-h-[250px] flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                02 • Mixed DLC + AC Workload & Weights
              </div>
              <div className="text-sm font-black navy-text">
                {(eng.totalDesignContKw / 1000).toFixed(2)} MW ({dlcShareCurrent}% DLC /{' '}
                {100 - dlcShareCurrent}% {project.airCoolingType})
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-cyan-50 text-cyan-900 border border-cyan-200 text-[10px] font-bold">
              Max Inlet ≤ {eng.governingMaxInletTempC}°C
            </span>
          </div>

          {/* Mixed DLC + AC Rack Visual Graphic */}
          <div className="my-1 flex items-center justify-around gap-2 py-2.5 px-2 rounded-xl bg-slate-50/90 border border-slate-100">
            <div className="flex items-center gap-2">
              <svg viewBox="0 0 88 76" className="w-14 h-12 flex-shrink-0">
                <path d="M8,66 L78,66" stroke="#06B6D4" strokeWidth="2.5" strokeLinecap="round" />
                <path d="M8,71 L78,71" stroke="#FF5539" strokeWidth="2" strokeDasharray="3 2" strokeLinecap="round" />
                {[0, 1, 2, 3].map(i => (
                  <g key={i} transform={`translate(${10 + i * 18}, 10)`}>
                    <rect x="0" y="0" width="14" height="50" rx="2" fill="#002870" />
                    <rect x="2" y="6" width="10" height="4" rx="1" fill="#22D3EE" />
                    <rect x="2" y="15" width="10" height="4" rx="1" fill="#22D3EE" />
                    <rect x="2" y="24" width="10" height="4" rx="1" fill="#38BDF8" />
                    <line x1="7" y1="50" x2="7" y2="66" stroke="#06B6D4" strokeWidth="1.8" />
                  </g>
                ))}
              </svg>
              <div>
                <div className="text-sm font-black navy-text">{eng.dlcRacks.length}× DLC Racks</div>
                <div className="text-[10px] text-cyan-800 font-bold">
                  {(eng.dlcDesignKw / 1000).toFixed(2)} MW • {Math.round(eng.totalFlowLpm).toLocaleString()} LPM
                </div>
              </div>
            </div>

            <span className="h-10 w-px bg-slate-200" />

            <div className="flex items-center gap-2">
              <svg viewBox="0 0 52 76" className="w-10 h-12 flex-shrink-0">
                {[0, 1].map(i => (
                  <g key={i} transform={`translate(${6 + i * 20}, 14)`}>
                    <rect x="0" y="0" width="15" height="46" rx="2" fill="#475569" />
                    <rect x="2.5" y="6" width="10" height="3" fill="#CBD5E1" />
                    <rect x="2.5" y="15" width="10" height="3" fill="#CBD5E1" />
                    <rect x="2.5" y="24" width="10" height="3" fill="#FBBF24" />
                  </g>
                ))}
              </svg>
              <div>
                <div className="text-sm font-black text-slate-800">
                  {eng.acRacks.length}× AC ({project.airCoolingType})
                </div>
                <div className="text-[10px] text-slate-500 font-bold">
                  {(eng.acDesignKw / 1000).toFixed(2)} MW Air • Ancillary
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 font-bold text-slate-700">
              <Scale className="w-3 h-3 coral-text" />
              Wet Racks: {totalWetTonnes}T • Max Pod: {maxPodTonnes}T ({eng.civil.floorPressureKpa} kPa)
            </span>
            <span className="text-slate-500 font-bold">Tap for per-SKU mix</span>
          </div>

          {/* Tile 2 Mixed Rack Popover (Direct per-SKU DLC & AC quantities + Max Inlet °C + RDHX/In-Row/PAC) */}
          {activePopover === 'compute' && (
            <div
              onClick={e => e.stopPropagation()}
              className="absolute inset-2 z-20 bg-white/98 backdrop-blur rounded-xl border border-slate-300 shadow-xl p-3 flex flex-col justify-between space-y-2 overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-1">
                <span className="font-black navy-text">Mixed DLC + AC Rack Schedule & Thermal Limits</span>
                <button
                  type="button"
                  onClick={() => setActivePopover(null)}
                  className="p-0.5 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-1.5 max-h-[115px] overflow-y-auto pr-1">
                {[...dlcCatalog.slice(0, 3), ...acCatalog.slice(0, 2)].map(sku => {
                  const qty = project.rackQuantities?.[sku.id] || 0;
                  const isDlc = sku.coolingType === 'DLC' || sku.liquidSplitPct >= 50;
                  return (
                    <div
                      key={sku.id}
                      className="flex items-center justify-between gap-2 p-1.5 rounded-lg bg-slate-50 border border-slate-200"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate text-[11px]">
                          {sku.name}
                        </div>
                        <div className="text-[9px] text-slate-500">
                          {isDlc ? `DLC ${sku.peakKw}kW • ≤${sku.maxInletTempC}°C` : `AC ${sku.peakKw}kW`} • {sku.weightKg} kg
                        </div>
                      </div>
                      <input
                        type="number"
                        min={0}
                        max={500}
                        value={qty}
                        onChange={e => updateSkuQty(sku.id, Number(e.target.value))}
                        className="w-16 border border-slate-300 rounded px-1.5 py-0.5 text-right font-black navy-text bg-white"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100 text-[10px]">
                <div>
                  <span className="font-bold text-slate-500 block mb-0.5">AC Cooling Mode</span>
                  <div className="flex gap-1">
                    {(['RDHX', 'In-Row', 'PAC'] as const).map(m => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => markConfirmed('compute', { airCoolingType: m })}
                        className={`px-1.5 py-0.5 rounded font-bold border ${
                          project.airCoolingType === m
                            ? 'coral-bg text-white border-transparent'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="font-bold text-slate-500 block mb-0.5">Target Supply (°C)</span>
                  <input
                    type="number"
                    min={18}
                    max={45}
                    value={project.targetSupplyTempC || eng.effectiveSupplyTempC}
                    onChange={e =>
                      markConfirmed('compute', { targetSupplyTempC: Number(e.target.value) })
                    }
                    className="w-full border border-slate-300 rounded px-2 py-0.5 font-bold bg-white"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* TILE 3: ELABORATE ENCLOSURE ARCHITECTURE (ISO 20/40 / CUSTOM BESPOKE / ALL-IN-ONE / BNM HALL) */}
        <div
          onClick={() => setActivePopover(prev => (prev === 'enclosure' ? null : 'enclosure'))}
          className={`relative rounded-2xl p-4 cursor-pointer transition overflow-hidden min-h-[235px] flex flex-col justify-between ${
            enclosureConfirmed
              ? 'bg-orange-50/35 card-shadow border border-orange-200 hover:border-[#FF5539]'
              : 'bg-slate-100/80 border-2 border-dashed border-slate-300 hover:border-[#FF5539]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                03 • Enclosure: ISO / Custom / BnM
              </div>
              <div className="text-sm font-black navy-text">
                {project.shellArchitecture === 'BnM_Hall'
                  ? `BnM Hall (${project.bnmHallLengthM}×${project.bnmHallWidthM}m, Floor ${project.bnmFloorLevel})`
                  : `${eng.pods.length}× ${project.containerLengthMode} Pods (${(project.containerWidthMm / 1000).toFixed(1)}m W)`}
              </div>
            </div>

            <span className="px-2 py-0.5 rounded-full bg-white text-slate-800 border border-orange-200 text-[10px] font-bold">
              {eng.totalItWhiteSpaceSqm} m² White-Space
            </span>
          </div>

          <div className="my-1 flex items-center justify-center h-[112px]">
            <svg
              viewBox="0 0 260 115"
              className={`w-full h-full max-h-[112px] transition ${
                enclosureConfirmed ? 'opacity-100' : 'opacity-55 grayscale'
              }`}
            >
              {project.shellArchitecture === 'BnM_Hall' ? (
                <g>
                  <polygon points="130,10 242,46 130,96 18,46" fill="#FFF3F0" stroke="#002870" strokeWidth="1.8" />
                  <polygon points="18,46 130,96 130,108 18,58" fill="#CBD5E1" stroke="#002870" strokeWidth="1.4" />
                  <polygon points="242,46 130,96 130,108 242,58" fill="#94A3B8" stroke="#002870" strokeWidth="1.4" />
                </g>
              ) : (
                <g>
                  {Array.from({ length: Math.min(8, Math.max(2, eng.pods.length)) }).map((_, idx) => {
                    const row = Math.floor(idx / 4);
                    const col = idx % 4;
                    const bx = 26 + col * 52 + row * 12;
                    const by = 20 + row * 42;
                    return (
                      <g key={idx} transform={`translate(${bx}, ${by})`}>
                        <rect x="0" y="6" width="42" height="22" rx="2.5" fill="#FFFFFF" stroke="#002870" strokeWidth="1.6" />
                        <rect x="4" y="11" width="34" height="4" fill="#FF5539" fillOpacity="0.8" />
                        <circle cx="6" cy="30" r="2" fill="#475569" />
                        <circle cx="36" cy="30" r="2" fill="#475569" />
                      </g>
                    );
                  })}
                </g>
              )}
            </svg>
          </div>

          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-slate-700">
              {project.raisedFloorEnabled ? `${project.raisedFloorHeightMm}mm Raised Floor` : 'Slab-on-Grade'} • {eng.civil.foundationType.split(' ')[0]}
            </span>
            <span className="font-bold coral-text">
              {enclosureConfirmed ? 'Confirmed ✓' : 'Tap to Configure'}
            </span>
          </div>

          {activePopover === 'enclosure' && (
            <div
              onClick={e => e.stopPropagation()}
              className="absolute inset-2 z-20 bg-white/98 backdrop-blur rounded-xl border border-slate-300 shadow-xl p-3 flex flex-col justify-between space-y-2 overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-1">
                <span className="font-black navy-text">Enclosure Mode (ISO / Custom / BnM)</span>
                <button
                  type="button"
                  onClick={() => setActivePopover(null)}
                  className="p-0.5 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                {(
                  [
                    ['Container', 'CustomOptimum', 'Custom Wide-Body Pod'],
                    ['Container', 'ISO40', 'ISO 40ft Standard'],
                    ['Container', 'ISO20', 'ISO 20ft Compact'],
                    ['BnM_Hall', 'CustomOptimum', 'Brick & Mortar Hall']
                  ] as const
                ).map(([arch, mode, lbl]) => {
                  const active =
                    project.shellArchitecture === arch &&
                    (arch === 'BnM_Hall' || project.containerLengthMode === mode);
                  return (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() =>
                        markConfirmed('enclosure', {
                          shellArchitecture: arch,
                          containerLengthMode: mode
                        })
                      }
                      className={`px-2.5 py-2 rounded-lg border font-bold text-left flex items-center justify-between ${
                        active
                          ? 'coral-bg text-white border-transparent'
                          : 'bg-slate-50 border-slate-200 text-slate-800'
                      }`}
                    >
                      <span>{lbl}</span>
                      {active && <Check className="w-3.5 h-3.5" />}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 text-[10px]">
                <span className="font-bold text-slate-600">Flooring:</span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => markConfirmed('enclosure', { raisedFloorEnabled: false })}
                    className={`px-2 py-1 rounded font-bold border ${
                      !project.raisedFloorEnabled ? 'navy-bg text-white' : 'bg-slate-50 text-slate-700'
                    }`}
                  >
                    Direct Slab
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      markConfirmed('enclosure', {
                        raisedFloorEnabled: true,
                        raisedFloorHeightMm: 700,
                        raisedFloorSubFrameForHeavyRacks: true
                      })
                    }
                    className={`px-2 py-1 rounded font-bold border ${
                      project.raisedFloorEnabled ? 'navy-bg text-white' : 'bg-slate-50 text-slate-700'
                    }`}
                  >
                    700mm + Heavy Sub-Frames
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* TILE 4: TIER RESILIENCE, CUSTOMER NON-IT SCOPE & COMMERCIALS */}
        <div
          onClick={() => setActivePopover(prev => (prev === 'resilience' ? null : 'resilience'))}
          className={`relative rounded-2xl p-4 cursor-pointer transition overflow-hidden min-h-[235px] flex flex-col justify-between ${
            resilienceConfirmed
              ? 'bg-white card-shadow border border-slate-200 hover:border-[#002870]'
              : 'bg-slate-100/85 border-2 border-dashed border-slate-300 hover:border-[#FF5539]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                04 • Tier, Non-IT Scope & Commercials
              </div>
              <div className="text-sm font-black navy-text">
                {project.uptimeTier} • {nonItCount} Non-IT Systems •{' '}
                {project.includeAmcContract ? `${project.amcYears}y AMC` : 'CapEx Only'}
              </div>
            </div>

            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
              <Shield className="w-3 h-3" />
              {project.uptimeTier}
            </span>
          </div>

          <div className="my-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="grid grid-cols-3 gap-1.5 text-center">
              <div className="p-1.5 rounded-lg bg-white border border-slate-200">
                <div className="text-[9px] font-bold uppercase text-slate-400">K-13 Trafo</div>
                <div className="font-black navy-text">
                  {eng.trafoCalc.activeN}+{eng.trafoCalc.redundantR}
                </div>
              </div>
              <div className="p-1.5 rounded-lg bg-white border border-slate-200">
                <div className="text-[9px] font-bold uppercase text-slate-400">
                  {project.batteryChemistry} UPS
                </div>
                <div className="font-black navy-text">
                  {eng.upsCalc.activeN}+{eng.upsCalc.redundantR}
                </div>
              </div>
              <div className="p-1.5 rounded-lg bg-white border border-slate-200">
                <div className="text-[9px] font-bold uppercase text-slate-400">CPCB IV+ DG</div>
                <div className="font-black coral-text">
                  {eng.dgCalc.activeN}+{eng.dgCalc.redundantR}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-1 text-[9px] font-bold">
              {project.includeIntegratedBms && <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-900">BMS/DCIM</span>}
              {project.includeVesdaFire && <span className="px-1.5 py-0.5 rounded bg-orange-50 text-orange-900">VESDA+Novec</span>}
              {project.includeLeakRope && <span className="px-1.5 py-0.5 rounded bg-cyan-50 text-cyan-900">Leak Rope</span>}
              {project.includeK12Mantrap && <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-800">K12 Security</span>}
              {project.includeZldRecovery && <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-900">ZLD Water</span>}
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-slate-600">
              Water: {project.waterAvailability} • {project.dgAutonomyHours}h HSD
            </span>
            <span className="font-bold coral-text">Tap to edit Tier & Non-IT</span>
          </div>

          {activePopover === 'resilience' && (
            <div
              onClick={e => e.stopPropagation()}
              className="absolute inset-2 z-20 bg-white/98 backdrop-blur rounded-xl border border-slate-300 shadow-xl p-3 flex flex-col justify-between space-y-2 overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-1">
                <span className="font-black navy-text">Tier & Customer Non-IT Mandate</span>
                <button
                  type="button"
                  onClick={() => setActivePopover(null)}
                  className="p-0.5 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1">
                {(['Tier II', 'Tier III', 'Tier IV'] as UptimeTier[]).map(t => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => markConfirmed('resilience', { uptimeTier: t })}
                    className={`py-1 rounded-lg font-black text-[11px] border ${
                      project.uptimeTier === t
                        ? 'coral-bg text-white border-transparent'
                        : 'bg-slate-50 border-slate-200 text-slate-800'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-1 text-[10px]">
                {(
                  [
                    ['includeIntegratedBms', 'BMS / DCIM'],
                    ['includeVesdaFire', 'VESDA + Novec'],
                    ['includeLeakRope', 'Sub-Floor Leak Rope'],
                    ['includeK12Mantrap', 'K12 Security / CCTV'],
                    ['includeMonsoonCanopy', 'Monsoon Canopy'],
                    ['includeZldRecovery', 'ZLD Water Recovery']
                  ] as const
                ).map(([field, label]) => {
                  const checked = Boolean(project[field]);
                  return (
                    <label
                      key={field}
                      className="flex items-center gap-1.5 px-2 py-1 rounded bg-slate-50 border border-slate-200 cursor-pointer font-bold text-slate-700"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={e =>
                          markConfirmed('resilience', { [field]: e.target.checked })
                        }
                      />
                      <span className="truncate">{label}</span>
                    </label>
                  );
                })}
              </div>

              <div className="flex justify-end pt-1 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    markConfirmed('resilience');
                    setActivePopover(null);
                  }}
                  className="px-3 py-1 rounded-lg coral-bg text-white font-black text-[11px]"
                >
                  Confirm ✓
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. INTERACTIVE AI CO-ARCHITECT BAR & VOICE/TEXT STORYBOARD BRIEFING */}
      <div className="bg-white rounded-2xl card-shadow border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 coral-text" />
            <span className="font-black navy-text">
              AI Principal Consultant & Spoken Storyboard Briefing
            </span>
          </div>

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
          <div className="relative flex-1">
            <input
              type="text"
              value={aiPrompt}
              onChange={e => setAiPrompt(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleCoArchitectInstruction()}
              placeholder='Instruct Consultant (e.g. "Dharamshala, RDHX for AC racks, 32C inlet, Custom Wide-Body, Tier III")...'
              className="w-full border border-slate-300 rounded-xl pl-3.5 pr-9 py-2 bg-slate-50 focus:bg-white font-medium"
            />
            <button
              type="button"
              onClick={toggleVoiceInput}
              className={`absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg ${
                listening ? 'coral-bg text-white animate-pulse' : 'text-slate-400 hover:text-slate-700'
              }`}
              title="Speak requirement"
            >
              {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            </button>
          </div>

          <button
            type="button"
            disabled={aiBusy}
            onClick={() => handleCoArchitectInstruction()}
            className="px-4 py-2 rounded-xl navy-bg text-white font-bold whitespace-nowrap disabled:opacity-50"
          >
            {aiBusy ? 'Updating...' : 'Apply'}
          </button>

          <button
            type="button"
            disabled={briefingBusy}
            onClick={speaking ? stopSpeaking : handleRunStoryboardBriefing}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl coral-bg text-white font-black whitespace-nowrap shadow-sm"
          >
            {speaking ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop Voice</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{briefingBusy ? 'Synthesizing...' : 'Run Storyboard Briefing'}</span>
              </>
            )}
          </button>
        </div>

        {aiFeedback && (
          <div className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl">
            {aiFeedback}
          </div>
        )}

        {project.storyboardBriefing && (
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider coral-text">
                Executive Storyboard Narrative
              </span>
              <button
                type="button"
                onClick={() =>
                  speaking ? stopSpeaking() : speakNarrative(project.storyboardBriefing || '')
                }
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-slate-300 bg-white text-[10px] font-bold text-slate-700"
              >
                <Volume2 className="w-3 h-3 coral-text" />
                <span>{speaking ? 'Stop' : 'Replay Voice'}</span>
              </button>
            </div>
            <p className="text-slate-800 leading-relaxed font-medium">
              {project.storyboardBriefing}
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onGenerateFirstDraft}
                className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-black"
              >
                ✓ Agree & Convene 7-SME Design Board →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
