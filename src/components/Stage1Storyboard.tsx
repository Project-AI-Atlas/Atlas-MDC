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
  Search,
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

const INDIA_CITY_PRESETS: CityPreset[] = [
  { label: 'Navi Mumbai, Maharashtra (India)', lat: 19.03, lon: 73.03, elev: 14, zone: 'Zone III', zFactor: 0.16, db: 38.2, wb: 27.4, rh: 78 },
  { label: 'Mumbai, Maharashtra (India)', lat: 19.08, lon: 72.88, elev: 11, zone: 'Zone III', zFactor: 0.16, db: 37.5, wb: 27.6, rh: 80 },
  { label: 'Hyderabad, Telangana (India)', lat: 17.39, lon: 78.49, elev: 542, zone: 'Zone II', zFactor: 0.10, db: 41.4, wb: 24.2, rh: 48 },
  { label: 'Bengaluru, Karnataka (India)', lat: 12.97, lon: 77.59, elev: 920, zone: 'Zone II', zFactor: 0.10, db: 35.6, wb: 21.8, rh: 54 },
  { label: 'Chennai, Tamil Nadu (India)', lat: 13.08, lon: 80.27, elev: 7, zone: 'Zone III', zFactor: 0.16, db: 39.8, wb: 28.1, rh: 76 },
  { label: 'Pune, Maharashtra (India)', lat: 18.52, lon: 73.86, elev: 560, zone: 'Zone III', zFactor: 0.16, db: 39.2, wb: 23.1, rh: 50 },
  { label: 'New Delhi / NCR (India)', lat: 28.61, lon: 77.21, elev: 216, zone: 'Zone IV', zFactor: 0.24, db: 44.5, wb: 26.8, rh: 45 },
  { label: 'Ahmedabad, Gujarat (India)', lat: 23.02, lon: 72.57, elev: 53, zone: 'Zone III', zFactor: 0.16, db: 44.2, wb: 26.2, rh: 42 },
  { label: 'Guwahati, Assam (India)', lat: 26.14, lon: 91.74, elev: 55, zone: 'Zone V', zFactor: 0.36, db: 36.4, wb: 27.2, rh: 82 },
  { label: 'Dharamsala, Himachal Pradesh (India)', lat: 32.22, lon: 76.32, elev: 1457, zone: 'Zone V', zFactor: 0.36, db: 31.2, wb: 21.5, rh: 58 }
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function synthesizeMonthlyClimate(peakDb: number, peakWb: number, lat: number): MonthlyClimatePoint[] {
  // Seasonal curve peaking in Apr-May (pre-monsoon) for Indian latitudes
  const seasonalOffsets = [-9.5, -7.2, -3.4, -0.6, 0, -2.8, -4.6, -5.0, -4.2, -3.5, -6.4, -8.8];
  const wbOffsets = [-7.0, -5.5, -3.0, -1.0, 0, +0.4, +0.2, 0, -0.6, -2.0, -4.8, -6.5];
  const latCool = lat > 27 ? 1.15 : 1.0;
  return MONTHS.map((m, idx) => {
    const db = Number(Math.max(8, peakDb + seasonalOffsets[idx] * latCool).toFixed(1));
    const wb = Number(Math.min(db - 2.2, Math.max(5, peakWb + wbOffsets[idx])).toFixed(1));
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

function projectIndiaCoords(lat: number, lon: number): { x: number; y: number; inIndia: boolean } {
  const inIndia = lat >= 6.5 && lat <= 37.5 && lon >= 67.5 && lon <= 98.0;
  const clampedLon = Math.max(68, Math.min(97.5, lon));
  const clampedLat = Math.max(7.5, Math.min(37.0, lat));
  const x = 36 + ((clampedLon - 68.0) / 29.5) * 210;
  const y = 12 + ((37.0 - clampedLat) / 29.5) * 216;
  return { x, y, inIndia };
}

function scaleRackQuantitiesForTarget(
  skus: RackSku[],
  targetMw: number,
  dlcSharePct: number
): Record<string, number> {
  const dlcSku =
    skus.find(s => s.coolingType === 'DLC' || s.liquidSplitPct >= 50) || skus[0];
  const acSku =
    skus.find(s => s.coolingType === 'AC' && s.liquidSplitPct === 0) || skus[skus.length - 1] || skus[0];

  const totalKw = Math.max(250, targetMw * 1000);
  const dlcTargetKw = totalKw * (dlcSharePct / 100);
  const acTargetKw = totalKw - dlcTargetKw;

  const next: Record<string, number> = {};
  skus.forEach(s => {
    next[s.id] = 0;
  });

  if (dlcSku && dlcTargetKw > 0) {
    const unitContKw = Math.max(10, dlcSku.peakKw * (dlcSku.continuousFactor || 0.85));
    next[dlcSku.id] = Math.max(1, Math.round(dlcTargetKw / unitContKw));
  }
  if (acSku && acTargetKw > 0) {
    const unitContKw = Math.max(5, acSku.peakKw * (acSku.continuousFactor || 0.8));
    next[acSku.id] = (next[acSku.id] || 0) + Math.max(1, Math.round(acTargetKw / unitContKw));
  }
  return next;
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
    setActivePopover(null);
  };

  const handleOpenMeteoLookup = async () => {
    const q = citySearch.trim();
    if (!q) return;
    setSearchingCity(true);
    try {
      const geoRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1&language=en&format=json`
      );
      const geoData = await geoRes.json();
      const hit = geoData?.results?.[0];
      if (!hit) throw new Error('City not found');
      const lat = Number(hit.latitude);
      const lon = Number(hit.longitude);
      const elev = Math.round(Number(hit.elevation || 50));
      const sz = inferSeismicZoneFromCoords(lat, lon);
      const estDb = Number(Math.max(26, Math.min(46, 43 - Math.abs(lat - 22) * 0.45 - elev * 0.005)).toFixed(1));
      const estWb = Number(Math.min(estDb - 3.5, Math.max(16, 27.5 - elev * 0.004)).toFixed(1));
      const label = `${hit.name}${hit.admin1 ? `, ${hit.admin1}` : ''} (${hit.country || 'Global'})`;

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
      setActivePopover(null);
    } catch {
      setAiFeedback(`Could not resolve "${q}" online — select a preset or try another city name.`);
    } finally {
      setSearchingCity(false);
    }
  };

  const applyComputeMix = (targetMw: number, dlcPct: number) => {
    const nextQ = scaleRackQuantitiesForTarget(skus, targetMw, dlcPct);
    const hasDlc = dlcPct > 0;
    markConfirmed('compute', {
      targetItMw: targetMw,
      rackQuantities: nextQ,
      includeLiquidLoop: hasDlc,
      includePumpSkids: hasDlc,
      includeWaterTanks: hasDlc,
      includeGlycolDosing: hasDlc,
      includeRoomDehum: true
    });
  };

  // Deterministic + AI Co-Architect Parser so voice/text instructions ALWAYS apply immediately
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

    // 1. Fast deterministic extraction for instant zero-latency responsiveness
    const mwMatch = low.match(/(\d+(?:\.\d+)?)\s*mw/);
    let targetMw = mwMatch ? Number(mwMatch[1]) : eng.totalDesignContKw / 1000;

    let dlcShare =
      eng.totalDesignContKw > 0
        ? Math.round((eng.dlcDesignKw / eng.totalDesignContKw) * 100)
        : 85;
    const dlcPctMatch = low.match(/(\d+)\s*%\s*(?:dlc|liquid)/);
    if (dlcPctMatch) dlcShare = Math.min(100, Math.max(0, Number(dlcPctMatch[1])));
    else if (low.includes('100% air') || low.includes('air cooled only')) dlcShare = 0;
    else if (low.includes('pure dlc') || low.includes('100% dlc')) dlcShare = 100;

    if (mwMatch || dlcPctMatch || low.includes('dlc') || low.includes('rack')) {
      patch.targetItMw = targetMw;
      patch.rackQuantities = scaleRackQuantitiesForTarget(skus, targetMw, dlcShare);
      nextConf.compute = true;
      notes.push(`${targetMw} MW (${dlcShare}% DLC)`);
    }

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

    if (low.includes('brick') || low.includes('bnm') || low.includes('building') || low.includes('hall')) {
      patch.shellArchitecture = 'BnM_Hall';
      nextConf.enclosure = true;
      notes.push('Brick & Mortar Hall');
    } else if (low.includes('container') || low.includes('pod') || low.includes('modular')) {
      patch.shellArchitecture = 'Container';
      nextConf.enclosure = true;
      notes.push('Modular Corten-A Pods');
    }

    if (low.includes('tier iv') || low.includes('tier 4') || low.includes('2n')) {
      patch.uptimeTier = 'Tier IV';
      nextConf.resilience = true;
      notes.push('Tier IV (2N)');
    } else if (low.includes('tier iii') || low.includes('tier 3')) {
      patch.uptimeTier = 'Tier III';
      nextConf.resilience = true;
      notes.push('Tier III (N+1)');
    } else if (low.includes('tier ii') || low.includes('tier 2')) {
      patch.uptimeTier = 'Tier II';
      nextConf.resilience = true;
      notes.push('Tier II');
    }

    if (low.includes('zero water') || low.includes('dry cool')) {
      patch.waterAvailability = 'Zero';
      nextConf.resilience = true;
      notes.push('Zero-Water Dry Cooling');
    }
    const amcMatch = low.match(/(\d+)\s*(?:-|\s)?(?:yr|year)\s*amc/);
    if (amcMatch) {
      patch.includeAmcContract = true;
      patch.amcYears = Number(amcMatch[1]);
      nextConf.resilience = true;
      notes.push(`${amcMatch[1]}-Yr AMC`);
    } else if (low.includes('no amc') || low.includes('capex only')) {
      patch.includeAmcContract = false;
      nextConf.resilience = true;
      notes.push('CapEx Supply Only');
    }

    // 2. If Vault is unlocked, also let the routed AI model refine nuanced instructions & return a concise confirmation
    try {
      if (yantraVault.isVaultUnlocked()) {
        const res = await runAtlasCaaSCompletion({
          capability: 'storyboard_architect',
          goal: routingGoal,
          systemPrompt:
            'You are the MDC Studio AI Co-Architect. Extract data center design changes from the user message and return STRICT JSON ONLY: {"targetMw"?:number,"dlcPct"?:number,"shellArchitecture"?:"Container"|"BnM_Hall","uptimeTier"?:"Tier II"|"Tier III"|"Tier IV","waterAvailability"?:"Abundant"|"Constrained"|"Zero","amcYears"?:number,"includeAmcContract"?:boolean,"client"?:string,"name"?:string,"summary":string}',
          userPrompt: `Current Deal: ${project.name}, City: ${project.cityQuery}, Load: ${(eng.totalDesignContKw / 1000).toFixed(2)} MW, Tier: ${project.uptimeTier}, Shell: ${project.shellArchitecture}. User instruction: "${prompt}"`
        });
        const m = res.text.match(/\{[\s\S]*\}/);
        if (m) {
          const parsed = JSON.parse(m[0]) as Record<string, unknown>;
          if (typeof parsed.targetMw === 'number' && parsed.targetMw > 0) {
            const pct = typeof parsed.dlcPct === 'number' ? parsed.dlcPct : dlcShare;
            patch.targetItMw = parsed.targetMw;
            patch.rackQuantities = scaleRackQuantitiesForTarget(skus, parsed.targetMw, pct);
            nextConf.compute = true;
          }
          if (parsed.shellArchitecture === 'Container' || parsed.shellArchitecture === 'BnM_Hall') {
            patch.shellArchitecture = parsed.shellArchitecture;
            nextConf.enclosure = true;
          }
          if (
            parsed.uptimeTier === 'Tier II' ||
            parsed.uptimeTier === 'Tier III' ||
            parsed.uptimeTier === 'Tier IV'
          ) {
            patch.uptimeTier = parsed.uptimeTier;
            nextConf.resilience = true;
          }
          if (
            parsed.waterAvailability === 'Abundant' ||
            parsed.waterAvailability === 'Constrained' ||
            parsed.waterAvailability === 'Zero'
          ) {
            patch.waterAvailability = parsed.waterAvailability;
          }
          if (typeof parsed.amcYears === 'number') {
            patch.amcYears = parsed.amcYears;
            patch.includeAmcContract = parsed.amcYears > 0;
            nextConf.resilience = true;
          }
          if (typeof parsed.client === 'string' && parsed.client.trim()) {
            patch.client = parsed.client.trim();
          }
          if (typeof parsed.name === 'string' && parsed.name.trim()) {
            patch.name = parsed.name.trim();
          }
          if (typeof parsed.summary === 'string' && parsed.summary.trim()) {
            setAiFeedback(`✓ ${parsed.summary.trim()}`);
          }
        }
      }
    } catch {
      // Deterministic patch still applies cleanly
    }

    patch.storyboardConfirmed = nextConf;
    onUpdateProject(patch);
    if (!aiFeedback) {
      setAiFeedback(
        notes.length > 0
          ? `✓ Applied: ${notes.join(' • ')}`
          : '✓ Storyboard baseline updated.'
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

    let text = `Executive Architectural Briefing for ${project.name}. Situated in ${
      project.cityQuery
    } under ${project.seismicZone}, this ${mw} megawatt AI infrastructure pairs ${
      eng.dlcRacks.length
    } direct-liquid-cooled racks at a ${eng.governingMaxInletTempC} degree Celsius inlet ceiling with ${
      eng.acRacks.length
    } air-cooled support racks inside ${
      project.shellArchitecture === 'BnM_Hall'
        ? `a ${project.bnmHallLengthM} by ${project.bnmHallWidthM} meter technical hall`
        : `${eng.pods.length} factory-integrated Corten-A modular pods`
    }. Leveraging ${eng.freeCoolMonths} free-cooling months and ${
      eng.adiabaticMonths
    } adiabatic months, the design achieves a ${eng.pueAnnualized} annualized PUE with ${
      project.uptimeTier
    } resilience at ${preTax} pre-tax CapEx and ${tco5} five-year lifecycle TCO.`;

    try {
      if (yantraVault.isVaultUnlocked()) {
        const res = await runAtlasCaaSCompletion({
          capability: 'storyboard_briefing',
          goal: routingGoal,
          systemPrompt:
            'You are a Principal Data Center Architect delivering a crisp, authoritative 3-sentence spoken executive storyboard briefing (60-85 words, plain prose, zero markdown bullets).',
          userPrompt: `Summarize this deal baseline: ${text}`
        });
        if (res.text && res.text.trim().length > 40) {
          text = res.text.trim().replace(/[*#_`]/g, '');
        }
      }
    } catch {
      // Use deterministic executive narrative seamlessly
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
      : 85;
  const vaultOpen = yantraVault.isVaultUnlocked();

  return (
    <div className="space-y-3.5 text-xs">
      {/* 1. COMPACT 12-MONTH ASHRAE THERMAL COOLING CALENDAR STRIP */}
      <div className="bg-white rounded-2xl card-shadow border border-slate-200 p-3.5 sm:p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-black uppercase tracking-wider navy-text">
              ASHRAE 12-Month Thermal Cooling Calendar — {project.cityQuery.split(',')[0]}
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
              Chiller Assist ({eng.trimChillerMonths}m)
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
                    isFree
                      ? 'bg-emerald-500'
                      : isAdiab
                        ? 'bg-amber-400'
                        : 'bg-[#FF5539]'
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

      {/* 2. 2×2 GRAPHICAL STORYBOARD BLUEPRINT GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {/* TILE 1: SITE & SEISMIC INDIA MAP */}
        <div
          onClick={() => setActivePopover(prev => (prev === 'site' ? null : 'site'))}
          className="relative bg-white rounded-2xl card-shadow border border-slate-200 hover:border-[#002870] p-4 cursor-pointer transition overflow-hidden min-h-[235px] flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2 z-10">
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                01 • Site & Microclimate
              </div>
              <div className="text-sm font-black navy-text truncate max-w-[240px]">
                {project.cityQuery}
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
              <CheckCircle2 className="w-3 h-3" />
              {project.seismicZone}
            </span>
          </div>

          {/* Stylized Vector Map of India with Lat/Lon Pin & Seismic Pulse */}
          <div className="relative my-1 flex items-center justify-center h-[138px]">
            <svg viewBox="0 0 280 240" className="w-full h-full max-h-[138px]">
              <defs>
                <pattern id="indiaGrid" width="24" height="24" patternUnits="userSpaceOnUse">
                  <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#E2E8F0" strokeWidth="0.7" />
                </pattern>
              </defs>
              <rect x="0" y="0" width="280" height="240" rx="12" fill="#F8FAFC" />
              <rect x="0" y="0" width="280" height="240" rx="12" fill="url(#indiaGrid)" />

              {/* Accurate Stylized India Mainland Silhouette projected into 280x240 */}
              <path
                d="M108,14 L134,18 L142,34 L132,48 L145,66 L168,78 L194,82 L214,68 L238,72 L245,88 L228,104 L214,108 L196,98 L186,114 L172,126 L156,144 L142,168 L134,198 L122,224 L112,218 L102,188 L90,156 L82,128 L64,118 L54,102 L72,88 L68,74 L86,58 L98,38 Z"
                fill="#E2E8F0"
                stroke="#94A3B8"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />

              {/* Concentric Seismic Halo & Pin */}
              <circle cx={pin.x} cy={pin.y} r="22" fill="#FF5539" fillOpacity="0.14" />
              <circle cx={pin.x} cy={pin.y} r="11" fill="#FF5539" fillOpacity="0.28" />
              <circle cx={pin.x} cy={pin.y} r="4.5" fill="#FF5539" stroke="#FFFFFF" strokeWidth="1.8" />
            </svg>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1.5 z-10 text-[11px]">
            <span className="px-2 py-0.5 rounded-lg bg-slate-100 font-bold text-slate-700">
              {project.peakDryBulb}°C DB / {project.peakWetBulb}°C WB
            </span>
            <span className="px-2 py-0.5 rounded-lg bg-slate-100 font-bold text-slate-700">
              Elev {project.elevationM}m • Tap to change
            </span>
          </div>

          {/* Tile 1 Inline Popover */}
          {activePopover === 'site' && (
            <div
              onClick={e => e.stopPropagation()}
              className="absolute inset-2 z-20 bg-white/98 backdrop-blur rounded-xl border border-slate-300 shadow-xl p-3 flex flex-col justify-between space-y-2 overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                <span className="font-black navy-text flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 coral-text" />
                  Deal & Site Location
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
                  placeholder="Search any city worldwide..."
                  className="flex-1 border border-slate-300 rounded-lg px-2.5 py-1 text-[11px]"
                />
                <button
                  type="button"
                  disabled={searchingCity}
                  onClick={handleOpenMeteoLookup}
                  className="px-2.5 py-1 rounded-lg navy-bg text-white font-bold inline-flex items-center gap-1"
                >
                  <Search className="w-3 h-3" />
                  <span>{searchingCity ? '...' : 'Pin'}</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-1">
                {INDIA_CITY_PRESETS.slice(0, 8).map(c => {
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

        {/* TILE 2: COMPUTE & THERMAL RACK GRAPHIC */}
        <div
          onClick={() => setActivePopover(prev => (prev === 'compute' ? null : 'compute'))}
          className="relative bg-white rounded-2xl card-shadow border border-slate-200 hover:border-[#002870] p-4 cursor-pointer transition overflow-hidden min-h-[235px] flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                02 • Compute & Thermal Mix
              </div>
              <div className="text-sm font-black navy-text">
                {(eng.totalDesignContKw / 1000).toFixed(2)} MW Continuous ({dlcShareCurrent}% DLC)
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-cyan-50 text-cyan-900 border border-cyan-200 text-[10px] font-bold">
              Inlet ≤ {eng.governingMaxInletTempC}°C
            </span>
          </div>

          {/* Isometric DLC + AC Server Rack Visual Graphic */}
          <div className="my-1 flex items-center justify-around gap-3 py-2 px-2 rounded-xl bg-slate-50/80 border border-slate-100">
            {/* DLC Rack Bank SVG */}
            <div className="flex items-center gap-2.5">
              <svg viewBox="0 0 88 76" className="w-16 h-14 flex-shrink-0">
                {/* Liquid supply/return manifold lines */}
                <path d="M8,66 L78,66" stroke="#06B6D4" strokeWidth="2.5" strokeLinecap="round" />
                <path d="M8,71 L78,71" stroke="#FF5539" strokeWidth="2" strokeDasharray="3 2" strokeLinecap="round" />
                {[0, 1, 2, 3].map(i => (
                  <g key={i} transform={`translate(${10 + i * 18}, 10)`}>
                    <rect x="0" y="0" width="14" height="50" rx="2" fill="#002870" />
                    <rect x="2" y="5" width="10" height="4" rx="1" fill="#22D3EE" />
                    <rect x="2" y="13" width="10" height="4" rx="1" fill="#22D3EE" />
                    <rect x="2" y="21" width="10" height="4" rx="1" fill="#22D3EE" />
                    <rect x="2" y="29" width="10" height="4" rx="1" fill="#38BDF8" />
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

            {/* Air-Cooled Rack Bank SVG */}
            <div className="flex items-center gap-2">
              <svg viewBox="0 0 52 76" className="w-11 h-14 flex-shrink-0">
                {[0, 1].map(i => (
                  <g key={i} transform={`translate(${6 + i * 20}, 14)`}>
                    <rect x="0" y="0" width="15" height="46" rx="2" fill="#475569" />
                    <rect x="2.5" y="6" width="10" height="3" fill="#CBD5E1" />
                    <rect x="2.5" y="14" width="10" height="3" fill="#CBD5E1" />
                    <rect x="2.5" y="22" width="10" height="3" fill="#FBBF24" />
                  </g>
                ))}
              </svg>
              <div>
                <div className="text-sm font-black text-slate-800">{eng.acRacks.length}× AC Racks</div>
                <div className="text-[10px] text-slate-500 font-bold">
                  {(eng.acDesignKw / 1000).toFixed(2)} MW Air
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px]">
            <span className="px-2 py-0.5 rounded-lg bg-slate-100 font-bold text-slate-700">
              Liq Heat: {Math.round(eng.totalLiquidKw).toLocaleString()} kW
            </span>
            <span className="text-slate-500 font-bold">Tap to size MW & rack mix</span>
          </div>

          {/* Tile 2 Inline Popover */}
          {activePopover === 'compute' && (
            <div
              onClick={e => e.stopPropagation()}
              className="absolute inset-2 z-20 bg-white/98 backdrop-blur rounded-xl border border-slate-300 shadow-xl p-3 flex flex-col justify-between space-y-2 overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-1">
                <span className="font-black navy-text">Target IT Load & Thermal Split</span>
                <button
                  type="button"
                  onClick={() => setActivePopover(null)}
                  className="p-0.5 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div>
                <div className="text-[10px] font-bold text-slate-500 mb-1">1-Tap Cluster Capacity (MW)</div>
                <div className="flex flex-wrap gap-1">
                  {[2, 5, 10, 15, 25, 40].map(mwVal => (
                    <button
                      key={mwVal}
                      type="button"
                      onClick={() => applyComputeMix(mwVal, dlcShareCurrent)}
                      className={`px-2.5 py-1 rounded-lg font-black text-[11px] border ${
                        Math.round(eng.totalDesignContKw / 1000) === mwVal
                          ? 'navy-bg text-white border-transparent'
                          : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      {mwVal} MW
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[10px] font-bold text-slate-500 mb-1">Cooling Architecture Split</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      [90, '90% DLC + 10% AC'],
                      [100, '100% Pure DLC'],
                      [70, '70% DLC + 30% AC'],
                      [0, '100% Air-Cooled']
                    ] as const
                  ).map(([pct, lbl]) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => {
                        applyComputeMix(
                          Math.max(1, Number((eng.totalDesignContKw / 1000).toFixed(1))),
                          pct
                        );
                        setActivePopover(null);
                      }}
                      className={`px-2 py-1.5 rounded-lg font-bold text-[10px] border text-left ${
                        Math.abs(dlcShareCurrent - pct) <= 8
                          ? 'coral-bg text-white border-transparent'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* TILE 3: ENCLOSURE ARCHITECTURE (STARTS GREY UNTIL CONFIRMED) */}
        <div
          onClick={() => setActivePopover(prev => (prev === 'enclosure' ? null : 'enclosure'))}
          className={`relative rounded-2xl p-4 cursor-pointer transition overflow-hidden min-h-[225px] flex flex-col justify-between ${
            enclosureConfirmed
              ? 'bg-orange-50/35 card-shadow border border-orange-200 hover:border-[#FF5539]'
              : 'bg-slate-100/80 border-2 border-dashed border-slate-300 hover:border-[#FF5539]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                03 • Enclosure Architecture
              </div>
              <div className="text-sm font-black navy-text">
                {project.shellArchitecture === 'BnM_Hall'
                  ? `Brick & Mortar Hall (${project.bnmHallLengthM}×${project.bnmHallWidthM}m)`
                  : `${eng.pods.length}× ISO Corten-A Modular Pods`}
              </div>
            </div>

            {enclosureConfirmed ? (
              <span className="px-2 py-0.5 rounded-full bg-white text-slate-800 border border-orange-200 text-[10px] font-bold">
                {eng.totalItWhiteSpaceSqm} m² White-Space
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white text-[#FF5539] border border-orange-200 text-[10px] font-black">
                <span className="w-2 h-2 rounded-full bg-[#FF5539] animate-ping" />
                Tap to Confirm
              </span>
            )}
          </div>

          {/* Isometric Pod Array / BnM Hall Graphic */}
          <div className="my-1 flex items-center justify-center h-[118px]">
            <svg
              viewBox="0 0 260 115"
              className={`w-full h-full max-h-[115px] transition ${
                enclosureConfirmed ? 'opacity-100' : 'opacity-50 grayscale'
              }`}
            >
              {project.shellArchitecture === 'BnM_Hall' ? (
                <g>
                  <polygon
                    points="130,10 242,46 130,96 18,46"
                    fill="#FFF3F0"
                    stroke="#002870"
                    strokeWidth="1.8"
                  />
                  <polygon
                    points="18,46 130,96 130,108 18,58"
                    fill="#CBD5E1"
                    stroke="#002870"
                    strokeWidth="1.4"
                  />
                  <polygon
                    points="242,46 130,96 130,108 242,58"
                    fill="#94A3B8"
                    stroke="#002870"
                    strokeWidth="1.4"
                  />
                  <line x1="74" y1="28" x2="186" y2="71" stroke="#FF5539" strokeWidth="1.4" strokeDasharray="3 2" />
                  <line x1="186" y1="28" x2="74" y2="71" stroke="#FF5539" strokeWidth="1.4" strokeDasharray="3 2" />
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
                        <rect
                          x="0"
                          y="6"
                          width="42"
                          height="22"
                          rx="2.5"
                          fill="#FFFFFF"
                          stroke="#002870"
                          strokeWidth="1.6"
                        />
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
              {project.raisedFloorEnabled ? `${project.raisedFloorHeightMm}mm Raised Floor` : 'Structural Slab-on-Grade'}
            </span>
            <span className="font-bold coral-text">
              {enclosureConfirmed ? 'Confirmed ✓' : 'Grey Baseline • Tap to Clarify'}
            </span>
          </div>

          {/* Tile 3 Popover */}
          {activePopover === 'enclosure' && (
            <div
              onClick={e => e.stopPropagation()}
              className="absolute inset-2 z-20 bg-white/98 backdrop-blur rounded-xl border border-slate-300 shadow-xl p-3 flex flex-col justify-between space-y-2"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-1">
                <span className="font-black navy-text">Confirm Enclosure & Floor Baseline</span>
                <button
                  type="button"
                  onClick={() => setActivePopover(null)}
                  className="p-0.5 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    markConfirmed('enclosure', {
                      shellArchitecture: 'Container',
                      containerLengthMode: 'CustomOptimum'
                    });
                    setActivePopover(null);
                  }}
                  className={`w-full px-3 py-2 rounded-xl border text-left font-bold flex items-center justify-between ${
                    project.shellArchitecture === 'Container'
                      ? 'coral-bg text-white border-transparent'
                      : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <span>ISO Corten-A Modular Pods (Factory-Integrated)</span>
                  {project.shellArchitecture === 'Container' && <Check className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    markConfirmed('enclosure', { shellArchitecture: 'BnM_Hall' });
                    setActivePopover(null);
                  }}
                  className={`w-full px-3 py-2 rounded-xl border text-left font-bold flex items-center justify-between ${
                    project.shellArchitecture === 'BnM_Hall'
                      ? 'coral-bg text-white border-transparent'
                      : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <span>Brick-and-Mortar (BnM) Fire-Rated Technical Hall</span>
                  {project.shellArchitecture === 'BnM_Hall' && <Check className="w-4 h-4" />}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                <span className="text-[10px] font-bold text-slate-500">White-Space Floor:</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => markConfirmed('enclosure', { raisedFloorEnabled: false })}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
                      !project.raisedFloorEnabled ? 'navy-bg text-white' : 'bg-slate-50 text-slate-700'
                    }`}
                  >
                    Direct Slab
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      markConfirmed('enclosure', { raisedFloorEnabled: true, raisedFloorHeightMm: 700 })
                    }
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
                      project.raisedFloorEnabled ? 'navy-bg text-white' : 'bg-slate-50 text-slate-700'
                    }`}
                  >
                    700mm False Floor
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* TILE 4: RESILIENCE & COMMERCIALS (STARTS GREY / DASHED WITH AI MICRO-POPOVER) */}
        <div
          onClick={() => setActivePopover(prev => (prev === 'resilience' ? null : 'resilience'))}
          className={`relative rounded-2xl p-4 cursor-pointer transition overflow-hidden min-h-[225px] flex flex-col justify-between ${
            resilienceConfirmed
              ? 'bg-white card-shadow border border-slate-200 hover:border-[#002870]'
              : 'bg-slate-100/85 border-2 border-dashed border-slate-300 hover:border-[#FF5539]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                04 • Resilience & Commercials
              </div>
              <div className="text-sm font-black navy-text">
                {project.uptimeTier} •{' '}
                {project.includeAmcContract ? `${project.amcYears}-Yr Turnkey AMC` : 'CapEx Supply'}
              </div>
            </div>

            {resilienceConfirmed ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                <CheckCircle2 className="w-3 h-3" />
                Verified
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white text-[#FF5539] border border-orange-200 text-[10px] font-black">
                <span className="w-2 h-2 rounded-full bg-[#FF5539] animate-ping" />
                Tap to Clarify
              </span>
            )}
          </div>

          {!resilienceConfirmed ? (
            <div className="my-auto py-4 text-center space-y-1.5">
              <div className="w-9 h-9 rounded-full bg-[#FF5539]/15 text-[#FF5539] flex items-center justify-center mx-auto">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="font-black text-slate-800 text-xs">
                Grey Area: Redundancy, Water & AMC Scope
              </div>
              <div className="text-[11px] text-slate-500">
                Tap here (or ask AI below) to lock Tier III vs Tier IV, cooling water posture, and O&M years.
              </div>
            </div>
          ) : (
            /* Mini Power Train & Redundancy Graphic once confirmed */
            <div className="my-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="grid grid-cols-3 gap-1.5 text-center">
                <div className="p-2 rounded-lg bg-white border border-slate-200">
                  <div className="text-[9px] font-bold uppercase text-slate-400">K-13 Trafo</div>
                  <div className="font-black navy-text">
                    {eng.trafoCalc.activeN}+{eng.trafoCalc.redundantR}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-white border border-slate-200">
                  <div className="text-[9px] font-bold uppercase text-slate-400">
                    {project.batteryChemistry} UPS
                  </div>
                  <div className="font-black navy-text">
                    {eng.upsCalc.activeN}+{eng.upsCalc.redundantR}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-white border border-slate-200">
                  <div className="text-[9px] font-bold uppercase text-slate-400">CPCB IV+ DG</div>
                  <div className="font-black coral-text">
                    {eng.dgCalc.activeN}+{eng.dgCalc.redundantR}
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-600 font-bold px-1">
                <span>Water: {project.waterAvailability} ({eng.annualWaterKl.toLocaleString()} kL/yr)</span>
                <span>Autonomy: {project.dgAutonomyHours}h Fuel</span>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-slate-600">
              {project.deploymentMode === 'Phased' ? 'Phased CapEx' : 'One-Shot Turnkey'} • {project.currency}
            </span>
            <span className="font-bold coral-text">
              {resilienceConfirmed ? 'Confirmed ✓' : 'Pending Clarification'}
            </span>
          </div>

          {/* Tile 4 Floating AI Micro-Popover */}
          {activePopover === 'resilience' && (
            <div
              onClick={e => e.stopPropagation()}
              className="absolute inset-2 z-20 bg-white/98 backdrop-blur rounded-xl border border-slate-300 shadow-xl p-3 flex flex-col justify-between space-y-2"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-1">
                <span className="font-black navy-text flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 coral-text" />
                  Clarify Resilience & Commercials
                </span>
                <button
                  type="button"
                  onClick={() => setActivePopover(null)}
                  className="p-0.5 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div>
                <div className="text-[10px] font-bold text-slate-500 mb-1">Uptime Redundancy Tier</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['Tier II', 'Tier III', 'Tier IV'] as UptimeTier[]).map(t => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => markConfirmed('resilience', { uptimeTier: t })}
                      className={`py-1.5 px-2 rounded-lg font-black text-[11px] border ${
                        project.uptimeTier === t
                          ? 'coral-bg text-white border-transparent'
                          : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    markConfirmed('resilience', { includeAmcContract: true, amcYears: 5 })
                  }
                  className={`py-1.5 px-2.5 rounded-lg font-bold text-[10px] border ${
                    project.includeAmcContract
                      ? 'navy-bg text-white border-transparent'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  ✓ 5-Yr Turnkey AMC
                </button>
                <button
                  type="button"
                  onClick={() => markConfirmed('resilience', { includeAmcContract: false })}
                  className={`py-1.5 px-2.5 rounded-lg font-bold text-[10px] border ${
                    !project.includeAmcContract
                      ? 'navy-bg text-white border-transparent'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  CapEx Supply Only
                </button>
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                <div className="flex gap-1">
                  {(['Abundant', 'Zero'] as const).map(w => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => markConfirmed('resilience', { waterAvailability: w })}
                      className={`px-2 py-1 rounded text-[10px] font-bold border ${
                        project.waterAvailability === w
                          ? 'bg-emerald-700 text-white border-transparent'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      {w === 'Abundant' ? 'Adiabatic Hybrid' : 'Zero-Water Dry'}
                    </button>
                  ))}
                </div>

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
              AI Storyboard Co-Architect & Spoken Executive Briefing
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
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[10px] font-bold text-slate-700"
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

        {/* Natural-Language / Voice Dictation Input */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              value={aiPrompt}
              onChange={e => setAiPrompt(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleCoArchitectInstruction()}
              placeholder='Tell AI to shape the deal (e.g. "20 MW in Hyderabad, 90% DLC, Tier III, 5-yr AMC")...'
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
            {aiBusy ? 'Updating...' : 'Apply to Storyboard'}
          </button>

          <button
            type="button"
            disabled={briefingBusy}
            onClick={speaking ? stopSpeaking : handleRunStoryboardBriefing}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl coral-bg text-white font-black whitespace-nowrap shadow-sm"
            title="Synthesize executive narrative and read aloud"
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

        {/* Executive Narrative Output + Voice Replay + Agree CTA */}
        {project.storyboardBriefing && (
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider coral-text">
                Executive Storyboard Narrative (Auto-Included in Word & Slides)
              </span>
              <button
                type="button"
                onClick={() =>
                  speaking ? stopSpeaking() : speakNarrative(project.storyboardBriefing || '')
                }
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-slate-300 bg-white text-[10px] font-bold text-slate-700"
              >
                <Volume2 className="w-3 h-3 coral-text" />
                <span>{speaking ? 'Stop Audio' : 'Replay Voice'}</span>
              </button>
            </div>
            <p className="text-slate-800 leading-relaxed font-medium">
              {project.storyboardBriefing}
            </p>
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={onGenerateFirstDraft}
                className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-black"
              >
                ✓ Agree & Synthesize Engineering Design →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
