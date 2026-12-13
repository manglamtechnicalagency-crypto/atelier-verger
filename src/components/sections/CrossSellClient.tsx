'use client';

import dynamic from 'next/dynamic';
import type { ProductSKU } from '@/config/catalog';
import { useSceneBridge } from '@/lib/scene-bridge';
import { MoreProductsGrid } from '@/components/sections/MoreProductsGrid';
import { JarIllustrationSvg } from '@/components/ui/JarIllustrationSvg';

const JarThumbnailView = dynamic(
  () =>
    import('@/components/webgl/JarThumbnailView').then(
      (m) => m.JarThumbnailView
    ),
  { ssr: false }
);

export interface CrossSellClientProps {
  currentSku: ProductSKU;
}

export function CrossSellClient({ currentSku }: CrossSellClientProps) {
  const isCanvasReady = useSceneBridge((s) => s.isCanvasReady);
  const isLowPower = useSceneBridge((s) => s.isLowPower);
  const webglFailed = useSceneBridge((s) => s.webglFailed);

  const useWebglThumbnails = isCanvasReady && !isLowPower && !webglFailed;

  return (
    <MoreProductsGrid
      currentSku={currentSku}
      renderThumbnail={(sku, isHovered) =>
        useWebglThumbnails ? (
          <JarThumbnailView
            sku={sku}
            isHovered={isHovered}
            className="h-44 w-full"
          />
        ) : (
          <JarIllustrationSvg
            sku={sku}
            formatIndex={0}
            className={`h-40 w-28 transition-transform duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none motion-reduce:transform-none ${
              isHovered ? 'rotate-[15deg]' : 'rotate-0'
            }`}
          />
        )
      }
    />
  );
}
