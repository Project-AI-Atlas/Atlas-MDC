import React from 'react';
import { ATLAS_BRAND_COLORS, ATLAS_TYPOGRAPHY } from '../theme/atlasTypography';

interface AtlasMdcLogoProps {
  compact?: boolean;
  theme?: 'dark' | 'light';
  subtitle?: string;
  className?: string;
}

/**
 * Corporate ATLAS umbrella mark with nested MDC Configurator module badge.
 * Strictly enterprise-branded (no consumer/Sutra styling).
 */
export const AtlasMdcLogo: React.FC<AtlasMdcLogoProps> = ({
  compact = false,
  theme = 'dark',
  subtitle,
  className = ''
}) => {
  const isDark = theme === 'dark';
  const primaryText = isDark ? 'text-white' : 'text-[#002870]';
  const subText = isDark ? 'text-slate-400' : 'text-slate-500';
  const badgeBg = isDark
    ? 'bg-white/10 text-slate-100 border-white/15'
    : 'bg-[#002870]/10 text-[#002870] border-[#002870]/20';

  return (
    <div className={`inline-flex items-center gap-2.5 min-w-0 select-none ${className}`}>
      <svg
        width="32"
        height="32"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-8 h-8 flex-shrink-0"
        aria-label="ATLAS MDC"
      >
        <rect
          width="32"
          height="32"
          rx="8"
          fill={isDark ? '#0A2E6E' : ATLAS_BRAND_COLORS.deepNavy}
        />
        <rect
          x="1"
          y="1"
          width="30"
          height="30"
          rx="7"
          stroke={isDark ? 'rgba(255,255,255,0.16)' : 'rgba(0,40,112,0.2)'}
          strokeWidth="1"
        />
        <path
          d="M16 6.5L24.5 24H20.4L18.7 20.2H13.3L11.6 24H7.5L16 6.5Z"
          fill="#FFFFFF"
        />
        <rect
          x="13.2"
          y="15.8"
          width="5.6"
          height="2.6"
          rx="1"
          fill={ATLAS_BRAND_COLORS.brandOrange}
        />
        <circle cx="24.5" cy="8.5" r="2" fill={ATLAS_BRAND_COLORS.brandOrange} />
      </svg>

      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="flex items-center gap-1.5">
            <span
              className={`text-sm font-black tracking-[0.14em] uppercase ${primaryText}`}
              style={{ fontFamily: ATLAS_TYPOGRAPHY.ui.displayFont }}
            >
              ATLAS
            </span>
            <span
              className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold tracking-wider uppercase border ${badgeBg}`}
            >
              MDC
            </span>
          </div>
          {subtitle && (
            <div className={`text-[10px] truncate mt-0.5 ${subText}`}>{subtitle}</div>
          )}
        </div>
      )}
    </div>
  );
};

interface DualLogoHeaderProps {
  clientLogoDataUrl?: string;
  clientName?: string;
  theme?: 'dark' | 'light';
}

/**
 * Renders ATLAS | MDC alongside an optional Client Logo without ever
 * replacing the primary ATLAS/MDC brand lockup.
 */
export const DualLogoHeader: React.FC<DualLogoHeaderProps> = ({
  clientLogoDataUrl,
  clientName,
  theme = 'light'
}) => {
  return (
    <div className="inline-flex items-center gap-3 min-w-0">
      <AtlasMdcLogo theme={theme} />
      {clientLogoDataUrl && (
        <>
          <span
            className={`h-6 w-px flex-shrink-0 ${
              theme === 'dark' ? 'bg-white/20' : 'bg-slate-300'
            }`}
            aria-hidden="true"
          />
          <div className="inline-flex items-center gap-2 min-w-0">
            <img
              src={clientLogoDataUrl}
              alt={clientName ? `${clientName} logo` : 'Client logo'}
              className="h-7 max-w-[120px] w-auto object-contain rounded bg-white px-1.5 py-0.5 border border-slate-200"
            />
          </div>
        </>
      )}
    </div>
  );
};
