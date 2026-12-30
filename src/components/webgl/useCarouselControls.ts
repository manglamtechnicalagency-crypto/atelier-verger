'use client';

import { useEffect, type RefObject } from 'react';
import * as THREE from 'three';
import { ATELIER_CATALOG } from '@/config/catalog';
import { useSceneBridge } from '@/lib/scene-bridge';
import { wrapIndex } from '@/lib/carousel';

export interface JarDragStart {
  x: number;
  y: number;
  lastX: number;
  lastTime: number;
  skuIndex: number;
  slug: string;
  isCenter: boolean;
}

export function isInteractiveDomTarget(target: EventTarget | null): boolean {
  if (
    typeof document !== 'undefined' &&
    document.querySelector('[aria-modal="true"]')
  ) {
    return true;
  }
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      'button, a, input, select, textarea, [role="button"], [data-cart-drawer], [data-nav-drawer], [data-wheel-dial]'
    )
  );
}

interface UseCarouselControlsParams {
  onSelectSku?: (slug: string) => void;
  rawProgressRef: RefObject<number>;
  lastBridgeProgressRef: RefObject<number>;
  lastWheelTimeRef: RefObject<number>;
  spinAngleRef: RefObject<number>;
  spinVelocityRef: RefObject<number>;
  isJarDraggingRef: RefObject<boolean>;
  jarDragStartRef: RefObject<JarDragStart | null>;
  isBgDraggingRef: RefObject<boolean>;
  bgDragLastXRef: RefObject<number>;
}

export function useCarouselControls({
  onSelectSku,
  rawProgressRef,
  lastBridgeProgressRef,
  lastWheelTimeRef,
  spinAngleRef,
  spinVelocityRef,
  isJarDraggingRef,
  jarDragStartRef,
  isBgDraggingRef,
  bgDragLastXRef,
}: UseCarouselControlsParams) {
  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      const bridge = useSceneBridge.getState();
      if (bridge.mode !== 'carousel' || e.button !== 0 || !e.isPrimary) return;
      if (isJarDraggingRef.current) return;
      if (isInteractiveDomTarget(e.target)) return;

      isBgDraggingRef.current = true;
      bgDragLastXRef.current = e.clientX;
      bridge.setCursorState('drag');
    };

    const handlePointerMove = (e: PointerEvent) => {
      const bridge = useSceneBridge.getState();
      if (bridge.mode !== 'carousel' || !e.isPrimary) return;

      if (isJarDraggingRef.current && jarDragStartRef.current) {
        const now = performance.now();
        const dx = e.clientX - jarDragStartRef.current.lastX;
        const dt = Math.max(
          0.004,
          (now - jarDragStartRef.current.lastTime) / 1000
        );
        jarDragStartRef.current.lastX = e.clientX;
        jarDragStartRef.current.lastTime = now;

        const deltaAngle = dx * 0.011;
        spinAngleRef.current += deltaAngle;
        spinVelocityRef.current = THREE.MathUtils.clamp(
          deltaAngle / dt,
          -14,
          14
        );
        bridge.setDragRotationY(spinAngleRef.current);
        return;
      }

      if (isBgDraggingRef.current) {
        const dx = e.clientX - bgDragLastXRef.current;
        bgDragLastXRef.current = e.clientX;
        const nextProgress = wrapIndex(rawProgressRef.current - dx * 0.0055);
        rawProgressRef.current = nextProgress;
        lastBridgeProgressRef.current = nextProgress;
        lastWheelTimeRef.current = performance.now();
        bridge.setCarouselProgress(nextProgress);

        const nearestIdx = wrapIndex(Math.round(nextProgress));
        const nearestSku = ATELIER_CATALOG[nearestIdx];
        if (nearestSku && bridge.activeSkuId !== nearestSku.id) {
          bridge.setActiveSku(nearestSku.id);
        }
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!e.isPrimary) return;
      const bridge = useSceneBridge.getState();

      if (isJarDraggingRef.current && jarDragStartRef.current) {
        const info = jarDragStartRef.current;
        const travel = Math.hypot(e.clientX - info.x, e.clientY - info.y);
        isJarDraggingRef.current = false;
        jarDragStartRef.current = null;
        bridge.setCursorState('default');

        if (
          e.type === 'pointercancel' ||
          performance.now() - info.lastTime > 90
        ) {
          spinVelocityRef.current = 0;
        }
        if (e.type === 'pointerup' && travel < 6 && bridge.mode === 'carousel') {
          spinVelocityRef.current = 0;
          if (!info.isCenter) {
            rawProgressRef.current = info.skuIndex;
            lastBridgeProgressRef.current = info.skuIndex;
            bridge.setCarouselProgress(info.skuIndex);
            bridge.setActiveSku(ATELIER_CATALOG[info.skuIndex].id);
          } else {
            onSelectSku?.(info.slug);
            window.dispatchEvent(
              new CustomEvent('atelier:select-sku', {
                detail: { slug: info.slug },
              })
            );
          }
        }
        return;
      }

      if (isBgDraggingRef.current) {
        isBgDraggingRef.current = false;
        bridge.setCursorState('default');
        const snapped = wrapIndex(Math.round(rawProgressRef.current));
        rawProgressRef.current = snapped;
        lastBridgeProgressRef.current = snapped;
        bridge.setCarouselProgress(snapped);
        const targetSku = ATELIER_CATALOG[snapped];
        if (targetSku) {
          bridge.setActiveSku(targetSku.id);
        }
      }
    };

    const handleWheel = (e: WheelEvent) => {
      const bridge = useSceneBridge.getState();
      if (bridge.mode !== 'carousel') return;
      if (isInteractiveDomTarget(e.target)) return;

      if (e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      if (Math.abs(e.deltaX) < 0.5) return;

      const nextProgress = wrapIndex(rawProgressRef.current + e.deltaX * 0.0022);
      rawProgressRef.current = nextProgress;
      lastBridgeProgressRef.current = nextProgress;
      lastWheelTimeRef.current = performance.now();
      bridge.setCarouselProgress(nextProgress);

      const nearestIdx = wrapIndex(Math.round(nextProgress));
      const nearestSku = ATELIER_CATALOG[nearestIdx];
      if (nearestSku && bridge.activeSkuId !== nearestSku.id) {
        bridge.setActiveSku(nearestSku.id);
      }
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    window.addEventListener('wheel', handleWheel, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('wheel', handleWheel);
    };
  }, [
    onSelectSku,
    rawProgressRef,
    lastBridgeProgressRef,
    lastWheelTimeRef,
    spinAngleRef,
    spinVelocityRef,
    isJarDraggingRef,
    jarDragStartRef,
    isBgDraggingRef,
    bgDragLastXRef,
  ]);
}
