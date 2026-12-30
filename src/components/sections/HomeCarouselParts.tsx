'use client';

import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { ATELIER_CATALOG, type ProductSKU } from '@/config/catalog';
import { wrapIndex } from '@/lib/carousel';
import { JarIllustrationSvg } from '@/components/ui/JarIllustrationSvg';

const TICK_ANGLES = Array.from({ length: 48 }, (_, i) => i * 7.5);

function formatEur(amount: number): string {
  return `€${amount.toFixed(2)}`;
}

interface CaptionProps {
  activeSku: ProductSKU;
  isTransitioning: boolean;
  onExplore: (slug: string) => void;
}

export function CarouselCaption({
  activeSku,
  isTransitioning,
  onExplore,
}: CaptionProps) {
  return (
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

          <h1
            key={activeSku.id}
            className="mt-1.5 font-serif font-medium leading-[.99] tracking-[-0.035em] text-terracotta"
          >
            {activeSku.titleLines[0]} <em>{activeSku.titleLines[1]}</em>
          </h1>

          <p
            key={activeSku.id + '-subtitle'}
            className="mx-auto mt-1.5 max-w-lg text-xs leading-snug text-ink-muted sm:text-sm"
          >
            {activeSku.subtitle}
          </p>
        </div>
        <div className="mt-3 pointer-events-auto">
          <button
            type="button"
            onClick={() => onExplore(activeSku.slug)}
            className="explore-jar inline-flex items-center gap-3 rounded-full border border-ink bg-ink px-5 py-2.5 text-[11px] font-medium uppercase tracking-[0.18em] text-cream transition-colors hover:border-terracotta hover:bg-terracotta"
          >
            Explore Jar
            <svg
              width="16"
              height="12"
              viewBox="0 0 16 12"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
            >
              <path d="M0 6h15M10 1l5 5-5 5" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}

interface PostersProps {
  activeIndex: number;
  webglFailed: boolean;
  reducedMotion: boolean;
  dialDragDeltaPx: number;
  wasMoved: () => boolean;
  onPointerDown: (e: ReactPointerEvent<HTMLElement>) => void;
  onPointerMove: (e: ReactPointerEvent<HTMLElement>) => void;
  onPointerUp: (e: ReactPointerEvent<HTMLElement>) => void;
  onSelectIndex: (idx: number) => void;
  onExplore: (slug: string) => void;
}

export function CarouselPosters({
  activeIndex,
  webglFailed,
  reducedMotion,
  dialDragDeltaPx,
  wasMoved,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onSelectIndex,
  onExplore,
}: PostersProps) {
  return (
    <div
      data-testid={
        webglFailed ? 'webgl-fallback-carousel' : 'initial-wheel-jar-poster'
      }
      className="jar-posters pointer-events-none absolute inset-0 z-10"
    >
      {[0, -1, 1].map((offset) => {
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
            style={{
              translate: reducedMotion
                ? undefined
                : `${dialDragDeltaPx * 0.25}px 0`,
            }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onClick={(event) => {
              if (event.detail && wasMoved()) return;
              if (offset) onSelectIndex(index);
              else onExplore(sku.slug);
            }}
          >
            <JarIllustrationSvg sku={sku} className="h-full w-full" />
          </button>
        );
      })}
    </div>
  );
}

interface DialProps {
  wheelSvgRef: RefObject<SVGSVGElement | null>;
  isTransitioning: boolean;
  isDraggingDial: boolean;
  onPointerDown: (e: ReactPointerEvent<HTMLElement>) => void;
  onPointerMove: (e: ReactPointerEvent<HTMLElement>) => void;
  onPointerUp: (e: ReactPointerEvent<HTMLElement>) => void;
}

export function CarouselDial({
  wheelSvgRef,
  isTransitioning,
  isDraggingDial,
  onPointerDown,
  onPointerMove,
  onPointerUp,
}: DialProps) {
  return (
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
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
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
            isDraggingDial
              ? ''
              : 'transition-transform duration-500 ease-[cubic-bezier(.22,1,.36,1)]'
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
  );
}

interface ControlsProps {
  activeIndex: number;
  isTransitioning: boolean;
  isDraggingDial: boolean;
  isTouch: boolean;
  webglFailed: boolean;
  onSelectIndex: (idx: number) => void;
}

export function CarouselControls({
  activeIndex,
  isTransitioning,
  isDraggingDial,
  isTouch,
  webglFailed,
  onSelectIndex,
}: ControlsProps) {
  const helperCopy = isDraggingDial
    ? 'Release to select preserve'
    : webglFailed
      ? 'Drag wheel or use arrows to explore'
      : 'Drag jar 360° or swipe wheel';

  return (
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
          onClick={() => onSelectIndex(activeIndex - 1)}
          aria-label="Previous preserve"
          className="pointer-events-auto wheel-arrow rounded-full border border-cream/35 bg-cobalt px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.16em] text-cream transition-colors hover:border-mustard hover:text-mustard"
        >
          <span aria-hidden="true">← </span>Prev
        </button>

        <div className="flex max-w-[46%] flex-col items-center text-center">
          <p
            data-testid="wheel-helper-copy"
            className={`text-[9px] sm:text-[10px] uppercase tracking-[0.12em] sm:tracking-[0.18em] transition-colors ${
              isDraggingDial ? 'text-mustard font-medium' : 'text-cream/85'
            } ${
              isTouch
                ? 'block'
                : 'block [@media(hover:hover)_and_(pointer:fine)]:opacity-85'
            }`}
          >
            {helperCopy}
          </p>
          <div className="pointer-events-auto flex items-center">
            {ATELIER_CATALOG.map((sku, idx) => (
              <button
                key={sku.id}
                type="button"
                onClick={() => onSelectIndex(idx)}
                aria-label={`Select ${sku.name}`}
                aria-current={idx === activeIndex ? 'true' : undefined}
                className="wheel-dot"
              />
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSelectIndex(activeIndex + 1)}
          aria-label="Next preserve"
          className="pointer-events-auto wheel-arrow rounded-full border border-cream/35 bg-cobalt px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.16em] text-cream transition-colors hover:border-mustard hover:text-mustard"
        >
          Next<span aria-hidden="true"> →</span>
        </button>
      </div>
    </div>
  );
}
