import type { SupplyChainSku } from '../types/mdc';
import {
  ATLAS_MDC_APP_ID,
  loadAtlasRoutingGoal,
  yantraModelApi,
  yantraVault,
  type RoutingGoal
} from '../yantra/yantraClient';

export interface ExtractedVendorQuoteResult {
  items: SupplyChainSku[];
  rawSummary: string;
  resolvedModel?: string;
  providerId?: string;
  routingGoal?: RoutingGoal;
}

const SYSTEM_PROMPT =
  'You are an enterprise data center procurement & MEP engineering analyst. Extract structured OEM equipment SKUs from vendor quotes or datasheets and return STRICT valid JSON only.';

function buildExtractionPrompt(rawQuoteOrDatasheetText: string): string {
  return `Extract all data center infrastructure equipment line items from the following vendor quote / datasheet text.
Return STRICT JSON with keys:
{
  "rawSummary": "1-sentence summary of the vendor quote",
  "items": [
    {
      "vendor": "OEM vendor name",
      "tier": "Tier-1" or "Tier-2",
      "group": one of ["trafo","htvcb","lvacb","busway","apfc","mcc","ups","bess","dg","grid_shield","cdu","cooler","chiller","pac","pump","tank","zld","fire","scrubber","telecom_mmr","bnm_shell","logistics_crane"],
      "category": "Readable category name",
      "family": "Product family",
      "sku": "Model / SKU code",
      "rating": numeric rating (e.g. 2000),
      "unit": "kVA" | "kW" | "LPM" | "kL" | "kWh" | "pod",
      "footprintSqm": numeric footprint in m2,
      "basis": "Ex-Works / Landed India",
      "lead": "e.g. 12 Wks",
      "baseLow": numeric INR price,
      "baseHigh": numeric INR price,
      "miiPct": numeric 0-100,
      "confidence": "Verified" | "High" | "Medium"
    }
  ]
}

TEXT TO EXTRACT:
${rawQuoteOrDatasheetText.slice(0, 14000)}`;
}

function parseExtractedQuoteJson(
  text: string,
  meta?: { resolvedModel?: string; providerId?: string; routingGoal?: RoutingGoal }
): ExtractedVendorQuoteResult {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) {
    throw new Error('Model did not return structured JSON. Try pasting cleaner line-item text.');
  }

  const parsed = JSON.parse(match[0]);
  const today = new Date().toISOString().slice(0, 10);
  const items: SupplyChainSku[] = (Array.isArray(parsed.items) ? parsed.items : []).map(
    (it: Partial<SupplyChainSku>, idx: number) => {
      const low = Number(it.baseLow) || 1000000;
      const high = Number(it.baseHigh) || Math.round(low * 1.05);
      const miiPct = Number(it.miiPct) || 80;
      return {
        id: `SI-AI-${Date.now()}-${idx}`,
        group: it.group || 'trafo',
        category: it.category || 'Vendor Quote Extract',
        vendor: it.vendor || 'Unknown Vendor',
        tier: it.tier === 'Tier-2' ? 'Tier-2' : 'Tier-1',
        family: it.family || it.sku || 'Quoted Equipment',
        sku: it.sku || `QUOTE-${idx + 1}`,
        rating: Number(it.rating) || 1,
        unit: it.unit || 'kVA',
        footprintSqm: Number(it.footprintSqm) || 12,
        basis: it.basis || 'Quoted India',
        lead: it.lead || '12 Wks',
        baseLow: low,
        baseHigh: high,
        miiClass: miiPct >= 50 ? 'Class-I' : 'Class-II',
        miiPct,
        confidence: 'Verified',
        trustSource: 'PartnerRFQ',
        lastSeen: today
      };
    }
  );

  return {
    items,
    rawSummary: parsed.rawSummary || `Extracted ${items.length} vendor SKU(s).`,
    resolvedModel: meta?.resolvedModel,
    providerId: meta?.providerId,
    routingGoal: meta?.routingGoal
  };
}

function estimateTokens(text: string): number {
  const len = (text || '').trim().length;
  return len > 0 ? Math.max(1, Math.ceil(len / 4)) : 0;
}

function estimateCostUsd(modelId: string, inTok: number, outTok: number): number {
  const low = (modelId || '').toLowerCase();
  if (low.endsWith(':free') || low === 'openrouter/free') return 0;
  if (low.includes('flash-lite') || low.includes('flash-8b') || low.includes('mini')) {
    return Number(((inTok * 0.1 + outTok * 0.4) / 1_000_000).toFixed(6));
  }
  if (low.includes('flash')) {
    return Number(((inTok * 0.3 + outTok * 2.0) / 1_000_000).toFixed(6));
  }
  if (low.includes('pro') || low.includes('sonnet') || low.includes('gpt-4')) {
    return Number(((inTok * 2.0 + outTok * 10.0) / 1_000_000).toFixed(6));
  }
  return Number(((inTok * 0.25 + outTok * 1.0) / 1_000_000).toFixed(6));
}

function pickModelForGoal(goal: RoutingGoal, preferredModelId?: string): string {
  if (preferredModelId) {
    const check = yantraVault.isModelRunnable(preferredModelId);
    if (check.ok) return preferredModelId;
  }

  const enabled = yantraVault.getEnabledModelsForStage('chat') || [];
  const runnableIds = enabled
    .map(entry => entry.model?.id)
    .filter((id): id is string => Boolean(id) && yantraVault.isModelRunnable(id).ok);

  if (runnableIds.length === 0) {
    throw new Error(
      'No keyed chat model is enabled in Yantra Kosh. Open Key Vault / Yantra Kosh to enable a model.'
    );
  }

  const pickByPatterns = (patterns: string[]) =>
    runnableIds.find(id => patterns.some(p => id.toLowerCase().includes(p)));

  if (goal === 'cheapest') {
    return pickByPatterns([':free', 'flash-lite', 'mini', 'haiku', 'flash']) || runnableIds[0];
  }
  if (goal === 'best_quality') {
    return pickByPatterns(['pro', 'sonnet', 'opus', 'gpt-4', 'reasoning']) || runnableIds[0];
  }
  // 'fastest'
  return pickByPatterns(['flash', 'fast', 'instant', 'mini']) || runnableIds[0];
}

/**
 * Yantra SDK CaaS Vendor Quote / Datasheet Extractor.
 * Routes through Yantra Kosh + encrypted Key Vault with Economy / Fast / Studio goal routing
 * and logs token/cost telemetry into the Yantra Wallet Ledger.
 */
export async function extractQuotesWithYantraCaaS(
  rawQuoteOrDatasheetText: string,
  options?: { goal?: RoutingGoal; preferredModelId?: string; signal?: AbortSignal }
): Promise<ExtractedVendorQuoteResult> {
  if (!rawQuoteOrDatasheetText.trim()) {
    throw new Error('Paste vendor quote text, email table, or datasheet specs.');
  }
  if (!yantraVault.isVaultUnlocked()) {
    throw new Error('Unlock your Yantra Key Vault first to run CaaS quote extraction.');
  }

  const goal: RoutingGoal = options?.goal || loadAtlasRoutingGoal();
  const modelCatalogId = pickModelForGoal(goal, options?.preferredModelId);
  const userPrompt = buildExtractionPrompt(rawQuoteOrDatasheetText);
  const t0 = Date.now();

  const res = await yantraModelApi.generateWithMeta({
    modelCatalogId,
    systemPrompt: SYSTEM_PROMPT,
    userPrompt,
    signal: options?.signal
  });

  const resolvedModel = res.meta?.resolvedModel || modelCatalogId;
  const providerId = res.meta?.providerId || 'openrouter';
  const inTok = estimateTokens(`${SYSTEM_PROMPT}\n${userPrompt}`);
  const outTok = estimateTokens(res.text);

  try {
    yantraVault.recordWalletLedgerEntry({
      appId: ATLAS_MDC_APP_ID,
      capability: 'quote_extract',
      providerId,
      modelId: resolvedModel,
      actualCostUsd: estimateCostUsd(resolvedModel, inTok, outTok),
      inputTokens: inTok,
      outputTokens: outTok,
      durationMs: Date.now() - t0,
      note: `Goal: ${goal}`
    });
  } catch {
    // Never block extraction on ledger logging
  }

  return parseExtractedQuoteJson(res.text, {
    resolvedModel,
    providerId,
    routingGoal: goal
  });
}

/**
 * Backwards-compatible Quote / Datasheet Extractor.
 * - If apiKey is blank and Yantra Key Vault is unlocked, automatically routes via Yantra CaaS.
 * - If apiKey is explicitly provided, uses direct client-side BYOK Gemini as fallback.
 */
export async function extractQuotesWithByokGemini(
  apiKey: string,
  rawQuoteOrDatasheetText: string
): Promise<ExtractedVendorQuoteResult> {
  const trimmedKey = apiKey.trim();

  if (!trimmedKey && yantraVault.isVaultUnlocked()) {
    return extractQuotesWithYantraCaaS(rawQuoteOrDatasheetText);
  }

  if (!trimmedKey) {
    throw new Error('Unlock Yantra Key Vault (or enter a Gemini BYOK key) first.');
  }
  if (!rawQuoteOrDatasheetText.trim()) {
    throw new Error('Paste vendor quote text, email table, or datasheet specs.');
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(trimmedKey)}`;
  const prompt = buildExtractionPrompt(rawQuoteOrDatasheetText);

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.1 }
    })
  });

  if (!res.ok) {
    throw new Error(`Gemini API returned HTTP ${res.status}. Verify your BYOK key and quota.`);
  }
  const data = await res.json();
  const text: string =
    data?.candidates?.[0]?.content?.parts
      ?.map((p: { text?: string }) => p.text || '')
      .join('') || '';

  return parseExtractedQuoteJson(text, {
    resolvedModel: 'gemini-2.5-flash',
    providerId: 'google'
  });
}
