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
  const weight = sku.formats[formatIndex].label;
  return (
    <svg
      viewBox={formatIndex === 1 ? '0 0 500 1054' : '0 0 500 850'}
      className={className}
      role="img"
      aria-label={`${sku.name} ${weight} preserve jar`}
    >
      <image href={`/jars/${sku.id}-${weight}.webp`} width="100%" height="100%" />
    </svg>
  );
}
