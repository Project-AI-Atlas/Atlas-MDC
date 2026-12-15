import React, { useMemo } from 'react';
import { WORLD_CARTO_FEATURES } from '../data/worldIndiaCartography';

interface GlobalSoiMapProps {
  lat: number;
  lon: number;
  cityQuery: string;
  seismicZone?: string;
}

export const GlobalSoiMap: React.FC<GlobalSoiMapProps> = ({
  lat,
  lon,
  cityQuery,
  seismicZone
}) => {
  const isIndiaSite = useMemo(() => {
    const low = (cityQuery || '').toLowerCase();
    if (low.includes('india')) return true;
    // Check if coordinates fall inside Indian subcontinent sovereign bounding box & no foreign country explicitly named
    if (
      lat >= 6.5 &&
      lat <= 37.2 &&
      lon >= 68.0 &&
      lon <= 97.5 &&
      !/pakistan|china|nepal|bhutan|bangladesh|sri lanka|myanmar/.test(low)
    ) {
      return true;
    }
    return false;
  }, [lat, lon, cityQuery]);

  // Dynamic viewport bounding box: tight focus on India subcontinent for Indian deals, or regional ±24°×18° window for global deals
  const viewBounds = useMemo(() => {
    if (isIndiaSite) {
      return { minLon: 66.0, maxLon: 99.0, minLat: 5.5, maxLat: 38.2 };
    }
    const spanLon = 36;
    const spanLat = 24;
    const cLon = Math.max(-160, Math.min(160, lon || 10));
    const cLat = Math.max(-55, Math.min(68, lat || 45));
    return {
      minLon: cLon - spanLon / 2,
      maxLon: cLon + spanLon / 2,
      minLat: cLat - spanLat / 2,
      maxLat: cLat + spanLat / 2
    };
  }, [isIndiaSite, lat, lon]);

  const W = 320;
  const H = 240;

  const projectPt = (ptLon: number, ptLat: number): [number, number] => {
    const x =
      ((ptLon - viewBounds.minLon) / (viewBounds.maxLon - viewBounds.minLon)) * W;
    const y =
      ((viewBounds.maxLat - ptLat) / (viewBounds.maxLat - viewBounds.minLat)) * H;
    return [Number(x.toFixed(1)), Number(y.toFixed(1))];
  };

  // Filter countries intersecting current viewport and build SVG paths
  const visibleCountries = useMemo(() => {
    return WORLD_CARTO_FEATURES.filter(f => {
      const [minX, minY, maxX, maxY] = f.bbox;
      return (
        maxX >= viewBounds.minLon - 3 &&
        minX <= viewBounds.maxLon + 3 &&
        maxY >= viewBounds.minLat - 3 &&
        minY <= viewBounds.maxLat + 3
      );
    }).map(f => {
      const d = f.rings
        .map(ring =>
          ring
            .map(([px, py], idx) => {
              const [sx, sy] = projectPt(px, py);
              return `${idx === 0 ? 'M' : 'L'}${sx},${sy}`;
            })
            .join(' ') + ' Z'
        )
        .join(' ');

      const isActiveCountry =
        (isIndiaSite && f.iso === 'IND') ||
        (!isIndiaSite &&
          lon >= f.bbox[0] &&
          lon <= f.bbox[2] &&
          lat >= f.bbox[1] &&
          lat <= f.bbox[3] &&
          (cityQuery || '').toLowerCase().includes(f.name.toLowerCase()));

      return {
        iso: f.iso,
        name: f.name,
        d,
        isActiveCountry: isActiveCountry || (isIndiaSite && f.iso === 'IND')
      };
    });
  }, [viewBounds, isIndiaSite, lat, lon, cityQuery]);

  const [pinX, pinY] = projectPt(lon, lat);

  // Graticule lines every 5 or 10 degrees
  const stepDeg = isIndiaSite ? 5 : 10;
  const lonLines: number[] = [];
  for (
    let g = Math.ceil(viewBounds.minLon / stepDeg) * stepDeg;
    g <= viewBounds.maxLon;
    g += stepDeg
  ) {
    lonLines.push(g);
  }
  const latLines: number[] = [];
  for (
    let g = Math.ceil(viewBounds.minLat / stepDeg) * stepDeg;
    g <= viewBounds.maxLat;
    g += stepDeg
  ) {
    latLines.push(g);
  }

  return (
    <div className="relative w-full h-[158px] rounded-xl overflow-hidden border border-slate-200 bg-[#EEF4FA]">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full"
      >
        {/* Graticule Lat/Lon Grid */}
        {lonLines.map(g => {
          const [gx] = projectPt(g, viewBounds.minLat);
          return (
            <line
              key={`lon-${g}`}
              x1={gx}
              y1={0}
              x2={gx}
              y2={H}
              stroke="#CBD5E1"
              strokeWidth="0.45"
              strokeDasharray="2 2"
            />
          );
        })}
        {latLines.map(g => {
          const [, gy] = projectPt(viewBounds.minLon, g);
          return (
            <line
              key={`lat-${g}`}
              x1={0}
              y1={gy}
              x2={W}
              y2={gy}
              stroke="#CBD5E1"
              strokeWidth="0.45"
              strokeDasharray="2 2"
            />
          );
        })}

        {/* Surrounding Neighbor / Regional Countries */}
        {visibleCountries
          .filter(c => !c.isActiveCountry)
          .map(c => (
            <path
              key={c.iso + c.name}
              d={c.d}
              fill="#F8FAFC"
              stroke="#CBD5E1"
              strokeWidth="0.75"
              strokeLinejoin="round"
            />
          ))}

        {/* Active Sovereign Country Polygon (Survey of India Compliant for IND) */}
        {visibleCountries
          .filter(c => c.isActiveCountry)
          .map(c => (
            <path
              key={`active-${c.iso}`}
              d={c.d}
              fill="#DCE6F5"
              stroke="#002870"
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
          ))}

        {/* Seismic Zone Halo & Precision Site Pin */}
        <circle cx={pinX} cy={pinY} r="20" fill="#FF5539" fillOpacity="0.14" />
        <circle cx={pinX} cy={pinY} r="9.5" fill="#FF5539" fillOpacity="0.28" />
        <circle
          cx={pinX}
          cy={pinY}
          r="4.2"
          fill="#FF5539"
          stroke="#FFFFFF"
          strokeWidth="1.6"
        />
      </svg>

      {/* Bottom-Left Lat/Lon & Cartographic Standard Badge */}
      <div className="absolute bottom-1.5 left-2 px-1.5 py-0.5 rounded bg-white/90 backdrop-blur text-[9px] font-bold text-slate-600 border border-slate-200">
        {lat.toFixed(2)}°N, {lon.toFixed(2)}°E • {isIndiaSite ? 'SOI GIS' : 'Global GIS'}
      </div>

      {seismicZone && (
        <div className="absolute top-1.5 right-2 px-1.5 py-0.5 rounded bg-white/90 backdrop-blur text-[9px] font-black navy-text border border-slate-200">
          {seismicZone}
        </div>
      )}
    </div>
  );
};
