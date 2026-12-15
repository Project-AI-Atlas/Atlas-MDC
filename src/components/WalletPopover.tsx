import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, RefreshCw, ShieldAlert, Wallet } from 'lucide-react';
import {
  getAtlasProviderWallets,
  getAtlasWalletLedger,
  refreshAtlasOpenRouterWallet,
  yantraVault,
  type ProviderWalletState,
  type WalletLedgerEntry
} from '../yantra/yantraClient';
import { ATLAS_TYPOGRAPHY } from '../theme/atlasTypography';

interface WalletPopoverProps {
  isDark?: boolean;
  onOpenVault?: () => void;
  onOpenKosh?: () => void;
}

function formatProviderBalance(providerId: string, state: ProviderWalletState): string {
  const rec = state as unknown as Record<string, unknown>;
  const unit = String(rec.unit || rec.currency || 'USD').toUpperCase();
  const rawVal =
    typeof rec.remaining === 'number'
      ? rec.remaining
      : typeof rec.balance === 'number'
        ? rec.balance
        : typeof rec.limitRemaining === 'number'
          ? rec.limitRemaining
          : null;

  if (rawVal === null || Number.isNaN(rawVal)) {
    return unit === 'USD' ? '—' : `— ${unit}`;
  }
  if (unit === 'USD') return `$${rawVal.toFixed(2)}`;
  if (unit === 'INR') return `₹${rawVal.toFixed(2)}`;
  if (unit === 'MINUTES') return `${rawVal.toFixed(1)} min`;
  if (unit === 'CREDITS') return `${Math.round(rawVal).toLocaleString()} cr`;
  return `${rawVal.toFixed(2)} ${unit}`;
}

function formatLedgerCost(entry: WalletLedgerEntry): string {
  const rec = entry as unknown as Record<string, unknown>;
  const usd = typeof rec.actualCostUsd === 'number' ? rec.actualCostUsd : 0;
  if (usd <= 0) return 'Free';
  if (usd < 0.01) return `$${usd.toFixed(4)}`;
  return `$${usd.toFixed(3)}`;
}

export const WalletPopover: React.FC<WalletPopoverProps> = ({
  isDark = false,
  onOpenVault,
  onOpenKosh
}) => {
  const [open, setOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [wallets, setWallets] = useState<Record<string, ProviderWalletState>>({});
  const [ledger, setLedger] = useState<WalletLedgerEntry[]>([]);
  const [unlocked, setUnlocked] = useState<boolean>(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const syncFromVault = () => {
    try {
      const isUnl = yantraVault.isVaultUnlocked();
      setUnlocked(isUnl);
      if (isUnl) {
        setWallets(getAtlasProviderWallets() || {});
        setLedger(getAtlasWalletLedger(6) || []);
      } else {
        setWallets({});
        setLedger([]);
      }
    } catch {
      setUnlocked(false);
      setWallets({});
      setLedger([]);
    }
  };

  useEffect(() => {
    syncFromVault();
  }, [open]);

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

  const handleRefreshOpenRouter = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await refreshAtlasOpenRouterWallet();
      syncFromVault();
    } catch {
      // Ignore network/key errors; keep existing state
    } finally {
      setRefreshing(false);
    }
  };

  const providerEntries = Object.entries(wallets);

  return (
    <div ref={containerRef} className="relative flex-shrink-0">
      <button
        type="button"
        onClick={() => setOpen(prev => !prev)}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-extrabold tracking-wide uppercase transition ${
          isDark
            ? 'bg-slate-800/90 hover:bg-slate-800 border-slate-700 text-slate-100'
            : 'bg-slate-50 hover:bg-slate-100 border-slate-300 text-[#002870]'
        }`}
        title="ATLAS AI Credit Passbook & Provider Balances"
      >
        <Wallet className="w-3.5 h-3.5 text-[#FF5539]" />
        <span>WALLET</span>
        <ChevronDown className={`w-3 h-3 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          className={`absolute left-0 lg:left-auto lg:right-0 mt-2 w-[300px] max-w-[calc(100vw-1.5rem)] rounded-2xl shadow-2xl border z-50 overflow-hidden ${
            isDark
              ? 'bg-[#0F172A] border-slate-700 text-slate-100'
              : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
          <div
            className={`px-3.5 py-2.5 border-b flex items-center justify-between gap-2 ${
              isDark ? 'border-slate-800 bg-slate-900/70' : 'border-slate-100 bg-slate-50/80'
            }`}
          >
            <div className="min-w-0">
              <div className="text-[11px] font-black uppercase tracking-wider">
                Credit Passbook
              </div>
              <div className="text-[10px] text-slate-400 truncate">
                {unlocked ? 'Encrypted cloud sync active' : 'Vault locked'}
              </div>
            </div>

            <button
              type="button"
              onClick={handleRefreshOpenRouter}
              disabled={!unlocked || refreshing}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold border transition ${
                isDark
                  ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-40'
                  : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-700 disabled:opacity-40'
              }`}
              title="Refresh OpenRouter live credit balance"
            >
              <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
              <span>OR Sync</span>
            </button>
          </div>

          {!unlocked ? (
            <div className="p-4 text-center space-y-2.5">
              <ShieldAlert className="w-6 h-6 text-amber-500 mx-auto" />
              <div className="text-xs font-semibold">
                Unlock your API Key Vault to view provider balances and run telemetry.
              </div>
              {onOpenVault && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenVault();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#FF5539] hover:opacity-95 text-white text-xs font-bold"
                >
                  Unlock Vault
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-200/60 dark:divide-slate-800">
              <div className="p-3 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Provider Balances
                </div>
                {providerEntries.length === 0 ? (
                  <div className="text-[11px] text-slate-400 py-1">
                    No provider wallets configured yet.
                  </div>
                ) : (
                  <div className="space-y-1">
                    {providerEntries.map(([pid, st]) => (
                      <div
                        key={pid}
                        className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs ${
                          isDark ? 'bg-slate-800/70' : 'bg-slate-50'
                        }`}
                      >
                        <span className="font-bold uppercase tracking-wide text-[11px] truncate">
                          {pid}
                        </span>
                        <span
                          className={`font-black text-[11px] ${ATLAS_TYPOGRAPHY.ui.numericClass}`}
                        >
                          {formatProviderBalance(pid, st)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-3 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Recent AI Runs
                </div>
                {ledger.length === 0 ? (
                  <div className="text-[11px] text-slate-400 py-1">No recent runs logged.</div>
                ) : (
                  <div className="space-y-1 max-h-36 overflow-y-auto pr-0.5">
                    {ledger.map((entry, idx) => {
                      const rec = entry as unknown as Record<string, unknown>;
                      const cap = String(rec.capability || 'run');
                      const model = String(rec.modelId || 'model').split('/').pop();
                      return (
                        <div
                          key={String(rec.id || idx)}
                          className="flex items-center justify-between gap-2 text-[11px] py-0.5"
                        >
                          <div className="min-w-0 truncate">
                            <span className="font-bold capitalize">{cap}</span>
                            <span className="text-slate-400"> · {model}</span>
                          </div>
                          <span
                            className={`font-bold flex-shrink-0 ${ATLAS_TYPOGRAPHY.ui.numericClass}`}
                          >
                            {formatLedgerCost(entry)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="px-3 py-2 flex items-center justify-between gap-2">
                {onOpenKosh && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onOpenKosh();
                    }}
                    className="text-[11px] font-bold text-[#1C38F5] hover:underline"
                  >
                    AI Models
                  </button>
                )}
                {onOpenVault && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onOpenVault();
                    }}
                    className="text-[11px] font-bold text-[#FF5539] hover:underline ml-auto"
                  >
                    API Vault
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
