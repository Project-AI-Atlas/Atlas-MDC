import {
  ByodStorage,
  VaultManager,
  YantraAuth,
  createYantraTaskRunner,
  type RoutingGoal
} from '@project-yantra/yantra-sdk';

export const ATLAS_MDC_APP_ID = 'mdc';
export const ATLAS_MDC_CACHE_FOLDER = 'mdc_cache';

export const yantraAuth = new YantraAuth({
  appId: ATLAS_MDC_APP_ID
});

export const yantraStorage = new ByodStorage({
  auth: yantraAuth,
  appFolderName: ATLAS_MDC_CACHE_FOLDER
});

export const yantraVault = new VaultManager({
  storage: yantraStorage,
  appId: ATLAS_MDC_APP_ID,
  cacheFolderName: ATLAS_MDC_CACHE_FOLDER
});

export const yantraRunner = createYantraTaskRunner({
  vaultManager: yantraVault,
  appId: ATLAS_MDC_APP_ID
});

export const DEFAULT_ROUTING_GOAL: RoutingGoal = 'fast';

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
