'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { getAdjacentSkus, type ProductSKU } from '@/config/catalog';
import { JarIllustrationSvg } from '@/components/ui/JarIllustrationSvg';

export interface MoreProductsGridProps {
  currentSku: ProductSKU;
  renderThumbnail?: (sku: ProductSKU, isHovered: boolean) => ReactNode;
}

export function MoreProductsGrid({
  currentSku,
  renderThumbnail,
}: MoreProductsGridProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const adjacentSkus = getAdjacentSkus(currentSku.id, 4);

  return (
    <section
      id="more-products"
      aria-label="More preserves from Atelier Verger"
      className="relative z-auto border-t border-hairline bg-cream py-16 md:py-24"
    >
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 md:px-12">
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-hairline pb-5">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-ink-muted">
              Continue Exploring
            </p>
            <h2 className="mt-1 font-serif text-3xl text-ink sm:text-4xl">
              From the Same Pantry
            </h2>
          </div>

          <Link
            href="/"
            className="text-[11px] uppercase tracking-[0.18em] text-ink underline underline-offset-4 transition-colors hover:text-terracotta"
          >
            View All Six
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {adjacentSkus.map((sku) => {
            const isHovered = hoveredId === sku.id;
            return (
              <Link
                key={sku.id}
                href={`/product/${sku.slug}`}
                onMouseEnter={() => setHoveredId(sku.id)}
                onMouseLeave={() => setHoveredId(null)}
                onFocus={() => setHoveredId(sku.id)}
                onBlur={() => setHoveredId(null)}
                style={{
                  backgroundColor: isHovered ? sku.surfaceTint : undefined,
                }}
                className="group flex flex-col justify-between border border-hairline bg-cream p-5 transition-colors duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
              >
                <div className="flex shrink-0 items-center justify-between text-[10px] uppercase tracking-[0.18em] text-ink-muted">
                  <span>{sku.category}</span>
                  <span className="tabular-nums text-ink">
                    €{sku.formats[0].priceEur.toFixed(2)}
                  </span>
                </div>

                {/* Transparent thumbnail slot so <View.Port /> inside <SceneCanvas /> (z-10) can render 3D thumbnails cleanly */}
                <div className="relative my-5 flex h-44 w-full shrink-0 items-center justify-center bg-transparent">
                  {renderThumbnail ? (
                    renderThumbnail(sku, isHovered)
                  ) : (
                    <JarIllustrationSvg
                      sku={sku}
                      formatIndex={0}
                      className={`h-40 w-28 transition-transform duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none motion-reduce:transform-none ${
                        isHovered ? 'rotate-[15deg]' : 'rotate-0'
                      }`}
                    />
                  )}
                </div>

                <div className="flex flex-1 flex-col border-t border-hairline pt-4">
                  <h3 className="min-h-[3.5rem] font-serif text-2xl leading-tight text-ink transition-colors group-hover:text-terracotta motion-reduce:transition-none">
                    {sku.name}
                  </h3>
                  <p className="mt-auto pt-2 text-xs text-ink-muted">
                    {sku.origin}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
