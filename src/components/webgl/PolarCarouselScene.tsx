'use client';

import React, { useEffect, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { ATELIER_CATALOG } from '@/config/catalog';
import { useSceneBridge } from '@/lib/scene-bridge';
import { JarMesh } from './JarMesh';

const STEP_ANGLE = 0.42;
const ARC_RADIUS = 6.5;
const ARC_Y_OFFSET = 6.95;
const MAX_INDEX = ATELIER_CATALOG.length - 1;

export interface PolarCarouselSceneProps {
  onSelectSku?: (slug: string) => void;
}

function isInteractiveDomTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      'button, a, input, select, textarea, [role="button"], [data-cart-drawer], [data-nav-drawer], [data-wheel-dial]'
    )
  );
}

export function PolarCarouselScene({ onSelectSku }: PolarCarouselSceneProps) {
  const mode = useSceneBridge((s) => s.mode);
  const webglFailed = useSceneBridge((s) => s.webglFailed);

  const slotRefs = useRef<(THREE.Group | null)[]>(
    ATELIER_CATALOG.map(() => null)
  );
  const spinRefs = useRef<(THREE.Group | null)[]>(
    ATELIER_CATALOG.map(() => null)
  );
  const opacityRefs = useRef<React.RefObject<number>[]>(
    ATELIER_CATALOG.map(() => ({ current: 1 }))
  );
  const scaleMultRefs = useRef<React.RefObject<number>[]>(
    ATELIER_CATALOG.map((_, idx) => ({ current: idx === 0 ? 1.08 : 0.78 }))
  );

  const rawProgressRef = useRef<number>(0);
  const displayProgressRef = useRef<number>(0);
  const lastBridgeProgressRef = useRef<number>(0);
  const lastWheelTimeRef = useRef<number>(0);

  // Active jar Y-axis inspection spin state
  const spinAngleRef = useRef<number>(0);
  const spinVelocityRef = useRef<number>(0);
  const isJarDraggingRef = useRef<boolean>(false);
  const jarDragStartRef = useRef<{
    x: number;
    y: number;
    lastX: number;
    lastTime: number;
    skuIndex: number;
    slug: string;
    isCenter: boolean;
  } | null>(null);

  // Background horizontal swipe drag state
  const isBgDraggingRef = useRef<boolean>(false);
  const bgDragLastXRef = useRef<number>(0);

  useEffect(() => {
    const initialProgress = useSceneBridge.getState().carouselProgress;
    rawProgressRef.current = initialProgress;
    displayProgressRef.current = initialProgress;
    lastBridgeProgressRef.current = initialProgress;
    spinAngleRef.current = useSceneBridge.getState().dragRotationY;
  }, []);

  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      const bridge = useSceneBridge.getState();
      if (bridge.mode !== 'carousel') return;
      if (isJarDraggingRef.current) return;
      if (isInteractiveDomTarget(e.target)) return;

      isBgDraggingRef.current = true;
      bgDragLastXRef.current = e.clientX;
      bridge.setCursorState('drag');
    };

    const handlePointerMove = (e: PointerEvent) => {
      const bridge = useSceneBridge.getState();
      if (bridge.mode !== 'carousel') return;

      if (isJarDraggingRef.current && jarDragStartRef.current) {
        const now = performance.now();
        const dx = e.clientX - jarDragStartRef.current.lastX;
        const dt = Math.max(0.004, (now - jarDragStartRef.current.lastTime) / 1000);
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
        const nextProgress = THREE.MathUtils.clamp(
          rawProgressRef.current - dx * 0.0055,
          0,
          MAX_INDEX
        );
        rawProgressRef.current = nextProgress;
        lastBridgeProgressRef.current = nextProgress;
        lastWheelTimeRef.current = performance.now();
        bridge.setCarouselProgress(nextProgress);

        const nearestIdx = THREE.MathUtils.clamp(
          Math.round(nextProgress),
          0,
          MAX_INDEX
        );
        const nearestSku = ATELIER_CATALOG[nearestIdx];
        if (nearestSku && bridge.activeSkuId !== nearestSku.id) {
          bridge.setActiveSku(nearestSku.id);
        }
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      const bridge = useSceneBridge.getState();

      if (isJarDraggingRef.current && jarDragStartRef.current) {
        const info = jarDragStartRef.current;
        const travel = Math.hypot(e.clientX - info.x, e.clientY - info.y);
        isJarDraggingRef.current = false;
        jarDragStartRef.current = null;
        bridge.setCursorState('default');

        if (travel < 6 && bridge.mode === 'carousel') {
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
        const snapped = THREE.MathUtils.clamp(
          Math.round(rawProgressRef.current),
          0,
          MAX_INDEX
        );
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

      const delta =
        Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 0.5) return;

      const nextProgress = THREE.MathUtils.clamp(
        rawProgressRef.current + delta * 0.0022,
        0,
        MAX_INDEX
      );
      rawProgressRef.current = nextProgress;
      lastBridgeProgressRef.current = nextProgress;
      lastWheelTimeRef.current = performance.now();
      bridge.setCarouselProgress(nextProgress);

      const nearestIdx = THREE.MathUtils.clamp(
        Math.round(nextProgress),
        0,
        MAX_INDEX
      );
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
  }, [onSelectSku]);

  useFrame(({ camera, size }, delta) => {
    const bridge = useSceneBridge.getState();
    if (bridge.mode === 'detail' || bridge.webglFailed) return;

    const dt = Math.min(delta, 0.1);
    const vw = bridge.viewport.width > 0 ? bridge.viewport.width : size.width;
    const vh =
      bridge.viewport.height > 0 ? bridge.viewport.height : size.height;

    if (camera instanceof THREE.PerspectiveCamera) {
      const aspect = vw / Math.max(1, vh);
      if (Math.abs(camera.aspect - aspect) > 1e-4) {
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
      }
    }

    if (bridge.mode === 'carousel' && Math.abs(camera.position.z - 6.6) > 0.001) {
      camera.position.z = THREE.MathUtils.damp(camera.position.z, 6.6, 10, dt);
    }

    // Detect external carouselProgress updates (e.g. Prev/Next buttons or pagination dots).
    if (Math.abs(bridge.carouselProgress - lastBridgeProgressRef.current) > 0.0001) {
      rawProgressRef.current = THREE.MathUtils.clamp(
        bridge.carouselProgress,
        0,
        MAX_INDEX
      );
      lastBridgeProgressRef.current = bridge.carouselProgress;
    }

    // Damped spring snap to nearest integer SKU index after wheel / swipe settles.
    if (
      bridge.mode === 'carousel' &&
      !isBgDraggingRef.current &&
      !isJarDraggingRef.current &&
      bridge.cursorState !== 'drag' &&
      performance.now() - lastWheelTimeRef.current > 140
    ) {
      const snapIndex = THREE.MathUtils.clamp(
        Math.round(rawProgressRef.current),
        0,
        MAX_INDEX
      );
      const diff = rawProgressRef.current - snapIndex;
      if (Math.abs(diff) >= 0.0005) {
        rawProgressRef.current = THREE.MathUtils.damp(
          rawProgressRef.current,
          snapIndex,
          9,
          dt
        );
        if (Math.abs(rawProgressRef.current - snapIndex) <= 0.0008) {
          rawProgressRef.current = snapIndex;
        }
        lastBridgeProgressRef.current = rawProgressRef.current;
        if (
          Math.abs(rawProgressRef.current - bridge.carouselProgress) > 0.0005
        ) {
          bridge.setCarouselProgress(rawProgressRef.current);
        }
      } else if (rawProgressRef.current !== snapIndex) {
        rawProgressRef.current = snapIndex;
        if (lastBridgeProgressRef.current !== snapIndex) {
          lastBridgeProgressRef.current = snapIndex;
          if (Math.abs(snapIndex - bridge.carouselProgress) > 0.0005) {
            bridge.setCarouselProgress(snapIndex);
          }
        }
      }
      const snapSku = ATELIER_CATALOG[snapIndex];
      if (snapSku && bridge.activeSkuId !== snapSku.id) {
        bridge.setActiveSku(snapSku.id);
      }
    }

    displayProgressRef.current = THREE.MathUtils.damp(
      displayProgressRef.current,
      rawProgressRef.current,
      12,
      dt
    );

    // Damped spin inertia on active jar.
    if (!isJarDraggingRef.current && Math.abs(spinVelocityRef.current) > 0.0001) {
      spinAngleRef.current += spinVelocityRef.current * dt;
      spinVelocityRef.current *= Math.exp(-5.5 * dt);
      if (Math.abs(spinVelocityRef.current) < 0.001) {
        spinVelocityRef.current = 0;
      }
      if (Math.abs(spinAngleRef.current - bridge.dragRotationY) > 0.0005) {
        bridge.setDragRotationY(spinAngleRef.current);
      }
    } else if (!isJarDraggingRef.current) {
      spinAngleRef.current = bridge.dragRotationY;
    }

    const displayProgress = displayProgressRef.current;
    const isTransitioning = bridge.mode === 'transitioning';
    const transitionT = THREE.MathUtils.clamp(bridge.transitionProgress, 0, 1);

    for (let i = 0; i < ATELIER_CATALOG.length; i += 1) {
      const slot = slotRefs.current[i];
      const spinGroup = spinRefs.current[i];
      const sku = ATELIER_CATALOG[i];
      if (!slot || !spinGroup) continue;

      const isSelected = sku.id === bridge.activeSkuId;

      if (isTransitioning && isSelected) {
        // Handed off cleanly to ProductDetailScene during 'transitioning'.
        slot.visible = false;
        continue;
      }

      slot.visible = true;
      const theta = (i - displayProgress) * STEP_ANGLE;
      const dist = Math.abs(i - displayProgress);
      const centerWeight = Math.min(1, dist);

      const baseX = ARC_RADIUS * Math.sin(theta);
      const baseY = ARC_RADIUS * Math.cos(theta) - ARC_Y_OFFSET;
      const sinkY = isTransitioning ? -2.4 * transitionT : 0;

      slot.position.set(baseX, baseY + sinkY, 0);
      slot.rotation.set(0, 0, -theta);

      scaleMultRefs.current[i].current = THREE.MathUtils.lerp(
        1.08,
        0.78,
        centerWeight
      );

      opacityRefs.current[i].current = isTransitioning
        ? Math.max(0, 1 - transitionT * 1.15)
        : 1;

      spinGroup.rotation.y =
        dist < 0.45 ? spinAngleRef.current : 0;
    }
  });

  if (mode === 'detail' || webglFailed) {
    return null;
  }

  const handleJarPointerDown =
    (index: number, slug: string) => (e: ThreeEvent<PointerEvent>) => {
      const bridge = useSceneBridge.getState();
      if (bridge.mode !== 'carousel') return;
      if (isInteractiveDomTarget(e.nativeEvent.target)) return;

      e.stopPropagation();
      const nearestIndex = Math.round(rawProgressRef.current);
      const isCenter = index === nearestIndex;

      isJarDraggingRef.current = true;
      spinVelocityRef.current = 0;
      jarDragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        lastX: e.clientX,
        lastTime: performance.now(),
        skuIndex: index,
        slug,
        isCenter,
      };
      bridge.setCursorState(isCenter ? 'drag' : 'pointer');
    };

  const handleJarPointerOver =
    (index: number, skuId: string) => (e: ThreeEvent<PointerEvent>) => {
      const bridge = useSceneBridge.getState();
      if (bridge.mode !== 'carousel') return;
      if (isInteractiveDomTarget(e.nativeEvent.target)) return;

      e.stopPropagation();
      bridge.setHoveredSku(skuId);
      const isCenter = index === Math.round(rawProgressRef.current);
      if (!isJarDraggingRef.current && !isBgDraggingRef.current) {
        bridge.setCursorState(isCenter ? 'hover-jar' : 'pointer');
      }
    };

  const handleJarPointerOut = (skuId: string) => () => {
    const bridge = useSceneBridge.getState();
    if (bridge.hoveredSkuId === skuId) {
      bridge.setHoveredSku(null);
    }
    if (!isJarDraggingRef.current && !isBgDraggingRef.current) {
      bridge.setCursorState('default');
    }
  };

  return (
    <group>
      {ATELIER_CATALOG.map((sku, index) => (
        <group
          key={sku.id}
          ref={(el) => {
            slotRefs.current[index] = el;
          }}
        >
          <group
            ref={(el) => {
              spinRefs.current[index] = el;
            }}
          >
            <JarMesh
              sku={sku}
              formatIndex={0}
              scaleMultiplierRef={scaleMultRefs.current[index]}
              opacityRef={opacityRefs.current[index]}
              interactive
              onPointerDown={handleJarPointerDown(index, sku.slug)}
              onPointerOver={handleJarPointerOver(index, sku.id)}
              onPointerOut={handleJarPointerOut(sku.id)}
            />
          </group>
        </group>
      ))}
    </group>
  );
}
