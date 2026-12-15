import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Cloud,
  Cpu,
  KeyRound,
  LogIn,
  LogOut,
  ShieldCheck,
  User
} from 'lucide-react';

export interface AccountProfile {
  name?: string;
  email?: string;
  picture?: string;
  provider?: 'google' | 'microsoft' | string;
}

interface AccountMenuProps {
  signedIn: boolean;
  vaultUnlocked: boolean;
  profile: AccountProfile | null;
  isDark?: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenKosh: () => void;
  onOpenVault: () => void;
}

function getInitials(name?: string, email?: string): string {
  const src = (name || email || '').trim();
  if (!src) return 'MD';
  const parts = src.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

export const AccountMenu: React.FC<AccountMenuProps> = ({
  signedIn,
  vaultUnlocked,
  profile,
  isDark = false,
  onSignIn,
  onSignOut,
  onOpenKosh,
  onOpenVault
}) => {
  const [open, setOpen] = useState(false);
  const [imgErr, setImgErr] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setImgErr(false);
  }, [profile?.picture]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  if (!signedIn) {
    return (
      <button
        type="button"
        onClick={onSignIn}
        className="inline-flex items-center gap-1.5 pl-1.5 pr-3 py-1 rounded-full navy-bg hover:opacity-95 text-white text-[11px] font-extrabold tracking-wide transition flex-shrink-0"
        title="Sign in to Google Drive or Microsoft OneDrive"
      >
        <span className="w-6 h-6 rounded-full bg-white/15 flex items-center justify-center">
          <User className="w-3.5 h-3.5" />
        </span>
        <LogIn className="w-3.5 h-3.5" />
        <span>Sign In</span>
      </button>
    );
  }

  const displayName =
    profile?.name ||
    (profile?.email ? profile.email.split('@')[0] : '') ||
    'Account';
  const providerLabel =
    profile?.provider === 'microsoft'
      ? 'OneDrive Connected'
      : 'Google Drive Connected';

  return (
    <div ref={containerRef} className="relative flex-shrink-0">
      <button
        type="button"
        onClick={() => setOpen(prev => !prev)}
        className={`inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full border transition ${
          isDark
            ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-100'
            : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-800'
        }`}
        title={`${displayName} • ${providerLabel}`}
      >
        {profile?.picture && !imgErr ? (
          <img
            src={profile.picture}
            alt={displayName}
            referrerPolicy="no-referrer"
            onError={() => setImgErr(true)}
            className="w-6 h-6 rounded-full object-cover border border-slate-200"
          />
        ) : (
          <div className="w-6 h-6 rounded-full navy-bg text-white text-[10px] font-black flex items-center justify-center">
            {getInitials(profile?.name, profile?.email)}
          </div>
        )}
        <span className="hidden sm:inline text-[11px] font-bold max-w-[110px] truncate">
          {displayName}
        </span>
        <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          className={`absolute right-0 mt-2 w-64 max-w-[calc(100vw-1.5rem)] rounded-2xl shadow-2xl border z-50 overflow-hidden ${
            isDark
              ? 'bg-[#0F172A] border-slate-700 text-slate-100'
              : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
          <div
            className={`px-3.5 py-3 border-b flex items-center gap-2.5 ${
              isDark ? 'border-slate-800 bg-slate-900/70' : 'border-slate-100 bg-slate-50/80'
            }`}
          >
            {profile?.picture && !imgErr ? (
              <img
                src={profile.picture}
                alt={displayName}
                referrerPolicy="no-referrer"
                onError={() => setImgErr(true)}
                className="w-9 h-9 rounded-full object-cover border border-slate-200 flex-shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-full navy-bg text-white text-xs font-black flex items-center justify-center flex-shrink-0">
                {getInitials(profile?.name, profile?.email)}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-xs font-extrabold truncate">{displayName}</div>
              {profile?.email && (
                <div className="text-[10px] text-slate-400 truncate">{profile.email}</div>
              )}
              <div className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-[9px] font-bold">
                <Cloud className="w-2.5 h-2.5" />
                <span>{providerLabel}</span>
              </div>
            </div>
          </div>

          <div className="p-1.5 space-y-0.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenKosh();
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                isDark ? 'hover:bg-slate-800 text-slate-200' : 'hover:bg-slate-100 text-slate-700'
              }`}
            >
              <Cpu className="w-4 h-4 text-[#1C38F5]" />
              <span className="flex-1 text-left">AI Models & Routing</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenVault();
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                isDark ? 'hover:bg-slate-800 text-slate-200' : 'hover:bg-slate-100 text-slate-700'
              }`}
            >
              <KeyRound className="w-4 h-4 coral-text" />
              <span className="flex-1 text-left">API Key Vault</span>
              <span
                className={`inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded ${
                  vaultUnlocked
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                }`}
              >
                {vaultUnlocked && <ShieldCheck className="w-2.5 h-2.5" />}
                {vaultUnlocked ? 'Open' : 'Locked'}
              </span>
            </button>
          </div>

          <div
            className={`p-1.5 border-t ${
              isDark ? 'border-slate-800' : 'border-slate-100'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onSignOut();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
