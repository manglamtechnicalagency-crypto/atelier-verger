'use client';

import { useEffect } from 'react';
import type { ProductSKU } from '@/config/catalog';
import { useCartStore } from '@/lib/cart-store';
import { useSceneBridge } from '@/lib/scene-bridge';
import { useScrollChoreography } from '@/hooks/useScrollChoreography';
import { JarIllustrationSvg } from '@/components/ui/JarIllustrationSvg';

export interface ProductHeroProps {
  sku: ProductSKU;
}

function formatEur(amount: number): string {
  return `€${amount.toFixed(2)}`;
}

export function ProductHero({ sku }: ProductHeroProps) {
  useScrollChoreography();

  const selectedFormatIndex = useSceneBridge((s) => s.selectedFormatIndex);
  const dragRotationY = useSceneBridge((s) => s.dragRotationY);
  const dragRotationX = useSceneBridge((s) => s.dragRotationX);
  const zoomLevel = useSceneBridge((s) => s.zoomLevel);
  const isCanvasReady = useSceneBridge((s) => s.isCanvasReady);
  const webglFailed = useSceneBridge((s) => s.webglFailed);
  const isTouch = useSceneBridge((s) => s.viewport.isTouch);
  const show2dHeroJar = webglFailed || !isCanvasReady;

  const isBackView = Math.cos(dragRotationY) < 0;
  const isZoomed = zoomLevel > 1.08;
  const isTransformed =
    Math.abs(dragRotationY) > 0.08 || Math.abs(dragRotationX) > 0.04 || isZoomed;

  useEffect(() => {
    const bridge = useSceneBridge.getState();
    if (bridge.activeSkuId !== sku.id) {
      bridge.setActiveSku(sku.id);
      bridge.setFormatIndex(0, sku.formats[0].scaleY);
    }
    if (bridge.mode === 'carousel') {
      bridge.setMode('detail');
    }
  }, [sku]);

  const activeFormat = sku.formats[selectedFormatIndex] ?? sku.formats[0];

  const handleSelectFormat = (idx: 0 | 1) => {
    const fmt = sku.formats[idx];
    useSceneBridge.getState().setFormatIndex(idx, fmt.scaleY);
  };

  const handleFlipLabel = () => {
    const bridge = useSceneBridge.getState();
    bridge.setDragRotationY(isBackView ? 0 : Math.PI);
  };

  const handleToggleZoom = () => {
    const bridge = useSceneBridge.getState();
    bridge.setZoomLevel(isZoomed ? 1.0 : 1.3);
  };

  const handleResetView = () => {
    const bridge = useSceneBridge.getState();
    bridge.setDragRotationY(0);
    bridge.setDragRotationX(0);
    bridge.setZoomLevel(1.0);
  };

  const handleAddToBag = () => {
    const cart = useCartStore.getState();
    cart.addItem(sku, selectedFormatIndex, 1);
    cart.openDrawer();
  };

  return (
    <section
      aria-label={`${sku.name} hero`}
      className="relative flex min-h-[max(660px,96dvh)] md:min-h-[max(700px,94dvh)] flex-col justify-between px-5 sm:px-8 md:px-12"
    >
      {/* Top editorial headline zone — NO z-index on wrappers or <h1> so Line 1 z-[5] sits behind <SceneCanvas /> (z-10) and Line 2 z-20 sits in front */}
      <div className="mx-auto w-full max-w-[1440px] pt-16 md:pt-[72px]">
        {/* Mobile micro metadata row */}
        <div className="relative z-20 mb-2 flex items-center justify-between text-[10px] uppercase tracking-[0.18em] text-ink-muted md:hidden">
          <span>{sku.category}</span>
          <span>{sku.origin}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] md:items-start md:gap-8">
          {/* Left Category metadata */}
          <div className="relative z-20 hidden md:block pt-1">
            <p className="text-[10px] uppercase tracking-[0.2em] text-ink-muted">
              Category
            </p>
            <p className="mt-1 text-xs uppercase tracking-[0.14em] text-ink">
              {sku.category}
            </p>
          </div>

          {/* Split-layer two-line display H1 */}
          <h1
            aria-label={sku.name}
            className="text-center font-serif font-normal text-terracotta leading-[0.92] tracking-[-0.02em] text-[2.25rem] sm:text-5xl md:text-[3.25rem]"
          >
            <span data-h1-line="1" className="relative z-[5] block">
              {sku.titleLines[0]}
            </span>
            <span
              data-h1-line="2"
              className="relative z-20 block italic pointer-events-none"
            >
              {sku.titleLines[1]}
            </span>
          </h1>

          {/* Right Origin metadata */}
          <div className="relative z-20 hidden md:block pt-1 text-right">
            <p className="text-[10px] uppercase tracking-[0.2em] text-ink-muted">
              Origin
            </p>
            <p className="mt-1 text-xs uppercase tracking-[0.14em] text-ink">
              {sku.origin}
            </p>
          </div>
        </div>
      </div>

      {/* The camera and the loading poster share this space between the title and the controls. */}
      <div data-jar-stage className="relative z-[15] flex flex-1 items-center justify-center touch-pan-y">
        {show2dHeroJar && (
          <div
            className="absolute inset-0 flex items-center justify-center"
            data-testid={
              webglFailed ? 'webgl-fallback-hero-jar' : 'initial-hero-jar-poster'
            }
          >
            <JarIllustrationSvg
              sku={sku}
              formatIndex={selectedFormatIndex}
              className={selectedFormatIndex ? "h-[98%] max-w-[62vw]" : "h-[79%] max-w-[62vw]"}
            />
          </div>
        )}
      </div>

      {/* Lower conversion bar */}
      <div className="product-bar relative z-20 mx-auto w-full max-w-[1440px] pb-6 md:pb-8 pointer-events-none">
        <div className="flex flex-col items-center justify-between gap-4 border-t border-hairline pt-4 sm:flex-row sm:items-end">
          {/* Subtitle & Interactive 3D Inspect Controls */}
          <div className="text-center sm:text-left">
            <p className="max-w-sm text-xs leading-relaxed text-ink-muted sm:text-sm">
              {sku.subtitle}
            </p>
            {!webglFailed && (
              <div
                aria-label="3D jar inspection controls"
                className="pointer-events-auto mt-2.5 flex flex-wrap items-center justify-center gap-1.5 sm:justify-start"
              >
                <button
                  type="button"
                  onClick={handleFlipLabel}
                  aria-pressed={isBackView}
                  className={`rounded-full border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.14em] transition-colors ${
                    isBackView
                      ? 'border-ink bg-ink text-cream'
                      : 'border-ink/20 bg-cream/90 text-ink hover:border-ink'
                  }`}
                >
                  {isBackView ? 'Show Front' : 'Nutrition Back'}
                </button>
                <button
                  type="button"
                  onClick={handleToggleZoom}
                  aria-pressed={isZoomed}
                  className={`rounded-full border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.14em] transition-colors ${
                    isZoomed
                      ? 'border-cobalt bg-cobalt text-cream'
                      : 'border-ink/20 bg-cream/90 text-ink hover:border-ink'
                  }`}
                >
                  {isZoomed ? 'Zoom 1×' : 'Close-up'}
                </button>
                {isTransformed && (
                  <button
                    type="button"
                    onClick={handleResetView}
                    className="rounded-full border border-ink/20 bg-transparent px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted transition-colors hover:border-ink hover:text-ink"
                  >
                    Reset
                  </button>
                )}
              </div>
            )}
            <p
              data-testid="touch-orbit-cue"
              className={`mt-1.5 text-[10px] uppercase tracking-[0.18em] text-cobalt ${
                isTouch
                  ? 'block'
                  : 'block [@media(hover:hover)_and_(pointer:fine)]:hidden'
              }`}
            >
              360° Orbit — drag to spin &amp; tilt
            </p>
          </div>

          {/* Format selector + Add to Bag */}
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 sm:justify-end">
            <div
              role="group"
              aria-label="Jar format weight"
              className="format-toggle relative isolate inline-grid grid-cols-2 items-center rounded-full border border-ink/25 bg-cream p-0.5"
              data-format={selectedFormatIndex}
            >
              {sku.formats.map((fmt, idx) => {
                const formatIdx = idx as 0 | 1;
                const isSelected = selectedFormatIndex === formatIdx;
                return (
                  <button
                    key={fmt.label}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectFormat(formatIdx)}
                    className={`rounded-full px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.14em] transition-colors ${
                      isSelected
                        ? 'text-cream'
                        : 'text-ink hover:bg-ink/5'
                    }`}
                  >
                    {fmt.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleAddToBag}
              className="rounded-full border border-terracotta bg-terracotta px-5 py-2 text-[11px] font-medium uppercase tracking-[0.16em] text-cream transition-colors hover:border-ink hover:bg-ink"
            >
              {`Add to Bag — ${formatEur(activeFormat.priceEur)}`}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
