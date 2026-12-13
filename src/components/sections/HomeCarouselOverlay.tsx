'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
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
  const show2dCenterJar = webglFailed || !isCanvasReady;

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
    startedOnCenterJar: false,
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
    const total = ATELIER_CATALOG.length;
    const clamped = ((nextIndex % total) + total) % total;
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
    const applyWheelTransform = (progress: number) => {
      if (wheelSvgRef.current) {
        wheelSvgRef.current.style.transform = `rotate(${-(progress * STEP_DEG)}deg)`;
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

  const handleDialPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (isTransitioning || event.button > 0) return;
    const target = event.target as Element | null;
    if (target?.closest('button')) return;

    const bridge = useSceneBridge.getState();
    const startProgress = Math.max(
      0,
      Math.min(ATELIER_CATALOG.length - 1, bridge.carouselProgress)
    );

    dialDragRef.current = {
      active: true,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startProgress,
      moved: false,
      startedOnCenterJar: Boolean(target?.closest('[data-wheel-center-jar]')),
    };

    setIsDraggingDial(true);
    setDialDragDeltaPx(0);
    bridge.setCursorState('drag');
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleDialPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dialDragRef.current;
    if (!drag.active || event.pointerId !== drag.pointerId) return;

    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 5) {
      drag.moved = true;
    }

    const clampedOffset = Math.max(-90, Math.min(90, dx));
    setDialDragDeltaPx(clampedOffset);

    const maxIdx = ATELIER_CATALOG.length - 1;
    const nextProgress = Math.max(
      0,
      Math.min(maxIdx, drag.startProgress - dx / DRAG_STEP_PX)
    );
    const nearestIdx = Math.max(0, Math.min(maxIdx, Math.round(nextProgress)));
    const bridge = useSceneBridge.getState();
    bridge.setCarouselProgress(nextProgress);
    const sku = ATELIER_CATALOG[nearestIdx];
    if (sku && bridge.activeSkuId !== sku.id) {
      bridge.setActiveSku(sku.id);
    }
  };

  const handleDialPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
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

    if (!drag.moved) {
      const snappedIdx = Math.max(
        0,
        Math.min(ATELIER_CATALOG.length - 1, Math.round(drag.startProgress))
      );
      selectIndex(snappedIdx);
      if (webglFailed && drag.startedOnCenterJar) {
        navigateToSku(activeSku.slug);
      }
      return;
    }

    const dx = event.clientX - drag.startX;
    const maxIdx = ATELIER_CATALOG.length - 1;
    const startIdx = Math.max(0, Math.min(maxIdx, Math.round(drag.startProgress)));
    let targetIdx = Math.max(
      0,
      Math.min(maxIdx, Math.round(bridge.carouselProgress))
    );

    if (Math.abs(dx) >= DRAG_THRESHOLD_PX && targetIdx === startIdx) {
      targetIdx = Math.max(
        0,
        Math.min(maxIdx, startIdx + (dx < 0 ? 1 : -1))
      );
    }

    selectIndex(targetIdx);
  };

  return (
    <section
      aria-label="Atelier Verger Seasonal Collection"
      className="relative flex min-h-screen w-full flex-col justify-between overflow-x-clip select-none"
    >
      {/* Top-band compact editorial caption — stays cleanly above active jar lid */}
      <div className="relative z-20 mx-auto w-full max-w-[1440px] px-5 pt-16 sm:px-8 md:px-12 md:pt-[72px] pointer-events-none">
        <div
          className={`mx-auto flex max-w-2xl flex-col items-center text-center transition-opacity duration-300 ${
            isTransitioning ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] uppercase tracking-[0.2em] text-ink-muted sm:text-[11px]">
            <span>{activeSku.category}</span>
            <span aria-hidden="true" className="text-ink/30">
              ·
            </span>
            <span>{activeSku.origin}</span>
            <span aria-hidden="true" className="text-ink/30">
              ·
            </span>
            <span className="font-medium text-ink tabular-nums">
              {activeSku.formats[0].label} —{' '}
              {formatEur(activeSku.formats[0].priceEur)}
            </span>
          </div>

          <h1 className="mt-1.5 font-serif text-3xl font-normal leading-[0.98] tracking-[-0.02em] text-terracotta sm:text-4xl md:text-[2.75rem]">
            {activeSku.name}
          </h1>

          <p className="mt-1 max-w-lg text-xs leading-snug text-ink-muted sm:text-sm">
            {activeSku.subtitle}
          </p>

          <div className="mt-3 pointer-events-auto">
            <button
              type="button"
              onClick={() => navigateToSku(activeSku.slug)}
              className="rounded-full border border-ink bg-ink px-5 py-1.5 text-[11px] font-medium uppercase tracking-[0.18em] text-cream transition-colors hover:border-terracotta hover:bg-terracotta"
            >
              Explore Jar
            </button>
          </div>
        </div>
      </div>

      {/* 2D Fallback Carousel Strip — ONLY rendered when WebGL fails */}
      {webglFailed && (
        <div
          data-testid="webgl-fallback-carousel"
          className="relative z-20 mx-auto my-auto flex w-full max-w-6xl items-end justify-start gap-3 overflow-x-auto px-4 py-2 snap-x snap-mandatory md:grid md:grid-cols-6 md:items-stretch md:gap-4 md:overflow-visible md:px-8 lg:gap-5 pointer-events-auto"
        >
          {ATELIER_CATALOG.map((sku, idx) => {
            const isActive = sku.id === activeSku.id;
            return (
              <button
                key={sku.id}
                type="button"
                onClick={() => {
                  if (isActive) {
                    navigateToSku(sku.slug);
                  } else {
                    selectIndex(idx);
                  }
                }}
                className={`group flex w-32 shrink-0 snap-start flex-col items-center justify-between rounded-sm border p-3 transition-transform duration-200 md:w-full ${
                  isActive
                    ? 'scale-[1.03] border-ink bg-cream'
                    : 'border-hairline bg-cream/70 opacity-80 hover:opacity-100'
                }`}
              >
                <JarIllustrationSvg
                  sku={sku}
                  className="h-32 w-24 sm:h-36 sm:w-28 md:h-36 md:w-24 lg:h-40 lg:w-28"
                />
                <span className="mt-2 font-serif text-sm leading-tight text-ink">
                  {sku.titleLines[0]}
                </span>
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
            className={`relative h-[215px] w-[520px] sm:h-[250px] sm:w-[640px] md:h-[275px] md:w-[760px] pointer-events-auto cursor-grab active:cursor-grabbing select-none transition-transform duration-200 ${
              isDraggingDial ? 'scale-[1.015]' : 'scale-100'
            }`}
          >
          <svg
            ref={wheelSvgRef}
            viewBox="0 0 600 600"
            aria-hidden="true"
            className={`pointer-events-none h-[520px] w-[520px] sm:h-[640px] sm:w-[640px] md:h-[760px] md:w-[760px] will-change-transform ${
              isDraggingDial ? '' : 'transition-transform duration-300 ease-out'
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
              r="210"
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

            {/* 6 SKU index markers around the disc */}
            {ATELIER_CATALOG.map((sku, idx) => {
              const deg = idx * (360 / ATELIER_CATALOG.length);
              return (
                <g key={sku.id} transform={`rotate(${deg} 300 300)`}>
                  <circle cx="300" cy="54" r="3.5" fill="#E5AB2E" />
                  <text
                    x="300"
                    y="72"
                    textAnchor="middle"
                    fill="#F3F0E9"
                    fontSize="11"
                    letterSpacing="2"
                  >
                    {`0${idx + 1}`}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Center active jar SVG immediately on initial load & when WebGL is inactive */}
          {show2dCenterJar && (
            <div
              data-wheel-center-jar
              data-testid={
                webglFailed ? 'wheel-center-jar' : 'initial-wheel-jar-poster'
              }
              style={{
                transform: `translate3d(${(dialDragDeltaPx * 0.28).toFixed(1)}px, 0, 0) rotate(${(
                  dialDragDeltaPx * 0.06
                ).toFixed(2)}deg) scale(${isDraggingDial ? 1.05 : 1})`,
              }}
              className={`absolute inset-x-0 bottom-[62px] sm:bottom-[66px] md:bottom-[68px] flex justify-center pointer-events-auto motion-reduce:transition-none motion-reduce:transform-none ${
                isDraggingDial ? '' : 'transition-transform duration-300 ease-out'
              }`}
            >
              <JarIllustrationSvg
                sku={activeSku}
                className="h-20 w-[60px] sm:h-24 sm:w-[72px] md:h-28 md:w-[84px]"
              />
            </div>
          )}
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
          <div className="mx-auto flex max-w-[1440px] items-end justify-between px-4 pb-5 sm:px-8 sm:pb-6 md:px-12">
          <button
            type="button"
            onClick={() => selectIndex(activeIndex - 1)}
            aria-label="Previous preserve"
            className="pointer-events-auto rounded-full border border-cream/35 bg-cobalt/90 px-4 py-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-cream transition-colors hover:border-mustard hover:text-mustard"
          >
            Prev
          </button>

          <div className="flex flex-col items-center gap-2 pb-0.5 text-center">
            <p
              data-testid="wheel-helper-copy"
              className={`text-[10px] uppercase tracking-[0.18em] transition-colors ${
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
            <div className="pointer-events-auto flex items-center gap-1.5">
              {ATELIER_CATALOG.map((sku, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={sku.id}
                    type="button"
                    onClick={() => selectIndex(idx)}
                    aria-label={`Select ${sku.name}`}
                    aria-current={isActive ? 'true' : undefined}
                    className={`h-2 rounded-full transition-all ${
                      isActive
                        ? 'w-6 bg-mustard'
                        : 'w-2 bg-cream/45 hover:bg-cream/80'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => selectIndex(activeIndex + 1)}
            aria-label="Next preserve"
            className="pointer-events-auto rounded-full border border-cream/35 bg-cobalt/90 px-4 py-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-cream transition-colors hover:border-mustard hover:text-mustard"
          >
            Next
          </button>
          </div>
        </div>
      </div>
    </section>
  );
}
