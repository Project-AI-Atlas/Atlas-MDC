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
