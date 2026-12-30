'use client';

import type { ProductSKU } from '@/config/catalog';
import {
  PairingPanel,
  ProvenancePanel,
  VesselDetailPanel,
} from './StudioGalleryPanels';
import { TOTAL_PANELS, useStudioGallery } from './useStudioGallery';

export interface StudioGalleryProps {
  sku: ProductSKU;
}

export function StudioGallery({ sku }: StudioGalleryProps) {
  const {
    trackRef,
    skewTargetRef,
    activeIndex,
    isDragging,
    clearProgrammaticTarget,
    goToPanel,
    handleScroll,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
  } = useStudioGallery();

  return (
    <section
      id="studio-gallery"
      aria-label="Atelier studio notes gallery"
      data-active-panel={activeIndex}
      className="relative z-20 border-t border-hairline bg-cream py-14 md:py-20"
    >
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 md:px-12">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-5">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-ink-muted">
              Studio Notes · {sku.labelConfig.batchCode}
            </p>
            <h2 className="mt-1 font-serif text-3xl text-ink sm:text-4xl">
              Provenance &amp; Craft
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => goToPanel(activeIndex - 1)}
              disabled={activeIndex === 0}
              aria-label="Previous panel"
              className="rounded-full border border-ink/25 px-4 py-1.5 text-[11px] uppercase tracking-[0.16em] text-ink transition-colors hover:bg-ink hover:text-cream disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-ink"
            >
              Prev
            </button>

            <div className="flex items-center gap-2">
              {[0, 1, 2].map((panelIdx) => {
                const isActive = activeIndex === panelIdx;
                return (
                  <button
                    key={panelIdx}
                    type="button"
                    onClick={() => goToPanel(panelIdx)}
                    aria-label={`Go to panel ${panelIdx + 1}`}
                    aria-current={isActive ? 'true' : undefined}
                    className={`h-2.5 rounded-full transition-all ${
                      isActive
                        ? 'w-7 bg-terracotta'
                        : 'w-2.5 bg-ink/25 hover:bg-ink/50'
                    }`}
                  />
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => goToPanel(activeIndex + 1)}
              disabled={activeIndex === TOTAL_PANELS - 1}
              aria-label="Next panel"
              className="rounded-full border border-ink/25 px-4 py-1.5 text-[11px] uppercase tracking-[0.16em] text-ink transition-colors hover:bg-ink hover:text-cream disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-ink"
            >
              Next
            </button>
          </div>
        </div>

        <div
          ref={trackRef}
          role="region"
          aria-label="Studio notes panels"
          tabIndex={0}
          onScroll={handleScroll}
          onWheel={clearProgrammaticTarget}
          onKeyDown={(event) => {
            if (event.key === 'ArrowRight') {
              event.preventDefault();
              goToPanel(activeIndex + 1);
            } else if (event.key === 'ArrowLeft') {
              event.preventDefault();
              goToPanel(activeIndex - 1);
            }
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`mt-8 flex overflow-x-auto cursor-grab active:cursor-grabbing focus:outline-none focus-visible:ring-1 focus-visible:ring-ink/40 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
            isDragging
              ? 'snap-none'
              : 'snap-x snap-mandatory scroll-smooth motion-reduce:scroll-auto'
          }`}
        >
          <div
            ref={skewTargetRef}
            className={`flex w-full shrink-0 ${isDragging ? 'will-change-transform' : ''}`}
          >
            <ProvenancePanel sku={sku} />
            <VesselDetailPanel sku={sku} />
            <PairingPanel sku={sku} />
          </div>
        </div>
      </div>
    </section>
  );
}
