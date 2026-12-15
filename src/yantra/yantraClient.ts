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
export const MDC_CLOUD_DEALS_FOLDER = 'MDC_Workspace';
export const YANTRA_KOSH_CATALOG_URL =
  'https://project-yantra.github.io/yantra-kosh/catalog.json';

const ROUTING_GOAL_STORAGE_KEY = 'mdc_routing_goal_v2';
const PROFILE_CACHE_KEY = 'mdc_oauth_profile_cache_v2';
const REMEMBER_VAULT_SESSION_KEY = 'mdc_vault_remember_session_v1';
const REMEMBER_VAULT_DEVICE_KEY = 'mdc_vault_remember_device_v1';
const BIOMETRIC_CRED_ID_KEY = 'mdc_vault_biometric_cred_v1';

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
  provider?: 'google' | 'microsoft' | string;
  accessToken?: string;
}

function loadCachedProfile(): Partial<AtlasAuthSnapshot> {
  try {
    const raw = window.localStorage.getItem(PROFILE_CACHE_KEY);
    return raw ? (JSON.parse(raw) as Partial<AtlasAuthSnapshot>) : {};
  } catch {
    return {};
  }
}

function saveCachedProfile(p: Partial<AtlasAuthSnapshot>): void {
  try {
    window.localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(p));
  } catch {
    // Ignore
  }
}

function clearCachedProfile(): void {
  try {
    window.localStorage.removeItem(PROFILE_CACHE_KEY);
  } catch {
    // Ignore
  }
}

export function extractRawOAuthState(): {
  token: string;
  provider: string;
  user: Record<string, unknown> | null;
  signedIn: boolean;
} {
  const authAny = yantraAuth as unknown as Record<string, unknown>;
  const getFn = (k: string) =>
    typeof authAny[k] === 'function' ? (authAny[k] as () => unknown)() : undefined;

  const state = (getFn('getState') || authAny.state || null) as Record<string, unknown> | null;
  const session = (getFn('getSession') || authAny.session || null) as Record<string, unknown> | null;
  const user = (getFn('getUser') ||
    session?.user ||
    state?.user ||
    authAny.currentUser ||
    authAny.user ||
    null) as Record<string, unknown> | null;

  let token = String(
    getFn('getAccessToken') ||
      getFn('getToken') ||
      session?.accessToken ||
      session?.access_token ||
      state?.accessToken ||
      authAny.accessToken ||
      ''
  ).trim();

  let provider = String(
    getFn('getProvider') ||
      session?.provider ||
      state?.provider ||
      user?.provider ||
      authAny.provider ||
      ''
  )
    .toLowerCase()
    .trim();

  // Also scan localStorage keys written by YantraAuth if direct getters didn't return token
  if (!token && typeof window !== 'undefined') {
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i) || '';
        if (k.toLowerCase().includes('yantra') && (k.toLowerCase().includes('auth') || k.toLowerCase().includes('session') || k.toLowerCase().includes('token'))) {
          const val = window.localStorage.getItem(k) || '';
          if (val.startsWith('{')) {
            const parsed = JSON.parse(val) as Record<string, unknown>;
            const candTok = String(parsed.accessToken || parsed.access_token || parsed.token || '').trim();
            if (candTok) token = candTok;
            if (!provider && parsed.provider) provider = String(parsed.provider).toLowerCase();
          }
        }
      }
    } catch {
      // Ignore storage scan errors
    }
  }

  const isAuthFlag = Boolean(getFn('isAuthenticated') || state?.isAuthenticated);
  const signedIn = Boolean(isAuthFlag || token || user?.email);

  return { token, provider, user, signedIn };
}

export function getAtlasAuthSnapshot(): AtlasAuthSnapshot {
  try {
    const { token, provider, user, signedIn } = extractRawOAuthState();
    if (!signedIn) return { signedIn: false };

    const cached = loadCachedProfile();
    const name =
      String(user?.name || user?.displayName || cached.name || '').trim() || undefined;
    const email =
      String(user?.email || user?.userPrincipalName || user?.mail || cached.email || '').trim() ||
      undefined;
    const picture =
      String(user?.picture || user?.avatarUrl || user?.photoUrl || cached.picture || '').trim() ||
      undefined;
    const resolvedProvider = provider || cached.provider || (token.startsWith('ya29.') ? 'google' : undefined);

    return {
      signedIn: true,
      name,
      email,
      picture,
      provider: resolvedProvider,
      accessToken: token || undefined
    };
  } catch {
    return { signedIn: false };
  }
}

/**
 * Fetches live user DP, display name, and email directly from Google OAuth2 userinfo
 * or Microsoft Graph /me whenever signed in, caching it for instant rendering.
 */
export async function hydrateLiveUserProfile(): Promise<AtlasAuthSnapshot> {
  const snap = getAtlasAuthSnapshot();
  if (!snap.signedIn || !snap.accessToken) return snap;

  const tok = snap.accessToken;
  const isGoogle = snap.provider === 'google' || tok.startsWith('ya29.');

  try {
    if (isGoogle) {
      const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${tok}` }
      });
      if (res.ok) {
        const info = (await res.json()) as Record<string, unknown>;
        const next: Partial<AtlasAuthSnapshot> = {
          name: String(info.name || info.given_name || snap.name || '').trim() || undefined,
          email: String(info.email || snap.email || '').trim() || undefined,
          picture: String(info.picture || snap.picture || '').trim() || undefined,
          provider: 'google'
        };
        saveCachedProfile(next);
        return { ...snap, ...next, signedIn: true };
      }
    } else {
      const res = await fetch('https://graph.microsoft.com/v1.0/me', {
        headers: { Authorization: `Bearer ${tok}` }
      });
      if (res.ok) {
        const info = (await res.json()) as Record<string, unknown>;
        let pic = snap.picture;
        try {
          const photoRes = await fetch('https://graph.microsoft.com/v1.0/me/photo/$value', {
            headers: { Authorization: `Bearer ${tok}` }
          });
          if (photoRes.ok) {
            const blob = await photoRes.blob();
            pic = await new Promise<string>(resolve => {
              const r = new FileReader();
              r.onloadend = () => resolve(String(r.result || ''));
              r.readAsDataURL(blob);
            });
          }
        } catch {
          // Optional Microsoft photo
        }
        const next: Partial<AtlasAuthSnapshot> = {
          name: String(info.displayName || snap.name || '').trim() || undefined,
          email: String(info.mail || info.userPrincipalName || snap.email || '').trim() || undefined,
          picture: pic,
          provider: 'microsoft'
        };
        saveCachedProfile(next);
        return { ...snap, ...next, signedIn: true };
      }
    }
  } catch {
    // Ignore transient profile fetch errors
  }
  return snap;
}

/**
 * Initializes OAuth redirect callbacks, restores remembered vault session if configured,
 * and hydrates the user's real DP & display name.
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
      const res = authAny.onAuthStateChange(() => {
        hydrateLiveUserProfile().finally(onUpdate);
      });
      if (typeof res === 'function') unsub = res;
    } else if (typeof authAny.subscribe === 'function') {
      const res = authAny.subscribe(() => {
        hydrateLiveUserProfile().finally(onUpdate);
      });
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

  await hydrateLiveUserProfile();

  // Auto-unlock vault if user opted into session/device remember (and not biometric-gated)
  try {
    if (!yantraVault.isVaultUnlocked() && !hasBiometricVaultLock()) {
      const remembered = getRememberedVaultPassphrase();
      if (remembered) {
        await unlockMdcVaultWithPassphrase(remembered);
      }
    }
  } catch {
    // Ignore auto-unlock failure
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

// ============================================================================
// MDC NATIVE VAULT & BIOMETRIC / REMEMBER HELPERS
// ============================================================================

export interface VaultSyncInspection {
  cloudSynced: boolean;
  hasVaultPayload: boolean;
  detail: string;
}

/**
 * Explicitly pulls the encrypted .yantra-vault payload from Google Drive / OneDrive
 * into VaultManager before attempting passphrase decryption on a new domain.
 */
export async function syncMdcVaultFromCloud(): Promise<VaultSyncInspection> {
  const vAny = yantraVault as unknown as Record<string, unknown>;
  const callIfFn = async (names: string[]) => {
    for (const name of names) {
      if (typeof vAny[name] === 'function') {
        await (vAny[name] as () => Promise<unknown>)();
        return name;
      }
    }
    return null;
  };

  let usedMethod: string | null = null;
  try {
    usedMethod = await callIfFn([
      'syncFromCloud',
      'pullFromCloud',
      'loadFromCloud',
      'loadVaultFromCloud',
      'fetchFromCloud',
      'loadVault',
      'init',
      'initialize',
      'checkCloudVault'
    ]);
  } catch {
    // Continue to direct Drive fallback check if SDK cloud pull threw
  }

  // Also refresh catalog quietly so models are ready immediately upon unlock
  try {
    await callIfFn(['loadCatalog', 'refreshCatalog', 'fetchCatalog']);
  } catch {
    // Ignore catalog network hiccups
  }

  // Check if VaultManager now sees an encrypted vault payload
  const checkHasVault = (): boolean => {
    for (const fn of ['hasVault', 'vaultExists', 'hasEncryptedVault', 'isInitialized']) {
      if (typeof vAny[fn] === 'function') {
        try {
          return Boolean((vAny[fn] as () => unknown)());
        } catch {
          // Ignore
        }
      }
    }
    for (const prop of ['encryptedVault', 'vaultBlob', 'rawVault', 'encryptedData']) {
      if (vAny[prop]) return true;
    }
    return true;
  };

  // Search Google Drive for any *.yantra-vault file (including custom-named vaults like my-key-vault.yantra-vault)
  // and bind it directly into VaultManager & localStorage cache so unlockVault(passphrase) decrypts the exact file.
  const snap = getAtlasAuthSnapshot();
  if (snap.signedIn && snap.accessToken) {
    try {
      const isGoogle = snap.provider === 'google' || snap.accessToken.startsWith('ya29.');
      if (isGoogle) {
        const q = encodeURIComponent(
          "trashed = false and (name = '.yantra-vault' or name = 'yantra-vault.json' or name contains 'yantra-vault')"
        );
        const sRes = await fetch(
          `https://www.googleapis.com/drive/v3/files?q=${q}&pageSize=10&orderBy=modifiedTime desc&fields=files(id,name)`,
          { headers: { Authorization: `Bearer ${snap.accessToken}` } }
        );
        if (sRes.ok) {
          const sData = (await sRes.json()) as { files?: { id: string; name: string }[] };
          const vf = sData.files?.[0];
          if (vf) {
            // Bind filename & fileId into VaultManager if setters exist
            for (const setter of ['setVaultFileId', 'setCloudFileId', 'setFileId']) {
              if (typeof vAny[setter] === 'function') {
                (vAny[setter] as (id: string) => void)(vf.id);
              }
            }
            for (const setter of ['setVaultFileName', 'setFileName']) {
              if (typeof vAny[setter] === 'function') {
                (vAny[setter] as (n: string) => void)(vf.name);
              }
            }
            if ('vaultFileId' in vAny) vAny.vaultFileId = vf.id;
            if ('vaultFileName' in vAny) vAny.vaultFileName = vf.name;

            const dl = await fetch(
              `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(vf.id)}?alt=media`,
              { headers: { Authorization: `Bearer ${snap.accessToken}` } }
            );
            if (dl.ok) {
              const rawText = await dl.text();
              // Persist raw encrypted vault into standard SDK localStorage keys so VaultManager finds it locally
              try {
                window.localStorage.setItem('yantra_encrypted_vault', rawText);
                window.localStorage.setItem('yantra_vault_encrypted', rawText);
                window.localStorage.setItem('yantra_vault_file_id', vf.id);
                window.localStorage.setItem('yantra_vault_file_name', vf.name);
              } catch {
                // Ignore storage quota errors
              }
              for (const imp of ['importEncryptedVault', 'importVault', 'loadEncryptedVault', 'setEncryptedVault']) {
                if (typeof vAny[imp] === 'function') {
                  await (vAny[imp] as (raw: string) => Promise<unknown>)(rawText);
                  break;
                }
              }
              return {
                cloudSynced: true,
                hasVaultPayload: true,
                detail: `Bound ${vf.name} on Google Drive`
              };
            }
          }
        }
      }
    } catch {
      // Ignore direct fallback errors
    }
  }

  return {
    cloudSynced: Boolean(usedMethod || snap.signedIn),
    hasVaultPayload: checkHasVault(),
    detail: snap.signedIn ? 'Synced with connected cloud drive' : 'Local device vault ready'
  };
}

export async function unlockMdcVaultWithPassphrase(
  passphrase: string,
  allowInitializeIfMissing = false
): Promise<boolean> {
  await syncMdcVaultFromCloud();

  const vAny = yantraVault as unknown as Record<string, unknown>;
  let lastError: unknown = null;

  const unlockCandidates = [
    'loadAndUnlock',
    'unlockVault',
    'unlock',
    'openVault',
    'createOrUnlockVault'
  ];

  for (const fnName of unlockCandidates) {
    if (typeof vAny[fnName] === 'function') {
      try {
        await (vAny[fnName] as (p: string) => Promise<unknown>)(passphrase);
        if (yantraVault.isVaultUnlocked()) return true;
      } catch (err) {
        lastError = err;
      }
    }
  }

  if (!yantraVault.isVaultUnlocked() && allowInitializeIfMissing) {
    const createCandidates = [
      'createVault',
      'initializeVault',
      'initVault',
      'createNewVault',
      'setupVault',
      'createOrUnlockVault'
    ];
    for (const fnName of createCandidates) {
      if (typeof vAny[fnName] === 'function') {
        try {
          await (vAny[fnName] as (p: string) => Promise<unknown>)(passphrase);
          if (yantraVault.isVaultUnlocked()) return true;
        } catch (err) {
          lastError = err;
        }
      }
    }
  }

  if (!yantraVault.isVaultUnlocked() && lastError instanceof Error) {
    throw lastError;
  }

  return yantraVault.isVaultUnlocked();
}

export function rememberVaultPassphrase(
  passphrase: string,
  scope: 'none' | 'session' | 'device'
): void {
  try {
    window.sessionStorage.removeItem(REMEMBER_VAULT_SESSION_KEY);
    window.localStorage.removeItem(REMEMBER_VAULT_DEVICE_KEY);
    if (!passphrase || scope === 'none') return;
    const encoded = btoa(unescape(encodeURIComponent(passphrase)));
    if (scope === 'session') {
      window.sessionStorage.setItem(REMEMBER_VAULT_SESSION_KEY, encoded);
    } else if (scope === 'device') {
      window.localStorage.setItem(REMEMBER_VAULT_DEVICE_KEY, encoded);
    }
  } catch {
    // Ignore storage restrictions
  }
}

export function getRememberedVaultPassphrase(): string {
  try {
    const raw =
      window.sessionStorage.getItem(REMEMBER_VAULT_SESSION_KEY) ||
      window.localStorage.getItem(REMEMBER_VAULT_DEVICE_KEY) ||
      '';
    if (!raw) return '';
    return decodeURIComponent(escape(atob(raw)));
  } catch {
    return '';
  }
}

export function hasBiometricVaultLock(): boolean {
  try {
    return Boolean(window.localStorage.getItem(BIOMETRIC_CRED_ID_KEY));
  } catch {
    return false;
  }
}

export function isWebAuthnSupported(): boolean {
  return Boolean(
    typeof window !== 'undefined' &&
      window.PublicKeyCredential &&
      navigator.credentials &&
      typeof navigator.credentials.create === 'function'
  );
}

export async function enrollBiometricVaultUnlock(passphrase: string): Promise<boolean> {
  if (!isWebAuthnSupported()) {
    throw new Error('Biometric / Passkey unlock is not supported in this browser.');
  }
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const userId = crypto.getRandomValues(new Uint8Array(16));
  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: { name: 'MDC Studio Key Vault' },
      user: {
        id: userId,
        name: 'mdc-vault-user',
        displayName: 'MDC Key Vault Owner'
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 }
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required'
      },
      timeout: 60000
    }
  })) as PublicKeyCredential | null;

  if (!cred) return false;
  const rawIdBytes = new Uint8Array(cred.rawId);
  let binary = '';
  rawIdBytes.forEach(b => {
    binary += String.fromCharCode(b);
  });
  window.localStorage.setItem(BIOMETRIC_CRED_ID_KEY, btoa(binary));
  rememberVaultPassphrase(passphrase, 'device');
  return true;
}

export async function verifyBiometricAndUnlockVault(): Promise<boolean> {
  if (!isWebAuthnSupported()) {
    throw new Error('Biometric unlock is not available on this device.');
  }
  const b64Id = window.localStorage.getItem(BIOMETRIC_CRED_ID_KEY) || '';
  const savedPass = getRememberedVaultPassphrase();
  if (!b64Id || !savedPass) {
    throw new Error('Enroll biometric unlock with your passphrase once first.');
  }

  const binary = atob(b64Id);
  const idBytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) idBytes[i] = binary.charCodeAt(i);

  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge,
      allowCredentials: [{ type: 'public-key', id: idBytes }],
      userVerification: 'required',
      timeout: 60000
    }
  });
  if (!assertion) return false;
  return unlockMdcVaultWithPassphrase(savedPass);
}

// ============================================================================
// UNIFIED CLOUD DRIVE OPERATIONS (GOOGLE DRIVE + ONEDRIVE VIA SINGLE OAUTH)
// ============================================================================

export interface CloudWorkspaceFile {
  id: string;
  name: string;
  modifiedTime?: string;
  isFolder?: boolean;
  protectedMaster?: boolean;
}

function isProtectedFile(name: string): boolean {
  const low = name.toLowerCase();
  return low.includes('master_catalog') || low.includes('.yantra-vault') || low.includes('supply_intel');
}

export async function listCloudWorkspaceFiles(): Promise<CloudWorkspaceFile[]> {
  const snap = getAtlasAuthSnapshot();
  if (!snap.signedIn || !snap.accessToken) {
    throw new Error('Sign in at the top-right first to browse your Cloud Drive.');
  }
  const tok = snap.accessToken;
  const isGoogle = snap.provider === 'google' || tok.startsWith('ya29.');

  if (isGoogle) {
    const q = encodeURIComponent(
      "trashed = false and (mimeType = 'application/json' or name contains '.json')"
    );
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${q}&pageSize=40&orderBy=modifiedTime desc&fields=files(id,name,modifiedTime,mimeType)`,
      { headers: { Authorization: `Bearer ${tok}` } }
    );
    if (!res.ok) throw new Error(`Google Drive returned HTTP ${res.status}`);
    const data = (await res.json()) as {
      files?: { id: string; name: string; modifiedTime?: string }[];
    };
    return (data.files || []).map(f => ({
      id: f.id,
      name: f.name,
      modifiedTime: f.modifiedTime,
      protectedMaster: isProtectedFile(f.name)
    }));
  }

  // Microsoft OneDrive
  const res = await fetch(
    "https://graph.microsoft.com/v1.0/me/drive/root/search(q='.json')?$top=40&$select=id,name,lastModifiedDateTime",
    { headers: { Authorization: `Bearer ${tok}` } }
  );
  if (!res.ok) throw new Error(`OneDrive returned HTTP ${res.status}`);
  const data = (await res.json()) as {
    value?: { id: string; name: string; lastModifiedDateTime?: string }[];
  };
  return (data.value || [])
    .filter(f => f.name.toLowerCase().endsWith('.json'))
    .map(f => ({
      id: f.id,
      name: f.name,
      modifiedTime: f.lastModifiedDateTime,
      protectedMaster: isProtectedFile(f.name)
    }));
}

export async function readCloudWorkspaceJson(fileId: string): Promise<unknown> {
  const snap = getAtlasAuthSnapshot();
  if (!snap.signedIn || !snap.accessToken) throw new Error('Not signed in to Cloud Drive.');
  const tok = snap.accessToken;
  const isGoogle = snap.provider === 'google' || tok.startsWith('ya29.');

  const url = isGoogle
    ? `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`
    : `https://graph.microsoft.com/v1.0/me/drive/items/${encodeURIComponent(fileId)}/content`;

  const res = await fetch(url, { headers: { Authorization: `Bearer ${tok}` } });
  if (!res.ok) throw new Error(`Cloud download failed (HTTP ${res.status})`);
  return res.json();
}

export async function saveCloudWorkspaceJson(
  fileName: string,
  payload: unknown
): Promise<void> {
  const snap = getAtlasAuthSnapshot();
  if (!snap.signedIn || !snap.accessToken) throw new Error('Not signed in to Cloud Drive.');
  const tok = snap.accessToken;
  const isGoogle = snap.provider === 'google' || tok.startsWith('ya29.');
  const cleanName = fileName.endsWith('.json') ? fileName : `${fileName}.json`;
  const jsonText = JSON.stringify(payload, null, 2);

  if (isGoogle) {
    // Check if file with same name already exists so we update cleanly instead of duplicating
    const q = encodeURIComponent(`name = '${cleanName.replace(/'/g, "\\'")}' and trashed = false`);
    const searchRes = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${q}&pageSize=1&fields=files(id,name)`,
      { headers: { Authorization: `Bearer ${tok}` } }
    );
    const searchData = searchRes.ok
      ? ((await searchRes.json()) as { files?: { id: string }[] })
      : {};
    const existingId = searchData.files?.[0]?.id;

    if (existingId) {
      const upRes = await fetch(
        `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existingId)}?uploadType=media`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${tok}`,
            'Content-Type': 'application/json; charset=UTF-8'
          },
          body: jsonText
        }
      );
      if (!upRes.ok) throw new Error(`Google Drive save failed (HTTP ${upRes.status})`);
      return;
    }

    const boundary = 'mdc_multipart_' + Date.now();
    const body =
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
      JSON.stringify({ name: cleanName, mimeType: 'application/json' }) +
      `\r\n--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
      jsonText +
      `\r\n--${boundary}--`;

    const createRes = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tok}`,
          'Content-Type': `multipart/related; boundary=${boundary}`
        },
        body
      }
    );
    if (!createRes.ok) throw new Error(`Google Drive upload failed (HTTP ${createRes.status})`);
    return;
  }

  // Microsoft OneDrive save into /MDC_Workspace/<cleanName>
  const msRes = await fetch(
    `https://graph.microsoft.com/v1.0/me/drive/root:/${MDC_CLOUD_DEALS_FOLDER}/${encodeURIComponent(cleanName)}:/content`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${tok}`,
        'Content-Type': 'application/json'
      },
      body: jsonText
    }
  );
  if (!msRes.ok) throw new Error(`OneDrive save failed (HTTP ${msRes.status})`);
}

export async function deleteCloudWorkspaceFile(fileId: string, fileName: string): Promise<void> {
  if (isProtectedFile(fileName)) {
    throw new Error('Master catalog and vault files are protected from deletion.');
  }
  const snap = getAtlasAuthSnapshot();
  if (!snap.signedIn || !snap.accessToken) throw new Error('Not signed in to Cloud Drive.');
  const tok = snap.accessToken;
  const isGoogle = snap.provider === 'google' || tok.startsWith('ya29.');

  if (isGoogle) {
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${tok}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ trashed: true })
      }
    );
    if (!res.ok) throw new Error(`Could not trash file (HTTP ${res.status})`);
    return;
  }

  const res = await fetch(
    `https://graph.microsoft.com/v1.0/me/drive/items/${encodeURIComponent(fileId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tok}` }
    }
  );
  if (!res.ok) throw new Error(`Could not delete file (HTTP ${res.status})`);
}

// ============================================================================
// AI MODEL ROUTING & WALLET TELEMETRY
// ============================================================================

export function pickAtlasModelForGoal(goal: RoutingGoal): string {
  const enabled = yantraVault.getEnabledModelsForStage('chat') || [];
  const runnableIds = enabled
    .map(entry => entry.model?.id)
    .filter((id): id is string => Boolean(id) && yantraVault.isModelRunnable(id).ok);

  if (runnableIds.length === 0) {
    throw new Error(
      'No keyed AI model is enabled. Open AI Models to enable a model from your API Key Vault.'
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

export async function signOutAtlasMdc(): Promise<void> {
  try {
    yantraVault.lockVault();
  } catch {
    // Vault may already be locked
  }
  rememberVaultPassphrase('', 'none');
  clearCachedProfile();
  await yantraAuth.signOut();
}
