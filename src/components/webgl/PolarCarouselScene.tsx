'use client';

import React, { useEffect, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { ATELIER_CATALOG } from '@/config/catalog';
import { useSceneBridge } from '@/lib/scene-bridge';
import { carouselCenter, carouselHeight, wheelDistance, wrapIndex } from '@/lib/carousel';
import { JarMesh } from './JarMesh';

export interface PolarCarouselSceneProps {
  onSelectSku?: (slug: string) => void;
}

function isInteractiveDomTarget(target: EventTarget | null): boolean {
  if (typeof document !== 'undefined' && document.querySelector('[aria-modal="true"]')) {
    return true;
  }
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
      if (bridge.mode !== 'carousel' || e.button !== 0 || !e.isPrimary) return;
      if (isJarDraggingRef.current) return;
      if (isInteractiveDomTarget(e.target)) return;

      isBgDraggingRef.current = true;
      bgDragLastXRef.current = e.clientX;
      bridge.setCursorState('drag');
    };

    const handlePointerMove = (e: PointerEvent) => {
      const bridge = useSceneBridge.getState();
      if (bridge.mode !== 'carousel') return;

      if (!e.isPrimary) return;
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

        if (e.type === 'pointercancel' || performance.now() - info.lastTime > 90) spinVelocityRef.current = 0;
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
      const delta = e.deltaX;
      if (Math.abs(delta) < 0.5) return;

      const nextProgress = wrapIndex(rawProgressRef.current + delta * 0.0022);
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
  }, [onSelectSku]);

  const entry = useRef(0);
  const tilt = useRef(new THREE.Vector2());
  const lastSku = useRef('');
  const hover = useRef(ATELIER_CATALOG.map(() => 0));

  useFrame(({ camera, size, pointer }, delta) => {
    const bridge = useSceneBridge.getState();
    if (bridge.mode === 'detail' || bridge.webglFailed) {
      entry.current = 0;
      return;
    }

    const dt = Math.min(delta, .08);
    const still = bridge.reducedMotion;
    const changing = bridge.mode === 'transitioning';
    const transition = changing ? bridge.transitionProgress : 0;
    const { width, height } = size;
    const stage = Math.max(height, 580);
    const unit = 2 * Math.tan(19 * Math.PI / 180) * 6.6 / height;
    camera.position.z = 6.6;

    if (lastSku.current !== bridge.activeSkuId) {
      spinVelocityRef.current = 0;
      spinAngleRef.current = 0;
      bridge.setDragRotationY(0);
      lastSku.current = bridge.activeSkuId;
    }
    if (bridge.carouselProgress !== lastBridgeProgressRef.current) {
      rawProgressRef.current = bridge.carouselProgress;
      lastBridgeProgressRef.current = bridge.carouselProgress;
    }
    if (!changing && bridge.cursorState !== 'drag' && !isBgDraggingRef.current &&
        performance.now() - lastWheelTimeRef.current > 140) {
      const snapped = wrapIndex(Math.round(rawProgressRef.current));
      if (snapped !== rawProgressRef.current) {
        rawProgressRef.current = lastBridgeProgressRef.current = snapped;
        bridge.setCarouselProgress(snapped);
        bridge.setActiveSku(ATELIER_CATALOG[snapped].id);
      }
    }

    const travel = wheelDistance(rawProgressRef.current - displayProgressRef.current);
    const speed = bridge.cursorState === 'drag' ? 24 : 9;
    displayProgressRef.current += still || Math.abs(travel) < .0001
      ? travel : travel * (1 - Math.exp(-speed * dt));

    if (still || changing) spinVelocityRef.current = 0;
    if (still) tilt.current.set(0, 0);
    if (!isJarDraggingRef.current && Math.abs(spinVelocityRef.current) > .001) {
      spinAngleRef.current += spinVelocityRef.current * dt;
      spinVelocityRef.current *= Math.exp(-6 * dt);
      bridge.setDragRotationY(spinAngleRef.current);
    }

    entry.current = still ? 1 : Math.min(1, entry.current + dt / .8);
    const intro = (1 - entry.current) ** 3;
    const follow = !still && !bridge.viewport.isTouch && !isJarDraggingRef.current && !changing;
    tilt.current.x = THREE.MathUtils.damp(tilt.current.x, follow ? pointer.x : 0, 5, dt);
    tilt.current.y = THREE.MathUtils.damp(tilt.current.y, follow ? pointer.y : 0, 5, dt);

    const center = carouselCenter(width, stage) * stage;
    const scale = carouselHeight(width, stage) * stage * unit / 2.16;
    const spacing = width < 640 ? width * .55 : Math.min(width * .285, stage * .54);
    for (let i = 0; i < ATELIER_CATALOG.length; i++) {
      const slot = slotRefs.current[i];
      const spin = spinRefs.current[i];
      if (!slot || !spin) continue;
      const sku = ATELIER_CATALOG[i];
      const offset = wheelDistance(i - displayProgressRef.current);
      const distance = Math.abs(offset);
      slot.visible = distance < 1.75 && !(changing && sku.id === bridge.activeSkuId);
      if (!slot.visible) continue;

      const side = THREE.MathUtils.smoothstep(distance, 0, 1.15);
      const lift = hover.current[i] = still ? 0 : THREE.MathUtils.damp(
        hover.current[i], bridge.hoveredSkuId === sku.id && !changing ? 1 : 0, 10, dt
      );
      const y = center + stage * (.082 * side + .026 * intro - .014 * lift)
        + transition * stage * .34 - window.scrollY;
      const z = -.85 * side;
      const perspective = (6.6 - z) / 6.6;
      slot.position.set(offset * spacing * unit * perspective, (height / 2 - y) * unit * perspective, z);
      slot.rotation.set(.045 - tilt.current.y * .055, 0,
        -.21 * offset + (still ? 0 : Math.max(-1, Math.min(1, travel)) * .085));
      scaleMultRefs.current[i].current = scale * (1 - .31 * side + .025 * lift - .04 * intro);
      opacityRefs.current[i].current = (1 - THREE.MathUtils.smoothstep(distance, 1.05, 1.75)) * (1 - transition);
      spin.rotation.y = (1 - side) * (spinAngleRef.current + tilt.current.x * .13)
        - offset * .23 - intro * .32;
    }
  }, -1);

  if (mode === 'detail' || webglFailed) {
    return null;
  }

  const handleJarPointerDown =
    (index: number, slug: string) => (e: ThreeEvent<PointerEvent>) => {
      const bridge = useSceneBridge.getState();
      if (bridge.mode !== 'carousel' || e.button !== 0) return;
      if (isInteractiveDomTarget(e.nativeEvent.target) || !slotRefs.current[index]?.visible) return;

      e.stopPropagation();
      const nearestIndex = wrapIndex(Math.round(rawProgressRef.current));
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
      if (isInteractiveDomTarget(e.nativeEvent.target) || !slotRefs.current[index]?.visible) return;

      e.stopPropagation();
      bridge.setHoveredSku(skuId);
      const isCenter = index === wrapIndex(Math.round(rawProgressRef.current));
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
