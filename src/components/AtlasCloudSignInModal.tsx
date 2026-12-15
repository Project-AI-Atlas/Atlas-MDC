import React, { useState } from 'react';
import { Cloud, HardDrive, ShieldCheck } from 'lucide-react';
import { AtlasMdcLogo } from './AtlasMdcLogo';
import { hydrateLiveUserProfile, yantraAuth } from '../yantra/yantraClient';
import { ATLAS_TYPOGRAPHY } from '../theme/atlasTypography';

interface AtlasCloudSignInModalProps {
  onAuthenticated: () => void;
  onContinueOffline: () => void;
}

type AuthLike = {
  signInWithGoogle?: () => Promise<unknown>;
  signInWithMicrosoft?: () => Promise<unknown>;
  signIn?: (provider: 'google' | 'microsoft') => Promise<unknown>;
  login?: (provider: 'google' | 'microsoft') => Promise<unknown>;
};

export const AtlasCloudSignInModal: React.FC<AtlasCloudSignInModalProps> = ({
  onAuthenticated,
  onContinueOffline
}) => {
  const [busy, setBusy] = useState<'google' | 'microsoft' | null>(null);
  const [error, setError] = useState<string>('');

  const handleProviderSignIn = async (provider: 'google' | 'microsoft') => {
    setError('');
    setBusy(provider);
    try {
      const auth = yantraAuth as unknown as AuthLike;
      if (provider === 'google' && typeof auth.signInWithGoogle === 'function') {
        await auth.signInWithGoogle();
      } else if (provider === 'microsoft' && typeof auth.signInWithMicrosoft === 'function') {
        await auth.signInWithMicrosoft();
      } else if (typeof auth.signIn === 'function') {
        await auth.signIn(provider);
      } else if (typeof auth.login === 'function') {
        await auth.login(provider);
      } else {
        throw new Error(`Cloud sign-in provider "${provider}" is not configured.`);
      }
      await hydrateLiveUserProfile();
      onAuthenticated();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in was cancelled or failed.';
      setError(msg);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div
      className="max-w-md mx-auto py-3 px-1 space-y-5"
      style={{ fontFamily: ATLAS_TYPOGRAPHY.ui.bodyFont }}
    >
      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <AtlasMdcLogo theme="light" subtitle="Cloud Storage & Encrypted Key Vault" />
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
          <ShieldCheck className="w-3 h-3 text-[#00B290]" />
          SSO
        </span>
      </div>

      <div className="space-y-1">
        <h2
          className="text-lg font-black navy-text tracking-tight"
          style={{ fontFamily: ATLAS_TYPOGRAPHY.ui.displayFont }}
        >
          MDC Cloud Sign In
        </h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          Sign in once to unlock direct access to your Google Drive or Microsoft OneDrive deals, shared Master Catalogs, and your encrypted API Key Vault.
        </p>
      </div>

      {error && (
        <div className="px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800">
          {error}
        </div>
      )}

      <div className="space-y-2.5">
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => handleProviderSignIn('google')}
          className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 transition text-left disabled:opacity-50"
        >
          <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center flex-shrink-0">
            <Cloud className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-extrabold text-slate-900">
              {busy === 'google' ? 'Connecting to Google...' : 'Continue with Google'}
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              Google Drive & Encrypted Key Vault
            </div>
          </div>
        </button>

        <button
          type="button"
          disabled={busy !== null}
          onClick={() => handleProviderSignIn('microsoft')}
          className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 transition text-left disabled:opacity-50"
        >
          <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center flex-shrink-0">
            <Cloud className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-extrabold text-slate-900">
              {busy === 'microsoft' ? 'Connecting to Microsoft...' : 'Continue with Microsoft'}
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              Microsoft 365 & OneDrive
            </div>
          </div>
        </button>
      </div>

      <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onContinueOffline}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 transition"
        >
          <HardDrive className="w-3.5 h-3.5" />
          <span>Continue Offline (Local Device Only)</span>
        </button>
      </div>
    </div>
  );
};
