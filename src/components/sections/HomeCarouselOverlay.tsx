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
import {
  CarouselCaption,
  CarouselControls,
  CarouselDial,
  CarouselPosters,
} from './HomeCarouselParts';

const STEP_DEG = 360 / ATELIER_CATALOG.length;
const DRAG_STEP_PX = 95;
const DRAG_THRESHOLD_PX = 24;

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
  const isTransitioning = mode === 'transitioning';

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
    const bridge = useSceneBridge.getState();
    if (bridge.mode === 'transitioning') return;
    const clamped = wrapIndex(nextIndex);
    bridge.setActiveSku(ATELIER_CATALOG[clamped].id);
    bridge.setCarouselProgress(clamped);
  }, []);

  const navigateRef = useRef(navigateToSku);
  useEffect(() => {
    navigateRef.current = navigateToSku;
  }, [navigateToSku]);

  useEffect(() => {
    isNavigatingRef.current = false;
  }, [activeSkuId]);

  useEffect(() => {
    const onSelectEvent = (event: Event) => {
      const custom = event as CustomEvent<{ slug?: string }>;
      if (custom.detail?.slug) {
        navigateRef.current(custom.detail.slug);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (document.querySelector('[aria-modal=true]') || isNavigatingRef.current) return;
      const currentId = useSceneBridge.getState().activeSkuId;
      const currentIdx = Math.max(
        0,
        ATELIER_CATALOG.findIndex((sku) => sku.id === currentId)
      );
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        selectIndex(currentIdx + 1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        selectIndex(currentIdx - 1);
      }
    };

    window.addEventListener('atelier:select-sku', onSelectEvent);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('atelier:select-sku', onSelectEvent);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectIndex]);

  useEffect(() => {
    let turn = useSceneBridge.getState().carouselProgress;
    const applyWheelTransform = (progress: number) => {
      if (wheelSvgRef.current) {
        turn += wheelDistance(progress - turn);
        wheelSvgRef.current.style.transform = `rotate(${-(turn * STEP_DEG)}deg)`;
      }
    };

    applyWheelTransform(useSceneBridge.getState().carouselProgress);
    return useSceneBridge.subscribe((state, prevState) => {
      if (state.carouselProgress !== prevState.carouselProgress) {
        applyWheelTransform(state.carouselProgress);
      }
    });
  }, []);

  const handleDialPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (isTransitioning || !event.isPrimary || event.button > 0) return;

    const bridge = useSceneBridge.getState();
    dialDragRef.current = {
      active: true,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startProgress: bridge.carouselProgress,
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

    setDialDragDeltaPx(Math.max(-90, Math.min(90, dx)));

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
      aria-label="Copperwood Seasonal Collection"
      className="collection-stage relative flex min-h-[max(100dvh,580px)] w-full flex-col justify-between overflow-clip select-none touch-pan-y"
    >
      <div
        key={activeSku.id + '-light'}
        className="studio-light"
        style={{
          backgroundImage: `radial-gradient(ellipse at 50% 58%, #fffcf5 5%, ${activeSku.surfaceTint} 70%, transparent 100%)`,
        }}
      />

      <CarouselCaption
        activeSku={activeSku}
        isTransitioning={isTransitioning}
        onExplore={navigateToSku}
      />

      {(webglFailed || !isCanvasReady) && (
        <CarouselPosters
          activeIndex={activeIndex}
          webglFailed={webglFailed}
          reducedMotion={reducedMotion}
          dialDragDeltaPx={dialDragDeltaPx}
          wasMoved={() => dialDragRef.current.moved}
          onPointerDown={handleDialPointerDown}
          onPointerMove={handleDialPointerMove}
          onPointerUp={handleDialPointerUp}
          onSelectIndex={selectIndex}
          onExplore={navigateToSku}
        />
      )}

      <div className="relative mt-auto w-full pt-2">
        <CarouselDial
          wheelSvgRef={wheelSvgRef}
          isTransitioning={isTransitioning}
          isDraggingDial={isDraggingDial}
          onPointerDown={handleDialPointerDown}
          onPointerMove={handleDialPointerMove}
          onPointerUp={handleDialPointerUp}
        />
        <CarouselControls
          activeIndex={activeIndex}
          isTransitioning={isTransitioning}
          isDraggingDial={isDraggingDial}
          isTouch={isTouch}
          webglFailed={webglFailed}
          onSelectIndex={selectIndex}
        />
      </div>
    </section>
  );
}
