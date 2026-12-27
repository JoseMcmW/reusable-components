import { brand } from '@/shared/content/brand';

const ring = (radius: number) => `M300 ${300 - radius} ${300 + radius} 300 300 ${300 + radius} ${300 - radius} 300z`;

/** Very slow rings behind the access pages, around the logo of the application when it has one. */
export function Motif() {
  return (
    <svg className="ui-motif" viewBox="0 0 600 600" fill="none" stroke="currentColor" strokeLinejoin="round" aria-hidden="true">
      <g className="ui-orbit">
        <path d={ring(290)} opacity={0.2} />
        <path d={ring(216)} opacity={0.3} />
        <circle cx="300" cy="10" r="5" fill="currentColor" stroke="none" opacity={0.6} />
      </g>
      <g className="ui-orbit ui-orbit-back">
        <path d={ring(150)} strokeWidth={1.5} opacity={0.4} />
        <circle cx="450" cy="300" r="4" fill="currentColor" stroke="none" opacity={0.7} />
      </g>
      {brand.logo ? (
        <image href={brand.logo} x="240" y="240" width="120" height="120" opacity={0.18} />
      ) : (
        <path d={ring(84)} strokeWidth={2} opacity={0.5} />
      )}
    </svg>
  );
}
