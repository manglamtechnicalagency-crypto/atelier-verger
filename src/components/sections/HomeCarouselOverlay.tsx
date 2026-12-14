'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { wheelDistance, wrapIndex } from '@/lib/carousel';
import { useRouter } from 'next/navigation';
import { ATELIER_CATALOG, getSkuById, getSkuBySlug } from '@/config/catalog';
import { runSharedElementTransition } from '@/lib/lenis-gsap';
import { useSceneBridge } from '@/lib/scene-bridge';
import { JarIllustrationSvg } from '@/components/ui/JarIllustrationSvg';

const TICK_ANGLES = Array.from({ length: 48 }, (_, i) => i * 7.5);
const STEP_DEG = 360 / ATELIER_CATALOG.length;

function formatEur(amount: number): string {
  return `€${amount.toFixed(2)}`;
}

export function HomeCarouselOverlay() {
  const router = useRouter();
  const activeSkuId = useSceneBridge((s) => s.activeSkuId);
  const mode = useSceneBridge((s) => s.mode);
  const isCanvasReady = useSceneBridge((s) => s.isCanvasReady);
  const webglFailed = useSceneBridge((s) => s.webglFailed);
  const isTouch = useSceneBridge((s) => s.viewport.isTouch);
  const reducedMotion = useSceneBridge((s) => s.reducedMotion);

  const isNavigatingRef = useRef(false);
  const wheelSvgRef = useRef<SVGSVGElement | null>(null);
  const [isDraggingDial, setIsDraggingDial] = useState(false);
  const [dialDragDeltaPx, setDialDragDeltaPx] = useState(0);
  const dialDragRef = useRef({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    startProgress: 0,
    moved: false,
  });

  const activeIndex = Math.max(
    0,
    ATELIER_CATALOG.findIndex((sku) => sku.id === activeSkuId)
  );
  const activeSku = getSkuById(activeSkuId) ?? ATELIER_CATALOG[0];

  const navigateToSku = useCallback(
    (slug: string) => {
      if (isNavigatingRef.current) return;
      const target = getSkuBySlug(slug);
      if (!target) return;

      isNavigatingRef.current = true;
      useSceneBridge.getState().setActiveSku(target.id);
      runSharedElementTransition(() => {
        router.push(`/product/${target.slug}`);
      });
    },
    [router]
  );

  const selectIndex = useCallback((nextIndex: number) => {
    if (useSceneBridge.getState().mode === 'transitioning') return;
    const clamped = wrapIndex(nextIndex);
    const sku = ATELIER_CATALOG[clamped];
    const bridge = useSceneBridge.getState();
    bridge.setActiveSku(sku.id);
    bridge.setCarouselProgress(clamped);
  }, []);

  useEffect(() => {
    isNavigatingRef.current = false;
  }, [activeSkuId]);

  useEffect(() => {
    const onSelectEvent = (event: Event) => {
      const custom = event as CustomEvent<{ slug?: string }>;
      if (custom.detail?.slug) {
        navigateToSku(custom.detail.slug);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (document.querySelector('[aria-modal=true]') || isNavigatingRef.current) return;
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        selectIndex(activeIndex + 1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        selectIndex(activeIndex - 1);
      }
    };

    window.addEventListener('atelier:select-sku', onSelectEvent);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('atelier:select-sku', onSelectEvent);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeIndex, navigateToSku, selectIndex]);

  useEffect(() => {
    let turn = useSceneBridge.getState().carouselProgress;
    const applyWheelTransform = (progress: number) => {
      if (wheelSvgRef.current) {
        turn += wheelDistance(progress - turn);
        wheelSvgRef.current.style.transform = `rotate(${-(turn * STEP_DEG)}deg)`;
      }
    };

    applyWheelTransform(useSceneBridge.getState().carouselProgress);
    const unsubscribe = useSceneBridge.subscribe((state, prevState) => {
      if (state.carouselProgress !== prevState.carouselProgress) {
        applyWheelTransform(state.carouselProgress);
      }
    });
    return unsubscribe;
  }, []);

  const isTransitioning = mode === 'transitioning';
  const DRAG_STEP_PX = 95;
  const DRAG_THRESHOLD_PX = 24;

  const handleDialPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (isTransitioning || !event.isPrimary || event.button > 0) return;

    const bridge = useSceneBridge.getState();
    const startProgress = bridge.carouselProgress;

    dialDragRef.current = {
      active: true,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startProgress,
      moved: false,
      };

    setIsDraggingDial(true);
    setDialDragDeltaPx(0);
    bridge.setCursorState('drag');
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleDialPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const drag = dialDragRef.current;
    if (!drag.active || event.pointerId !== drag.pointerId) return;

    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 5) {
      drag.moved = true;
    }

    const clampedOffset = Math.max(-90, Math.min(90, dx));
    setDialDragDeltaPx(clampedOffset);

    const nextProgress = wrapIndex(drag.startProgress - dx / DRAG_STEP_PX);
    const nearestIdx = wrapIndex(Math.round(nextProgress));
    const bridge = useSceneBridge.getState();
    bridge.setCarouselProgress(nextProgress);
    const sku = ATELIER_CATALOG[nearestIdx];
    if (sku && bridge.activeSkuId !== sku.id) {
      bridge.setActiveSku(sku.id);
    }
  };

  const handleDialPointerUp = (event: ReactPointerEvent<HTMLElement>) => {
    const drag = dialDragRef.current;
    if (!drag.active || event.pointerId !== drag.pointerId) return;

    drag.active = false;
    setIsDraggingDial(false);
    setDialDragDeltaPx(0);

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    const bridge = useSceneBridge.getState();
    bridge.setCursorState('default');

    const startIdx = wrapIndex(Math.round(drag.startProgress));
    if (!drag.moved || event.type === 'pointercancel') {
      selectIndex(startIdx);
      return;
    }

    const dx = event.clientX - drag.startX;
    let targetIdx = wrapIndex(Math.round(bridge.carouselProgress));
    if (Math.abs(dx) >= DRAG_THRESHOLD_PX && targetIdx === startIdx) {
      targetIdx = startIdx + (dx < 0 ? 1 : -1);
    }
    selectIndex(targetIdx);
  };

  return (
    <section
      aria-label="Atelier Verger Seasonal Collection"
      className="collection-stage relative flex min-h-[max(100dvh,580px)] w-full flex-col justify-between overflow-clip select-none touch-pan-y"
    >
      <div
        key={activeSku.id + '-light'}
        className="studio-light"
        style={{ backgroundImage: `radial-gradient(ellipse at 50% 58%, #fffcf5 5%, ${activeSku.surfaceTint} 70%, transparent 100%)` }}
      />
      {/* Top-band compact editorial caption — stays cleanly above active jar lid */}
      <div className="relative z-20 mx-auto w-full max-w-[1440px] px-5 pt-16 sm:px-8 md:px-12 md:pt-[72px] pointer-events-none">
        <div
          className={`mx-auto flex max-w-5xl flex-col items-center text-center transition-opacity duration-300 ${
            isTransitioning ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <div aria-live="polite" aria-atomic="true" className="collection-caption">
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[9px] uppercase tracking-[0.13em] text-ink-muted sm:text-[11px] sm:tracking-[0.2em]">
              <span>{activeSku.category}</span>
              <span aria-hidden="true" className="text-ink/30">
                ·
              </span>
              <span>{activeSku.origin}</span>
              <span aria-hidden="true" className="hidden sm:inline text-ink/30">
                ·
              </span>
              <span className="w-full sm:w-auto font-medium text-ink tabular-nums">
                {activeSku.formats[0].label} —{' '}
                {formatEur(activeSku.formats[0].priceEur)}
              </span>
            </div>

            <h1 key={activeSku.id} className="mt-1.5 font-serif font-medium leading-[.99] tracking-[-0.035em] text-terracotta">
              {activeSku.titleLines[0]} <em>{activeSku.titleLines[1]}</em>
            </h1>

            <p key={activeSku.id + '-subtitle'} className="mx-auto mt-1.5 max-w-lg text-xs leading-snug text-ink-muted sm:text-sm">
              {activeSku.subtitle}
            </p>
          </div>
          <div className="mt-3 pointer-events-auto">
            <button
              type="button"
              onClick={() => navigateToSku(activeSku.slug)}
              className="explore-jar inline-flex items-center gap-3 rounded-full border border-ink bg-ink px-5 py-2.5 text-[11px] font-medium uppercase tracking-[0.18em] text-cream transition-colors hover:border-terracotta hover:bg-terracotta"
            >
              Explore Jar
              <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden="true" fill="none" stroke="currentColor"><path d="M0 6h15M10 1l5 5-5 5" /></svg>
            </button>
          </div>
        </div>
      </div>

      {(webglFailed || !isCanvasReady) && (
        <div
          data-testid={webglFailed ? 'webgl-fallback-carousel' : 'initial-wheel-jar-poster'}
          className="jar-posters pointer-events-none absolute inset-0 z-10"
        >
          {[0, -1, 1].map(offset => {
            const index = wrapIndex(activeIndex + offset);
            const sku = ATELIER_CATALOG[index];
            return (
              <button
                type="button"
                key={offset}
                aria-label={offset ? `Show ${sku.name}` : `Explore ${sku.name}`}
                data-testid={webglFailed && !offset ? 'wheel-center-jar' : undefined}
                data-side={offset}
                className="absolute pointer-events-auto"
                style={{ translate: reducedMotion ? undefined : `${dialDragDeltaPx * .25}px 0` }}
                onPointerDown={handleDialPointerDown}
                onPointerMove={handleDialPointerMove}
                onPointerUp={handleDialPointerUp}
                onPointerCancel={handleDialPointerUp}
                onClick={event => {
                  if (event.detail && dialDragRef.current.moved) return;
                  if (offset) selectIndex(index);
                  else navigateToSku(sku.slug);
                }}
              >
                <JarIllustrationSvg sku={sku} className="h-full w-full" />
              </button>
            );
          })}
        </div>
      )}

      {/* Bottom-anchored Cobalt Rotating Disc + Controls */}
      <div className="relative mt-auto w-full pt-2">
        <div
          className={`relative z-[5] flex justify-center overflow-hidden transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isTransitioning ? 'translate-y-full' : 'translate-y-0'
          }`}
        >
          <div
            data-wheel-dial
            data-testid="seasonal-wheel-dial"
            data-dragging={isDraggingDial ? 'true' : 'false'}
            role="region"
            aria-label="Interactive seasonal preserve wheel — drag horizontally to switch preserves"
            onPointerDown={handleDialPointerDown}
            onPointerMove={handleDialPointerMove}
            onPointerUp={handleDialPointerUp}
            onPointerCancel={handleDialPointerUp}
            style={{ touchAction: 'pan-y' }}
            className={`relative h-[clamp(178px,29dvh,360px)] w-[520px] shrink-0 sm:w-[640px] md:w-[820px] pointer-events-auto cursor-grab active:cursor-grabbing select-none transition-transform duration-200 ${
              isDraggingDial ? 'scale-[1.015]' : 'scale-100'
            }`}
          >
          <svg
            ref={wheelSvgRef}
            viewBox="0 0 600 600"
            aria-hidden="true"
            className={`pointer-events-none h-[520px] w-[520px] sm:h-[640px] sm:w-[640px] md:h-[820px] md:w-[820px] will-change-transform ${
              isDraggingDial ? '' : 'transition-transform duration-500 ease-[cubic-bezier(.22,1,.36,1)]'
            }`}
          >
            <circle cx="300" cy="300" r="292" fill="#2954B8" />
            <circle
              cx="300"
              cy="300"
              r="272"
              fill="none"
              stroke="#F3F0E9"
              strokeOpacity={isDraggingDial ? 0.55 : 0.25}
              strokeWidth={isDraggingDial ? '1.6' : '1'}
            />
            <circle
              cx="300"
              cy="300"
              r="200"
              fill="none"
              stroke="#E5AB2E"
              strokeOpacity={isDraggingDial ? 0.72 : 0.3}
              strokeWidth={isDraggingDial ? '1.8' : '1'}
            />

            {/* Radial graduation ticks */}
            {TICK_ANGLES.map((deg, idx) => {
              const isMajor = idx % 8 === 0;
              return (
                <line
                  key={deg}
                  x1="300"
                  y1={isMajor ? '16' : '24'}
                  x2="300"
                  y2="34"
                  stroke={isMajor ? '#E5AB2E' : '#F3F0E9'}
                  strokeOpacity={isMajor ? 0.9 : 0.4}
                  strokeWidth={isMajor ? '1.8' : '1'}
                  transform={`rotate(${deg} 300 300)`}
                />
              );
            })}

          </svg>

          </div>
        </div>

        {/* Bottom Interactive Controls: Prev / SKU Index / Touch Orbit Cue / Next */}
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-0 z-20 transition-all duration-500 ${
            isTransitioning
              ? 'translate-y-8 opacity-0'
              : 'translate-y-0 opacity-100'
          }`}
        >
          <div className="mx-auto flex max-w-[1440px] items-end justify-between px-2 pb-4 sm:px-8 sm:pb-6 md:px-12">
          <button
            type="button"
            onClick={() => selectIndex(activeIndex - 1)}
            aria-label="Previous preserve"
            className="pointer-events-auto wheel-arrow rounded-full border border-cream/35 bg-cobalt px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.16em] text-cream transition-colors hover:border-mustard hover:text-mustard"
          >
            <span aria-hidden="true">← </span>Prev
          </button>

          <div className="flex max-w-[46%] flex-col items-center text-center">
            <p
              data-testid="wheel-helper-copy"
              className={`text-[9px] sm:text-[10px] uppercase tracking-[0.12em] sm:tracking-[0.18em] transition-colors ${
                isDraggingDial
                  ? 'text-mustard font-medium'
                  : 'text-cream/85'
              } ${
                isTouch
                  ? 'block'
                  : 'block [@media(hover:hover)_and_(pointer:fine)]:opacity-85'
              }`}
            >
              {isDraggingDial
                ? 'Release to select preserve'
                : webglFailed
                  ? 'Drag wheel or use arrows to explore'
                  : 'Drag jar 360° or swipe wheel'}
            </p>
            <div className="pointer-events-auto flex items-center">
              {ATELIER_CATALOG.map((sku, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={sku.id}
                    type="button"
                    onClick={() => selectIndex(idx)}
                    aria-label={`Select ${sku.name}`}
                    aria-current={isActive ? 'true' : undefined}
                    className="wheel-dot"
                  />
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => selectIndex(activeIndex + 1)}
            aria-label="Next preserve"
            className="pointer-events-auto wheel-arrow rounded-full border border-cream/35 bg-cobalt px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.16em] text-cream transition-colors hover:border-mustard hover:text-mustard"
          >
            Next<span aria-hidden="true"> →</span>
          </button>
          </div>
        </div>
      </div>
    </section>
  );
}
