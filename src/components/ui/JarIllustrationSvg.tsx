'use client';

import type { ProductSKU } from '@/config/catalog';

export interface JarIllustrationSvgProps {
  sku: ProductSKU;
  formatIndex?: 0 | 1;
  className?: string;
}

export function JarIllustrationSvg({
  sku,
  formatIndex = 0,
  className = 'w-32 h-44',
}: JarIllustrationSvgProps) {
  const isTall = formatIndex === 1;
  const formatLabel = sku.formats[formatIndex].label;
  const bodyTopY = isTall ? 52 : 66;
  const shoulderTopY = isTall ? 38 : 52;
  const lidTopY = isTall ? 18 : 32;
  const lidBottomY = isTall ? 34 : 48;
  const contentTopY = isTall ? 60 : 74;
  const labelTopY = isTall ? 94 : 104;
  const labelHeight = isTall ? 74 : 66;

  return (
    <svg
      viewBox="0 0 180 240"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label={`${sku.name} ${formatLabel} preserve jar illustration`}
    >
      {/* Subtle ground shadow */}
      <ellipse cx="90" cy="222" rx="46" ry="5.5" fill="#1C1B18" fillOpacity="0.1" />

      {/* Jar glass outer silhouette */}
      <path
        d={`M48 ${shoulderTopY + 6}
           C48 ${shoulderTopY} 54 ${shoulderTopY - 2} 60 ${shoulderTopY - 2}
           H120
           C126 ${shoulderTopY - 2} 132 ${shoulderTopY} 132 ${shoulderTopY + 6}
           L140 ${bodyTopY + 10}
           C142 ${bodyTopY + 14} 142 ${bodyTopY + 18} 142 ${bodyTopY + 24}
           V200
           C142 211 134 218 122 218
           H58
           C46 218 38 211 38 200
           V${bodyTopY + 24}
           C38 ${bodyTopY + 18} 38 ${bodyTopY + 14} 40 ${bodyTopY + 10}
           Z`}
        fill="#FBF9F4"
        stroke="#1C1B18"
        strokeWidth="1.4"
      />

      {/* Conserve contents */}
      <path
        d={`M43 ${contentTopY + 6}
           C60 ${contentTopY - 1} 120 ${contentTopY - 1} 137 ${contentTopY + 6}
           V198
           C137 207 130 212 120 212
           H60
           C50 212 43 207 43 198
           Z`}
        fill={sku.contentColor}
      />

      {/* Organic fruit / herb texture flecks */}
      <circle cx="62" cy={contentTopY + 24} r="2.2" fill="#1C1B18" fillOpacity="0.16" />
      <circle cx="114" cy={contentTopY + 18} r="2.8" fill="#1C1B18" fillOpacity="0.14" />
      <circle cx="76" cy={labelTopY + labelHeight + 18} r="2.4" fill="#1C1B18" fillOpacity="0.15" />
      <circle cx="106" cy={labelTopY + labelHeight + 14} r="2" fill="#F3F0E9" fillOpacity="0.24" />

      {/* Left vertical glass specular line */}
      <path
        d={`M48 ${bodyTopY + 18} V198`}
        stroke="#FFFFFF"
        strokeOpacity="0.55"
        strokeWidth="2.5"
        strokeLinecap="round"
      />

      {/* Matte charcoal twist-off lid */}
      <rect
        x="48"
        y={lidTopY}
        width="84"
        height={lidBottomY - lidTopY}
        rx="3"
        fill="#1C1B18"
      />
      <line
        x1="52"
        y1={lidTopY + 4}
        x2="128"
        y2={lidTopY + 4}
        stroke="#F3F0E9"
        strokeOpacity="0.22"
        strokeWidth="1"
      />
      {/* Neck glass collar */}
      <rect
        x="52"
        y={lidBottomY}
        width="76"
        height={shoulderTopY - lidBottomY + 4}
        rx="1.5"
        fill="#EDE8DC"
        stroke="#1C1B18"
        strokeWidth="1.1"
      />

      {/* Cream editorial wrap label */}
      <rect
        x="41"
        y={labelTopY}
        width="98"
        height={labelHeight}
        fill="#F3F0E9"
        stroke="#1C1B18"
        strokeWidth="1"
      />
      <rect
        x="45"
        y={labelTopY + 4}
        width="90"
        height={labelHeight - 8}
        stroke="#1C1B18"
        strokeOpacity="0.35"
        strokeWidth="0.6"
      />

      {/* Label micro brand */}
      <text
        x="90"
        y={labelTopY + 14}
        textAnchor="middle"
        fill="#1C1B18"
        fontSize="5.5"
        letterSpacing="1.8"
        fontWeight="600"
      >
        ATELIER VERGER
      </text>

      {/* Label title lines */}
      <text
        x="90"
        y={labelTopY + (isTall ? 32 : 29)}
        textAnchor="middle"
        fill="#1C1B18"
        fontSize="11.5"
        fontFamily="Georgia, serif"
      >
        {sku.titleLines[0]}
      </text>
      <text
        x="90"
        y={labelTopY + (isTall ? 44 : 40)}
        textAnchor="middle"
        fill="#1C1B18"
        fontSize="9.5"
        fontFamily="Georgia, serif"
        fontStyle="italic"
      >
        {sku.titleLines[1]}
      </text>

      {/* Accent rule */}
      <line
        x1="58"
        y1={labelTopY + (isTall ? 52 : 47)}
        x2="122"
        y2={labelTopY + (isTall ? 52 : 47)}
        stroke={sku.labelConfig.accentColor}
        strokeWidth="1.4"
      />

      {/* Format & batch stamp */}
      <text
        x="90"
        y={labelTopY + (isTall ? 63 : 57)}
        textAnchor="middle"
        fill="#5C584F"
        fontSize="5.5"
        letterSpacing="1.1"
      >
        {`${formatLabel} · ${sku.labelConfig.harvestYear}`}
      </text>
    </svg>
  );
}
