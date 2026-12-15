import React from 'react';
import { ATLAS_TYPOGRAPHY } from '../theme/atlasTypography';

interface AtlasMdcLogoProps {
  compact?: boolean;
  theme?: 'dark' | 'light';
  subtitle?: string;
}

export const AtlasMdcLogo: React.FC<AtlasMdcLogoProps> = ({
  compact = false,
  theme = 'dark',
  subtitle
}) => {
  const isDark = theme === 'dark';

  return (
    <div className="inline-flex items-center gap-2.5 min-w-0 select-none">
      <div
        className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm border border-white/15"
        style={{
          background: 'linear-gradient(135deg, var(--atlas-navy, #002870) 0%, var(--atlas-accent, #FF5539) 100%)'
        }}
      >
        <svg viewBox="0 0 24 24" className="w-4 h-4 text-white" fill="none" stroke="currentColor" strokeWidth="2.3">
          <rect x="3" y="4" width="18" height="6" rx="1.5" />
          <rect x="3" y="14" width="18" height="6" rx="1.5" />
          <circle cx="7" cy="7" r="0.8" fill="currentColor" />
          <circle cx="7" cy="17" r="0.8" fill="currentColor" />
        </svg>
      </div>

      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="flex items-center gap-1.5">
            <span
              className={`text-sm font-black tracking-wider ${
                isDark ? 'text-white' : 'text-slate-900'
              }`}
              style={{ fontFamily: ATLAS_TYPOGRAPHY.ui.displayFont }}
            >
              MDC
            </span>
            <span
              className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider ${
                isDark
                  ? 'bg-white/15 text-white'
                  : 'bg-slate-100 text-slate-700 border border-slate-200'
              }`}
            >
              STUDIO
            </span>
          </div>
          {subtitle && (
            <div
              className={`text-[10px] truncate mt-0.5 ${
                isDark ? 'text-white/70' : 'text-slate-500'
              }`}
            >
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
