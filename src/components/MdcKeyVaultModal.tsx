import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  Unlock
} from 'lucide-react';
import {
  enrollBiometricVaultUnlock,
  getAtlasAuthSnapshot,
  getAtlasProviderWallets,
  hasBiometricVaultLock,
  isWebAuthnSupported,
  refreshAtlasOpenRouterWallet,
  rememberVaultPassphrase,
  syncMdcVaultFromCloud,
  unlockMdcVaultWithPassphrase,
  verifyBiometricAndUnlockVault,
  yantraVault
} from '../yantra/yantraClient';

interface MdcKeyVaultModalProps {
  onStatusChange: () => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
  onRequestSignIn: () => void;
}

const PROVIDERS = [
  { id: 'openrouter', label: 'OpenRouter', hint: 'Multi-model gateway (Claude, GPT, Gemini, Llama, DeepSeek)', placeholder: 'sk-or-v1-...' },
  { id: 'google', label: 'Google AI (Gemini)', hint: 'Gemini Flash & Pro models', placeholder: 'AIzaSy...' },
  { id: 'anthropic', label: 'Anthropic (Claude)', hint: 'Claude Sonnet & Haiku models', placeholder: 'sk-ant-...' },
  { id: 'openai', label: 'OpenAI', hint: 'GPT-4o & o-series models', placeholder: 'sk-proj-...' }
];

function readExistingKey(providerId: string): string {
  try {
    const vAny = yantraVault as unknown as {
      getApiKey?: (p: string) => string | null;
      getKey?: (p: string) => string | null;
      getProviderKey?: (p: string) => string | null;
    };
    return (
      vAny.getApiKey?.(providerId) ||
      vAny.getKey?.(providerId) ||
      vAny.getProviderKey?.(providerId) ||
      ''
    );
  } catch {
    return '';
  }
}

async function writeProviderKey(providerId: string, apiKey: string): Promise<void> {
  const vAny = yantraVault as unknown as {
    setApiKey?: (p: string, k: string) => Promise<void> | void;
    setKey?: (p: string, k: string) => Promise<void> | void;
    setProviderKey?: (p: string, k: string) => Promise<void> | void;
    removeApiKey?: (p: string) => Promise<void> | void;
    deleteKey?: (p: string) => Promise<void> | void;
    saveVault?: () => Promise<void> | void;
    syncToCloud?: () => Promise<void> | void;
    persist?: () => Promise<void> | void;
  };

  const trimmed = apiKey.trim();
  if (!trimmed) {
    if (typeof vAny.removeApiKey === 'function') await vAny.removeApiKey(providerId);
    else if (typeof vAny.deleteKey === 'function') await vAny.deleteKey(providerId);
    else if (typeof vAny.setApiKey === 'function') await vAny.setApiKey(providerId, '');
  } else {
    if (typeof vAny.setApiKey === 'function') await vAny.setApiKey(providerId, trimmed);
    else if (typeof vAny.setKey === 'function') await vAny.setKey(providerId, trimmed);
    else if (typeof vAny.setProviderKey === 'function') await vAny.setProviderKey(providerId, trimmed);
  }

  if (typeof vAny.saveVault === 'function') await vAny.saveVault();
  else if (typeof vAny.syncToCloud === 'function') await vAny.syncToCloud();
  else if (typeof vAny.persist === 'function') await vAny.persist();
}

export const MdcKeyVaultModal: React.FC<MdcKeyVaultModalProps> = ({
  onStatusChange,
  onNotify,
  onRequestSignIn
}) => {
  const [unlocked, setUnlocked] = useState<boolean>(() => yantraVault.isVaultUnlocked());
  const [passphrase, setPassphrase] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [rememberScope, setRememberScope] = useState<'none' | 'session' | 'device'>('session');
  const [busy, setBusy] = useState(false);
  const [syncMsg, setSyncMsg] = useState('Locating encrypted vault...');
  const [error, setError] = useState('');

  const [keyDrafts, setKeyDrafts] = useState<Record<string, string>>({});
  const [visibleKeys, setVisibleKeys] = useState<Record<string, boolean>>({});
  const [savingProvider, setSavingProvider] = useState<string | null>(null);
  const [biometricEnrolled, setBiometricEnrolled] = useState<boolean>(() => hasBiometricVaultLock());

  const authSnap = getAtlasAuthSnapshot();
  const webAuthnAvailable = isWebAuthnSupported();

  const loadKeysFromVault = () => {
    const isUnl = yantraVault.isVaultUnlocked();
    setUnlocked(isUnl);
    if (isUnl) {
      const next: Record<string, string> = {};
      PROVIDERS.forEach(p => {
        next[p.id] = readExistingKey(p.id);
      });
      setKeyDrafts(next);
    }
  };

  useEffect(() => {
    loadKeysFromVault();
    syncMdcVaultFromCloud()
      .then(info => {
        setSyncMsg(info.detail);
        loadKeysFromVault();
      })
      .catch(() => setSyncMsg('Ready to unlock or initialize vault'));
  }, []);

  const runUnlockFlow = async (allowCreate: boolean) => {
    if (!passphrase.trim()) {
      setError('Enter your vault passphrase.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const ok = await unlockMdcVaultWithPassphrase(passphrase.trim(), allowCreate);
      if (!ok) {
        setError(
          'Could not unlock existing vault with that passphrase. Check passphrase, or click "Create / Reset New Vault" below if this account has no vault yet.'
        );
        return;
      }
      rememberVaultPassphrase(passphrase.trim(), rememberScope);
      loadKeysFromVault();
      onStatusChange();
      onNotify(allowCreate ? 'Initialized & unlocked MDC API Key Vault.' : 'MDC API Key Vault unlocked.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Vault unlock failed.';
      setError(
        `${msg} — Verify your passphrase, or click "Create / Reset New Vault" if no vault exists on this Drive yet.`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    await runUnlockFlow(false);
  };

  const handleBiometricUnlock = async () => {
    setBusy(true);
    setError('');
    try {
      const ok = await verifyBiometricAndUnlockVault();
      if (ok) {
        loadKeysFromVault();
        onStatusChange();
        onNotify('Vault unlocked with device biometrics.');
      } else {
        setError('Biometric verification did not complete.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Biometric unlock failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleEnrollBiometric = async () => {
    if (!passphrase.trim()) {
      const p = window.prompt('Confirm your vault passphrase once to enable Biometric / Passkey unlock:');
      if (!p) return;
      try {
        await enrollBiometricVaultUnlock(p.trim());
        setBiometricEnrolled(true);
        onNotify('Biometric / Passkey unlock enabled on this device.');
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Could not enroll biometrics.', 'warning');
      }
      return;
    }
    try {
      await enrollBiometricVaultUnlock(passphrase.trim());
      setBiometricEnrolled(true);
      onNotify('Biometric / Passkey unlock enabled on this device.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not enroll biometrics.', 'warning');
    }
  };

  const handleSaveKey = async (providerId: string) => {
    setSavingProvider(providerId);
    try {
      await writeProviderKey(providerId, keyDrafts[providerId] || '');
      if (providerId === 'openrouter' && (keyDrafts[providerId] || '').trim()) {
        await refreshAtlasOpenRouterWallet().catch(() => {});
      }
      onStatusChange();
      onNotify(`Saved ${providerId.toUpperCase()} key to encrypted vault.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save key.', 'warning');
    } finally {
      setSavingProvider(null);
    }
  };

  const handleLockVault = () => {
    try {
      yantraVault.lockVault();
    } catch {
      // Ignore
    }
    rememberVaultPassphrase('', 'none');
    setUnlocked(false);
    onStatusChange();
    onNotify('API Key Vault locked.', 'info');
  };

  if (!unlocked) {
    return (
      <div className="max-w-md mx-auto py-2 space-y-4 text-xs">
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Cloud className="w-4 h-4 coral-text flex-shrink-0" />
            <div className="min-w-0">
              <div className="font-bold text-slate-900 truncate">
                {authSnap.signedIn
                  ? `Cloud Vault Ready (${authSnap.email || authSnap.provider || 'Connected'})`
                  : 'Local Device Vault (Not Signed In)'}
              </div>
              <div className="text-[11px] text-slate-500">
                {syncMsg}
              </div>
            </div>
          </div>
          {!authSnap.signedIn && (
            <button
              type="button"
              onClick={onRequestSignIn}
              className="px-3 py-1.5 rounded-lg navy-bg text-white font-bold flex-shrink-0"
            >
              Sign In
            </button>
          )}
        </div>

        <form onSubmit={handleUnlock} className="space-y-3.5">
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Vault Passphrase
            </label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                value={passphrase}
                onChange={e => setPassphrase(e.target.value)}
                placeholder="Enter passphrase to unlock or initialize vault..."
                className="w-full border border-slate-300 rounded-xl pl-3.5 pr-10 py-2.5 bg-white text-slate-900 font-medium focus:outline-none focus:border-slate-600"
                autoFocus
              />
              <button
                type="button"
                onClick={() => setShowPass(prev => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                title={showPass ? 'Hide passphrase' : 'Show passphrase'}
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-slate-600">Remember Unlock:</span>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              {(
                [
                  ['none', 'Don’t Remember'],
                  ['session', 'This Tab'],
                  ['device', 'This Device']
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setRememberScope(id)}
                  className={`px-2.5 py-1 rounded-md font-bold transition ${
                    rememberScope === id
                      ? 'navy-bg text-white'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 space-y-2">
              <div className="font-semibold">{error}</div>
              <button
                type="button"
                disabled={busy}
                onClick={() => runUnlockFlow(true)}
                className="px-3 py-1.5 rounded-lg bg-white border border-red-300 hover:bg-red-100 text-red-900 font-bold text-[11px]"
              >
                Create / Initialize New Vault with This Passphrase
              </button>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            <button
              type="submit"
              disabled={busy}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl coral-bg text-white font-bold shadow-sm disabled:opacity-50"
            >
              <Unlock className="w-4 h-4" />
              <span>{busy ? 'Unlocking Vault...' : 'Unlock Key Vault'}</span>
            </button>

            {webAuthnAvailable && biometricEnrolled && (
              <button
                type="button"
                disabled={busy}
                onClick={handleBiometricUnlock}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-bold text-slate-800"
                title="Unlock with Touch ID / Face ID / Windows Hello"
              >
                <Fingerprint className="w-4 h-4 coral-text" />
                <span>Biometric</span>
              </button>
            )}
          </div>
        </form>
      </div>
    );
  }

  const wallets = getAtlasProviderWallets() || {};

  return (
    <div className="space-y-4 text-xs">
      <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-emerald-700" />
          <div>
            <div className="font-black text-emerald-950">Encrypted API Key Vault Unlocked</div>
            <div className="text-[11px] text-emerald-800">
              Keys are AES-GCM encrypted and synced with your connected cloud drive.
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {webAuthnAvailable && (
            <button
              type="button"
              onClick={handleEnrollBiometric}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-100 text-emerald-950 font-bold"
            >
              <Fingerprint className="w-3.5 h-3.5" />
              <span>{biometricEnrolled ? 'Update Biometric' : 'Enable Biometric'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleLockVault}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Lock Vault</span>
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {PROVIDERS.map(p => {
          const val = keyDrafts[p.id] || '';
          const isVis = Boolean(visibleKeys[p.id]);
          const hasSaved = Boolean(readExistingKey(p.id));
          const wState = wallets[p.id] as unknown as Record<string, unknown> | undefined;
          const rem =
            typeof wState?.remaining === 'number'
              ? `$${wState.remaining.toFixed(2)}`
              : typeof wState?.balance === 'number'
                ? `$${wState.balance.toFixed(2)}`
                : null;

          return (
            <div
              key={p.id}
              className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-slate-900 flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 coral-text" />
                    <span>{p.label}</span>
                    {hasSaved && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 text-[10px] font-bold">
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        Configured
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500">{p.hint}</div>
                </div>
                {rem && (
                  <span className="px-2 py-0.5 rounded-lg bg-slate-100 font-black text-slate-800">
                    Balance: {rem}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    type={isVis ? 'text' : 'password'}
                    value={val}
                    onChange={e =>
                      setKeyDrafts(prev => ({ ...prev, [p.id]: e.target.value }))
                    }
                    placeholder={p.placeholder}
                    className="w-full border border-slate-300 rounded-lg pl-3 pr-9 py-1.5 font-mono bg-slate-50 focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setVisibleKeys(prev => ({ ...prev, [p.id]: !prev[p.id] }))
                    }
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                  >
                    {isVis ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <button
                  type="button"
                  disabled={savingProvider === p.id}
                  onClick={() => handleSaveKey(p.id)}
                  className="px-3.5 py-1.5 rounded-lg navy-bg text-white font-bold flex items-center gap-1"
                >
                  {savingProvider === p.id && <RefreshCw className="w-3 h-3 animate-spin" />}
                  <span>Save</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
