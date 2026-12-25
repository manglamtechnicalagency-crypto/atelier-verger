'use client';

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { ProductSKU } from '@/config/catalog';
import { computeVelocitySkew } from '@/lib/lenis-gsap';

export interface StudioGalleryProps {
  sku: ProductSKU;
}

const TOTAL_PANELS = 3;

export function StudioGallery({ sku }: StudioGalleryProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const skewTargetRef = useRef<HTMLDivElement | null>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const dragStateRef = useRef({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    lastX: 0,
    lastTime: 0,
  });
  const wakeSkew = useRef(() => {});
  const skewRef = useRef({ current: 0, target: 0 });
  const scrollVelocityRef = useRef({ lastLeft: 0, lastTime: 0 });
  const programmaticTargetRef = useRef<{ index: number; left: number } | null>(null);
  const programmaticTimeoutRef = useRef<number | null>(null);

  const clearProgrammaticTarget = () => {
    programmaticTargetRef.current = null;
    if (programmaticTimeoutRef.current !== null) {
      window.clearTimeout(programmaticTimeoutRef.current);
      programmaticTimeoutRef.current = null;
    }
  };

  const scheduleProgrammaticTimeout = (delayMs: number) => {
    if (programmaticTimeoutRef.current !== null) {
      window.clearTimeout(programmaticTimeoutRef.current);
    }
    programmaticTimeoutRef.current = window.setTimeout(() => {
      programmaticTargetRef.current = null;
      programmaticTimeoutRef.current = null;
    }, delayMs);
  };

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const handleScrollEnd = () => {
      const target = programmaticTargetRef.current;
      if (!target) return;

      clearProgrammaticTarget();
      if (track.clientWidth === 0) return;

      const settledIndex =
        Math.abs(track.scrollLeft - target.left) <= 8
          ? target.index
          : Math.max(
              0,
              Math.min(TOTAL_PANELS - 1, Math.round(track.scrollLeft / track.clientWidth))
            );
      setActiveIndex(settledIndex);
    };

    track.addEventListener('scrollend', handleScrollEnd);
    return () => {
      track.removeEventListener('scrollend', handleScrollEnd);
      if (programmaticTimeoutRef.current !== null) {
        window.clearTimeout(programmaticTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mql.matches);
    sync();
    mql.addEventListener('change', sync);
    return () => mql.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      if (skewTargetRef.current) {
        skewTargetRef.current.style.transform = 'skewX(0deg)';
      }
      return;
    }

    let rafId = 0;
    const tick = () => {
      const s = skewRef.current;
      s.target *= 0.86;
      s.current += (s.target - s.current) * 0.22;
      if (Math.abs(s.current) < 0.01) s.current = 0;

      if (skewTargetRef.current) {
        skewTargetRef.current.style.transform = `skewX(${s.current.toFixed(3)}deg)`;
      }
      rafId = s.current || Math.abs(s.target) > .01 ? window.requestAnimationFrame(tick) : 0;
    };
    wakeSkew.current = () => {
      if (!rafId) rafId = window.requestAnimationFrame(tick);
    };
    return () => {
      wakeSkew.current = () => {};
      window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  const goToPanel = (index: number) => {
    const clamped = Math.max(0, Math.min(TOTAL_PANELS - 1, index));
    setActiveIndex(clamped);
    const track = trackRef.current;
    if (!track) return;

    const targetLeft = clamped * track.clientWidth;
    clearProgrammaticTarget();

    if (!reducedMotion && Math.abs(track.scrollLeft - targetLeft) > 8) {
      programmaticTargetRef.current = { index: clamped, left: targetLeft };
      scheduleProgrammaticTimeout(2200);
    }

    track.scrollTo({
      left: targetLeft,
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  };

  const handleScroll = () => {
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return;

    const now = performance.now();
    const dt = Math.max(8, now - scrollVelocityRef.current.lastTime);
    const dx = track.scrollLeft - scrollVelocityRef.current.lastLeft;
    scrollVelocityRef.current.lastLeft = track.scrollLeft;
    scrollVelocityRef.current.lastTime = now;

    if (!reducedMotion && Math.abs(dx) > 1) {
      const velocity = (dx / dt) * 1000;
      skewRef.current.target = computeVelocitySkew(velocity);
      wakeSkew.current();
    }

    const target = programmaticTargetRef.current;
    if (target) {
      if (Math.abs(track.scrollLeft - target.left) <= 8) {
        clearProgrammaticTarget();
        setActiveIndex(target.index);
      } else {
        scheduleProgrammaticTimeout(1200);
      }
      return;
    }

    const nextIdx = Math.round(track.scrollLeft / track.clientWidth);
    const clamped = Math.max(0, Math.min(TOTAL_PANELS - 1, nextIdx));
    if (clamped !== activeIndex) {
      setActiveIndex(clamped);
    }
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    clearProgrammaticTarget();
    if (event.pointerType === 'touch') return;
    const track = trackRef.current;
    if (!track) return;

    dragStateRef.current = {
      active: true,
      startX: event.clientX,
      startScrollLeft: track.scrollLeft,
      lastX: event.clientX,
      lastTime: performance.now(),
    };
    setIsDragging(true);
    track.style.scrollBehavior = 'auto';
    track.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    const track = trackRef.current;
    if (!drag.active || !track) return;

    const deltaX = event.clientX - drag.startX;
    track.scrollLeft = drag.startScrollLeft - deltaX;

    const now = performance.now();
    const dt = Math.max(8, now - drag.lastTime);
    const stepX = event.clientX - drag.lastX;
    drag.lastX = event.clientX;
    drag.lastTime = now;

    if (!reducedMotion) {
      const velocity = -(stepX / dt) * 1000;
      skewRef.current.target = computeVelocitySkew(velocity);
      wakeSkew.current();
    }
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active) return;
    drag.active = false;
    setIsDragging(false);
    const track = trackRef.current;
    if (track) {
      track.style.scrollBehavior = '';
      if (track.hasPointerCapture(event.pointerId)) {
        track.releasePointerCapture(event.pointerId);
      }
    }
  };

  return (
    <section
      id="studio-gallery"
      aria-label="Atelier studio notes gallery"
      data-active-panel={activeIndex}
      className="relative z-20 border-t border-hairline bg-cream py-14 md:py-20"
    >
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 md:px-12">
        {/* Section header + controls */}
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

        {/* Scrollable & pointer-draggable 3-panel track */}
        <div
          ref={trackRef}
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
            className="flex w-full shrink-0 will-change-transform"
          >
            {/* Panel 1: Harvest & Provenance */}
            <article className="w-full shrink-0 snap-start grid grid-cols-1 gap-8 border border-hairline p-6 sm:p-10 md:grid-cols-12 md:items-center">
              <div className="md:col-span-5">
                <p className="text-[11px] uppercase tracking-[0.2em] text-ink-muted">
                  01 / 03 · Harvest &amp; Provenance
                </p>
                <h3 className="mt-3 font-serif text-3xl leading-tight text-ink">
                  {sku.origin}
                </h3>
                <p className="mt-4 text-sm leading-relaxed text-ink-muted">
                  {sku.description}
                </p>
                <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-hairline pt-4 text-xs">
                  <div>
                    <dt className="text-[10px] uppercase tracking-[0.16em] text-ink-muted">
                      Lot Reference
                    </dt>
                    <dd className="mt-1 font-medium text-ink">
                      {sku.labelConfig.batchCode}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-[0.16em] text-ink-muted">
                      Harvest Vintage
                    </dt>
                    <dd className="mt-1 font-medium text-ink">
                      {sku.labelConfig.harvestYear}
                    </dd>
                  </div>
                </dl>
              </div>

              <div
                className="md:col-span-7 flex items-center justify-center border border-hairline p-8"
                style={{ backgroundColor: sku.surfaceTint }}
              >
                <svg
                  viewBox="0 0 420 240"
                  className="w-full max-w-md"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  role="img"
                  aria-label={`Botanical provenance plate for ${sku.name}`}
                >
                  <rect
                    x="12"
                    y="12"
                    width="396"
                    height="216"
                    stroke="#1C1B18"
                    strokeOpacity="0.25"
                    strokeWidth="1"
                  />
                  <circle
                    cx="210"
                    cy="116"
                    r="64"
                    fill={sku.contentColor}
                    fillOpacity="0.88"
                  />
                  <circle
                    cx="210"
                    cy="116"
                    r="82"
                    stroke="#1C1B18"
                    strokeOpacity="0.35"
                    strokeDasharray="3 4"
                  />
                  <path
                    d="M126 116 H294 M210 34 V198"
                    stroke="#1C1B18"
                    strokeOpacity="0.22"
                    strokeWidth="0.8"
                  />
                  <text
                    x="210"
                    y="114"
                    textAnchor="middle"
                    fill="#F3F0E9"
                    fontSize="16"
                    fontFamily="Georgia, serif"
                  >
                    {sku.titleLines[0]}
                  </text>
                  <text
                    x="210"
                    y="133"
                    textAnchor="middle"
                    fill="#F3F0E9"
                    fontSize="12"
                    fontFamily="Georgia, serif"
                    fontStyle="italic"
                  >
                    {sku.labelConfig.harvestYear}
                  </text>
                  <text
                    x="28"
                    y="34"
                    fill="#1C1B18"
                    fontSize="9"
                    letterSpacing="2"
                  >
                    {sku.labelConfig.subtitleStamp}
                  </text>
                  <text
                    x="392"
                    y="214"
                    textAnchor="end"
                    fill="#5C584F"
                    fontSize="9"
                    letterSpacing="1.6"
                  >
                    {sku.origin.toUpperCase()}
                  </text>
                </svg>
              </div>
            </article>

            {/* Panel 2: Glass & Brass Detail */}
            <article className="w-full shrink-0 snap-start grid grid-cols-1 gap-8 border border-hairline p-6 sm:p-10 md:grid-cols-12 md:items-center">
              <div className="md:col-span-5">
                <p className="text-[11px] uppercase tracking-[0.2em] text-ink-muted">
                  02 / 03 · Glass &amp; Vessel Detail
                </p>
                <h3 className="mt-3 font-serif text-3xl leading-tight text-ink">
                  250g &amp; 380g Flint Glass
                </h3>
                <p className="mt-4 text-sm leading-relaxed text-ink-muted">
                  Packed warm into thick-walled European flint glass and sealed
                  under matte charcoal twist-off caps. The taller 380g cellar
                  vessel scales body height by 1.24× while keeping the wrap
                  label proportions identical.
                </p>
                <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-hairline pt-4 text-xs">
                  <div>
                    <dt className="text-[10px] uppercase tracking-[0.16em] text-ink-muted">
                      Tasting Jar
                    </dt>
                    <dd className="mt-1 font-medium text-ink">
                      {sku.formats[0].label} · €
                      {sku.formats[0].priceEur.toFixed(2)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-[0.16em] text-ink-muted">
                      Pantry Jar
                    </dt>
                    <dd className="mt-1 font-medium text-ink">
                      {sku.formats[1].label} · €
                      {sku.formats[1].priceEur.toFixed(2)}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="md:col-span-7 flex items-center justify-center border border-hairline bg-cream p-8">
                <svg
                  viewBox="0 0 420 240"
                  className="w-full max-w-md"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  role="img"
                  aria-label="250g and 380g glass vessel specification diagram"
                >
                  {/* 250g silhouette */}
                  <rect
                    x="92"
                    y="64"
                    width="56"
                    height="12"
                    rx="2"
                    fill="#1C1B18"
                  />
                  <rect
                    x="84"
                    y="80"
                    width="72"
                    height="112"
                    rx="10"
                    stroke="#1C1B18"
                    strokeWidth="1.2"
                  />
                  <rect
                    x="88"
                    y="108"
                    width="64"
                    height="48"
                    fill={sku.contentColor}
                    fillOpacity="0.22"
                    stroke="#1C1B18"
                    strokeWidth="0.8"
                  />
                  <text
                    x="120"
                    y="214"
                    textAnchor="middle"
                    fill="#1C1B18"
                    fontSize="10"
                    letterSpacing="1.6"
                  >
                    250G · 1.00×
                  </text>

                  {/* 380g silhouette */}
                  <rect
                    x="262"
                    y="40"
                    width="56"
                    height="12"
                    rx="2"
                    fill="#1C1B18"
                  />
                  <rect
                    x="254"
                    y="56"
                    width="72"
                    height="136"
                    rx="10"
                    stroke="#1C1B18"
                    strokeWidth="1.2"
                  />
                  <rect
                    x="258"
                    y="92"
                    width="64"
                    height="56"
                    fill={sku.contentColor}
                    fillOpacity="0.22"
                    stroke="#1C1B18"
                    strokeWidth="0.8"
                  />
                  <text
                    x="290"
                    y="214"
                    textAnchor="middle"
                    fill="#1C1B18"
                    fontSize="10"
                    letterSpacing="1.6"
                  >
                    380G · 1.24×
                  </text>

                  {/* Caliper dashed baseline */}
                  <line
                    x1="54"
                    y1="192"
                    x2="366"
                    y2="192"
                    stroke="#2954B8"
                    strokeDasharray="3 3"
                  />
                </svg>
              </div>
            </article>

            {/* Panel 3: Pantry Pairing */}
            <article className="w-full shrink-0 snap-start grid grid-cols-1 gap-8 border border-hairline p-6 sm:p-10 md:grid-cols-12 md:items-center">
              <div className="md:col-span-5">
                <p className="text-[11px] uppercase tracking-[0.2em] text-ink-muted">
                  03 / 03 · Pantry Pairing
                </p>
                <h3 className="mt-3 font-serif text-3xl leading-tight text-ink">
                  At the Table
                </h3>
                <p className="mt-4 text-sm leading-relaxed text-ink">
                  {sku.tips}
                </p>
                <p className="mt-3 text-xs leading-relaxed text-ink-muted">
                  {sku.shelfLife}
                </p>
              </div>

              <div
                className="md:col-span-7 flex items-center justify-center border border-hairline p-8"
                style={{ backgroundColor: sku.surfaceTint }}
              >
                <svg
                  viewBox="0 0 420 240"
                  className="w-full max-w-md"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  role="img"
                  aria-label="Table pairing composition"
                >
                  <circle
                    cx="210"
                    cy="120"
                    r="86"
                    fill="#F3F0E9"
                    stroke="#1C1B18"
                    strokeWidth="1.1"
                  />
                  <circle
                    cx="210"
                    cy="120"
                    r="62"
                    stroke="#1C1B18"
                    strokeOpacity="0.25"
                    strokeWidth="0.9"
                  />
                  <circle
                    cx="210"
                    cy="120"
                    r="28"
                    fill={sku.contentColor}
                    fillOpacity="0.85"
                  />
                  <text
                    x="210"
                    y="192"
                    textAnchor="middle"
                    fill="#5C584F"
                    fontSize="8.5"
                    letterSpacing="1.8"
                  >
                    {`${sku.labelConfig.nutritionPer100g.energyKcal} KCAL / 100G`}
                  </text>
                </svg>
              </div>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}
