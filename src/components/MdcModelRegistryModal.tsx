import React, { useEffect, useState } from 'react';
import { Check, Cpu, KeyRound, RefreshCw, Sparkles } from 'lucide-react';
import {
  loadAtlasRoutingGoal,
  saveAtlasRoutingGoal,
  yantraVault,
  type RoutingGoal
} from '../yantra/yantraClient';

interface MdcModelRegistryModalProps {
  onOpenVault: () => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

interface CatalogEntryView {
  id: string;
  name: string;
  provider: string;
  tier: string;
  capabilities: string[];
  enabled: boolean;
  keyed: boolean;
  isAudioOnly: boolean;
}

const GOALS: { id: RoutingGoal; label: string; desc: string }[] = [
  { id: 'cheapest', label: 'Economy', desc: 'Lowest cost & free-tier models' },
  { id: 'fastest', label: 'Fast', desc: 'Low-latency flash synthesis' },
  { id: 'best_quality', label: 'Studio', desc: 'Deep engineering & consulting reasoning' }
];

function readCatalogModels(): CatalogEntryView[] {
  const vAny = yantraVault as unknown as {
    getCatalog?: () => unknown;
    getModels?: () => unknown[];
    listModels?: () => unknown[];
    getEnabledModelsForStage?: (s: string) => { model?: Record<string, unknown> }[];
    isModelEnabled?: (id: string) => boolean;
    isModelRunnable?: (id: string) => { ok: boolean };
  };

  let rawList: Record<string, unknown>[] = [];
  const cat = vAny.getCatalog?.() as Record<string, unknown> | unknown[] | undefined;
  if (Array.isArray(cat)) {
    rawList = cat as Record<string, unknown>[];
  } else if (cat && Array.isArray((cat as { models?: unknown[] }).models)) {
    rawList = (cat as { models: Record<string, unknown>[] }).models;
  } else if (typeof vAny.getModels === 'function') {
    rawList = (vAny.getModels() || []) as Record<string, unknown>[];
  } else if (typeof vAny.listModels === 'function') {
    rawList = (vAny.listModels() || []) as Record<string, unknown>[];
  }

  const enabledChatIds = new Set(
    (vAny.getEnabledModelsForStage?.('chat') || [])
      .map(e => String(e.model?.id || ''))
      .filter(Boolean)
  );

  return rawList.map(m => {
    const id = String(m.id || m.modelId || '');
    const name = String(m.name || m.label || id);
    const provider = String(m.provider || m.providerId || id.split('/')[0] || 'provider');
    const caps = Array.isArray(m.capabilities)
      ? m.capabilities.map(String)
      : Array.isArray(m.stages)
        ? m.stages.map(String)
        : ['chat'];
    const lowCaps = caps.map(c => c.toLowerCase());
    const isAudioOnly =
      lowCaps.every(c =>
        ['audio', 'tts', 'transcription', 'stt', 'speech', 'translation'].includes(c)
      ) && !lowCaps.includes('chat') && !lowCaps.includes('reasoning');

    const enabled =
      typeof vAny.isModelEnabled === 'function'
        ? Boolean(vAny.isModelEnabled(id))
        : enabledChatIds.has(id);
    const keyed = Boolean(vAny.isModelRunnable?.(id)?.ok);

    return {
      id,
      name,
      provider,
      tier: String(m.tier || 'STANDARD').toUpperCase(),
      capabilities: caps,
      enabled,
      keyed,
      isAudioOnly
    };
  });
}

export const MdcModelRegistryModal: React.FC<MdcModelRegistryModalProps> = ({
  onOpenVault,
  onNotify
}) => {
  const [goal, setGoal] = useState<RoutingGoal>(() => loadAtlasRoutingGoal());
  const [models, setModels] = useState<CatalogEntryView[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [showAllModalities, setShowAllModalities] = useState(false);
  const unlocked = yantraVault.isVaultUnlocked();

  const syncList = () => {
    try {
      setModels(readCatalogModels());
    } catch {
      setModels([]);
    }
  };

  useEffect(() => {
    syncList();
  }, []);

  const handleRefreshCatalog = async () => {
    setRefreshing(true);
    try {
      const vAny = yantraVault as unknown as {
        refreshCatalog?: () => Promise<void>;
        fetchCatalog?: () => Promise<void>;
        loadCatalog?: () => Promise<void>;
      };
      if (typeof vAny.refreshCatalog === 'function') await vAny.refreshCatalog();
      else if (typeof vAny.fetchCatalog === 'function') await vAny.fetchCatalog();
      else if (typeof vAny.loadCatalog === 'function') await vAny.loadCatalog();
      syncList();
      onNotify('Refreshed AI model catalog.');
    } catch {
      onNotify('Using cached model catalog.', 'info');
    } finally {
      setRefreshing(false);
    }
  };

  const handleToggleModel = async (m: CatalogEntryView) => {
    try {
      const vAny = yantraVault as unknown as {
        setModelEnabled?: (id: string, enabled: boolean) => Promise<void> | void;
        toggleModel?: (id: string, enabled?: boolean) => Promise<void> | void;
        saveVault?: () => Promise<void> | void;
      };
      const next = !m.enabled;
      if (typeof vAny.setModelEnabled === 'function') {
        await vAny.setModelEnabled(m.id, next);
      } else if (typeof vAny.toggleModel === 'function') {
        await vAny.toggleModel(m.id, next);
      }
      if (typeof vAny.saveVault === 'function') await vAny.saveVault();
      syncList();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Unlock your API Key Vault first to toggle models.',
        'warning'
      );
    }
  };

  const visibleModels = models.filter(m => showAllModalities || !m.isAudioOnly);

  return (
    <div className="space-y-4 text-xs">
      {/* Default AI Routing Goal Bar */}
      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-bold text-slate-900 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 coral-text" />
            <span>Default AI Routing Goal (Quotes, Cost/MW Diagnosis & Deck Narrative)</span>
          </div>
          {!unlocked && (
            <button
              type="button"
              onClick={onOpenVault}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg coral-bg text-white font-bold"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Unlock API Vault</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {GOALS.map(g => {
            const active = goal === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  setGoal(g.id);
                  saveAtlasRoutingGoal(g.id);
                }}
                className={`p-2.5 rounded-xl border text-left transition ${
                  active
                    ? 'border-[#FF5539] bg-orange-50/70 ring-1 ring-[#FF5539]'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="font-black text-slate-900 flex items-center justify-between">
                  <span>{g.label}</span>
                  {active && <Check className="w-3.5 h-3.5 coral-text" />}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">{g.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRefreshCatalog}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-bold text-slate-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh Models</span>
          </button>

          <button
            type="button"
            onClick={onOpenVault}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-bold text-slate-800"
          >
            <KeyRound className="w-3.5 h-3.5 coral-text" />
            <span>Manage API Keys</span>
          </button>
        </div>

        <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 cursor-pointer">
          <input
            type="checkbox"
            checked={showAllModalities}
            onChange={e => setShowAllModalities(e.target.checked)}
          />
          <span>Show speech/audio models</span>
        </label>
      </div>

      {/* Models List */}
      {visibleModels.length === 0 ? (
        <div className="p-6 text-center rounded-xl border border-slate-200 bg-slate-50 space-y-2">
          <Cpu className="w-6 h-6 text-slate-400 mx-auto" />
          <div className="font-bold text-slate-700">
            {unlocked
              ? 'Click "Refresh Models" to load the curated enterprise AI model list.'
              : 'Unlock your API Key Vault to view and enable models for your configured keys.'}
          </div>
        </div>
      ) : (
        <div className="space-y-2 max-h-[46vh] overflow-y-auto pr-1">
          {visibleModels.map(m => (
            <div
              key={m.id}
              className="p-3 rounded-xl border border-slate-200 bg-white flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold text-slate-900">{m.name}</span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-mono text-[10px] uppercase">
                    {m.provider}
                  </span>
                  {m.keyed ? (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                      Key Active
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                      No Key
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-500 font-mono truncate mt-0.5">
                  {m.id}
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleToggleModel(m)}
                className={`px-3 py-1 rounded-full text-[11px] font-black transition flex-shrink-0 ${
                  m.enabled
                    ? 'coral-bg text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {m.enabled ? 'ON' : 'OFF'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
