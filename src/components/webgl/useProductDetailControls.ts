'use client';

import { useEffect, type RefObject } from 'react';
import * as THREE from 'three';
import { useSceneBridge } from '@/lib/scene-bridge';

export function isDetailInteractiveDomTarget(
  target: EventTarget | null
): boolean {
  if (
    typeof document !== 'undefined' &&
    document.querySelector('[aria-modal="true"]')
  ) {
    return true;
  }
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      'button, a, input, select, textarea, [role="button"], [data-cart-drawer], [data-nav-drawer]'
    )
  );
}

interface UseProductDetailControlsParams {
  isDraggingRef: RefObject<boolean>;
  dragLastRef: RefObject<{ x: number; y: number; time: number }>;
  spinAngleRef: RefObject<number>;
  spinVelocityRef: RefObject<number>;
  pitchAngleRef: RefObject<number>;
}

export function useProductDetailControls({
  isDraggingRef,
  dragLastRef,
  spinAngleRef,
  spinVelocityRef,
  pitchAngleRef,
}: UseProductDetailControlsParams) {
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (!isDraggingRef.current) return;
      const bridge = useSceneBridge.getState();
      if (bridge.mode !== 'detail') return;

      const now = performance.now();
      const dx = e.clientX - dragLastRef.current.x;
      const dy = e.clientY - dragLastRef.current.y;
      const dt = Math.max(0.004, (now - dragLastRef.current.time) / 1000);
      dragLastRef.current.x = e.clientX;
      dragLastRef.current.y = e.clientY;
      dragLastRef.current.time = now;

      const deltaAngle = dx * 0.011;
      spinAngleRef.current += deltaAngle;
      spinVelocityRef.current = THREE.MathUtils.clamp(deltaAngle / dt, -14, 14);
      bridge.setDragRotationY(spinAngleRef.current);

      pitchAngleRef.current = THREE.MathUtils.clamp(
        pitchAngleRef.current + dy * 0.005,
        -0.36,
        0.46
      );
      bridge.setDragRotationX(pitchAngleRef.current);
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (!isDraggingRef.current) return;
      if (
        event.type === 'pointercancel' ||
        performance.now() - dragLastRef.current.time > 90
      ) {
        spinVelocityRef.current = 0;
      }
      isDraggingRef.current = false;
      useSceneBridge.getState().setCursorState('default');
    };

    const handleWheelZoom = (e: WheelEvent) => {
      const bridge = useSceneBridge.getState();
      if (bridge.mode !== 'detail' || !e.ctrlKey) return;
      if (isDetailInteractiveDomTarget(e.target)) return;
      e.preventDefault();
      bridge.setZoomLevel(bridge.zoomLevel - e.deltaY * 0.002);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    window.addEventListener('wheel', handleWheelZoom, { passive: false });

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('wheel', handleWheelZoom);
    };
  }, [
    isDraggingRef,
    dragLastRef,
    spinAngleRef,
    spinVelocityRef,
    pitchAngleRef,
  ]);
}
