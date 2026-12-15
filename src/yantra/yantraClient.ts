import {
  ByodStorage,
  createYantraMediaStore,
  createYantraTaskRunner,
  formatResolvedModelLabel,
  ProviderWalletState,
  RoutingGoal,
  VaultManager,
  WalletLedgerEntry,
  YantraAuth,
  YantraModelAPI
} from '@project-yantra/yantra-sdk';

export { formatResolvedModelLabel };
export type { ProviderWalletState, RoutingGoal, WalletLedgerEntry };

export const ATLAS_MDC_APP_ID = 'mdc';
export const ATLAS_MDC_CACHE_FOLDER = 'mdc_cache';
export const YANTRA_KOSH_CATALOG_URL =
  'https://project-yantra.github.io/yantra-kosh/catalog.json';

const ROUTING_GOAL_STORAGE_KEY = 'atlas_mdc_routing_goal_v1';

const viteEnv: Record<string, string | undefined> =
  ((import.meta as unknown as { env?: Record<string, string | undefined> }).env) || {};

export const yantraAuth = new YantraAuth({
  googleClientId: viteEnv.VITE_GOOGLE_CLIENT_ID || '',
  microsoftClientId: viteEnv.VITE_MICROSOFT_CLIENT_ID || '',
  redirectUri: window.location.origin + window.location.pathname,
  adminEmails: (viteEnv.VITE_ADMIN_EMAILS || '')
    .split(',')
    .map((e: string) => e.trim())
    .filter(Boolean)
});

export const yantraStorage = new ByodStorage(yantraAuth);

export const yantraVault = new VaultManager(
  yantraAuth,
  yantraStorage,
  YANTRA_KOSH_CATALOG_URL
);

export const yantraModelApi = new YantraModelAPI(yantraVault);

export const yantraMediaStore = createYantraMediaStore();

export const yantraRunner = createYantraTaskRunner({
  vaultManager: yantraVault,
  mediaStore: yantraMediaStore,
  appId: ATLAS_MDC_APP_ID
});

export const DEFAULT_ROUTING_GOAL: RoutingGoal = 'fastest';

export function loadAtlasRoutingGoal(): RoutingGoal {
  try {
    const saved = window.localStorage.getItem(ROUTING_GOAL_STORAGE_KEY);
    if (saved === 'cheapest' || saved === 'fastest' || saved === 'best_quality') {
      return saved;
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_ROUTING_GOAL;
}

export function saveAtlasRoutingGoal(goal: RoutingGoal): void {
  try {
    window.localStorage.setItem(ROUTING_GOAL_STORAGE_KEY, goal);
  } catch {
    // Ignore storage write errors
  }
}

export interface AtlasAuthSnapshot {
  signedIn: boolean;
  name?: string;
  email?: string;
  picture?: string;
  provider?: string;
}

export function getAtlasAuthSnapshot(): AtlasAuthSnapshot {
  try {
    const authAny = yantraAuth as unknown as {
      isAuthenticated?: () => boolean;
      getAccessToken?: () => string | null;
      getToken?: () => string | null;
      getUser?: () => Record<string, unknown> | null;
      getSession?: () => Record<string, unknown> | null;
      getState?: () => Record<string, unknown> | null;
      getProvider?: () => string | null;
      currentUser?: Record<string, unknown> | null;
      session?: Record<string, unknown> | null;
    };

    const state = authAny.getState?.() || null;
    const session = authAny.getSession?.() || authAny.session || null;
    const user =
      authAny.getUser?.() ||
      (session?.user as Record<string, unknown> | undefined) ||
      (state?.user as Record<string, unknown> | undefined) ||
      authAny.currentUser ||
      null;

    const token =
      authAny.getAccessToken?.() ||
      authAny.getToken?.() ||
      (session?.accessToken as string | undefined) ||
      (state?.accessToken as string | undefined) ||
      '';

    const signedIn = Boolean(
      authAny.isAuthenticated?.() ||
        state?.isAuthenticated ||
        token ||
        user?.email
    );

    if (!signedIn) return { signedIn: false };

    const provider = String(
      authAny.getProvider?.() ||
        session?.provider ||
        state?.provider ||
        user?.provider ||
        ''
    )
      .toLowerCase()
      .trim();

    return {
      signedIn: true,
      name: String(user?.name || user?.displayName || '').trim() || undefined,
      email: String(user?.email || user?.userPrincipalName || '').trim() || undefined,
      picture:
        String(user?.picture || user?.avatarUrl || user?.photoUrl || '').trim() ||
        undefined,
      provider: provider || undefined
    };
  } catch {
    return { signedIn: false };
  }
}

/**
 * Initializes OAuth redirect callbacks & subscribes to auth state changes
 * so the top-right DP & Sign Out toggle immediately after Google/Microsoft redirect.
 */
export async function initAtlasAuthSession(
  onUpdate: () => void
): Promise<() => void> {
  const authAny = yantraAuth as unknown as {
    handleRedirectCallback?: () => Promise<unknown>;
    init?: () => Promise<unknown>;
    initialize?: () => Promise<unknown>;
    restoreSession?: () => Promise<unknown>;
    onAuthStateChange?: (cb: () => void) => (() => void) | void;
    subscribe?: (cb: () => void) => (() => void) | void;
  };

  let unsub: (() => void) | undefined;
  try {
    if (typeof authAny.onAuthStateChange === 'function') {
      const res = authAny.onAuthStateChange(() => onUpdate());
      if (typeof res === 'function') unsub = res;
    } else if (typeof authAny.subscribe === 'function') {
      const res = authAny.subscribe(() => onUpdate());
      if (typeof res === 'function') unsub = res;
    }
  } catch {
    // Ignore listener errors
  }

  try {
    if (typeof authAny.handleRedirectCallback === 'function') {
      await authAny.handleRedirectCallback();
    } else if (typeof authAny.init === 'function') {
      await authAny.init();
    } else if (typeof authAny.initialize === 'function') {
      await authAny.initialize();
    } else if (typeof authAny.restoreSession === 'function') {
      await authAny.restoreSession();
    }
  } catch {
    // Redirect callback may not be present on normal loads
  }

  onUpdate();
  return () => {
    try {
      unsub?.();
    } catch {
      // Ignore cleanup errors
    }
  };
}

export function pickAtlasModelForGoal(goal: RoutingGoal): string {
  const enabled = yantraVault.getEnabledModelsForStage('chat') || [];
  const runnableIds = enabled
    .map(entry => entry.model?.id)
    .filter((id): id is string => Boolean(id) && yantraVault.isModelRunnable(id).ok);

  if (runnableIds.length === 0) {
    throw new Error(
      'No keyed AI model is enabled. Open AI Models to enable a model from your vault.'
    );
  }

  const byPattern = (patterns: string[]) =>
    runnableIds.find(id => patterns.some(p => id.toLowerCase().includes(p)));

  if (goal === 'cheapest') {
    return byPattern([':free', 'flash-lite', 'mini', 'haiku', 'flash']) || runnableIds[0];
  }
  if (goal === 'best_quality') {
    return byPattern(['pro', 'sonnet', 'opus', 'gpt-4', 'reasoning']) || runnableIds[0];
  }
  return byPattern(['flash', 'fast', 'instant', 'mini']) || runnableIds[0];
}

export async function runAtlasCaaSCompletion(params: {
  capability: string;
  systemPrompt: string;
  userPrompt: string;
  goal?: RoutingGoal;
}): Promise<{ text: string; modelId: string; providerId: string; goal: RoutingGoal }> {
  if (!yantraVault.isVaultUnlocked()) {
    throw new Error('Unlock your API Key Vault first to run AI analysis.');
  }
  const goal = params.goal || loadAtlasRoutingGoal();
  const modelCatalogId = pickAtlasModelForGoal(goal);
  const t0 = Date.now();

  const res = await yantraModelApi.generateWithMeta({
    modelCatalogId,
    systemPrompt: params.systemPrompt,
    userPrompt: params.userPrompt
  });

  const resolvedModel = res.meta?.resolvedModel || modelCatalogId;
  const providerId = res.meta?.providerId || 'openrouter';

  try {
    yantraVault.recordWalletLedgerEntry({
      appId: ATLAS_MDC_APP_ID,
      capability: params.capability,
      providerId,
      modelId: resolvedModel,
      actualCostUsd: 0.001,
      inputTokens: Math.ceil((params.systemPrompt.length + params.userPrompt.length) / 4),
      outputTokens: Math.ceil((res.text || '').length / 4),
      durationMs: Date.now() - t0,
      note: `Goal: ${goal}`
    });
  } catch {
    // Never block on ledger logging
  }

  return {
    text: res.text,
    modelId: resolvedModel,
    providerId,
    goal
  };
}

export function getAtlasWalletSummary() {
  return yantraVault.getWalletSummary();
}

export function getAtlasProviderWallets(): Record<string, ProviderWalletState> {
  return yantraVault.getProviderWallets();
}

export function getAtlasWalletLedger(limit = 10): WalletLedgerEntry[] {
  return yantraVault.listWalletLedger(limit);
}

export async function refreshAtlasOpenRouterWallet(): Promise<ProviderWalletState | null> {
  return yantraVault.refreshOpenRouterWallet('openrouter');
}

/**
 * Clean sign-out: locks the encrypted vault first, then clears OAuth session.
 */
export async function signOutAtlasMdc(): Promise<void> {
  try {
    yantraVault.lockVault();
  } catch {
    // Vault may already be locked
  }
  await yantraAuth.signOut();
}
