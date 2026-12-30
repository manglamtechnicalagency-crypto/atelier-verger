'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { ATELIER_CATALOG } from '@/config/catalog';
import { useSceneBridge } from '@/lib/scene-bridge';
import {
  carouselCenter,
  carouselHeight,
  wheelDistance,
  wrapIndex,
} from '@/lib/carousel';
import { JarMesh } from './JarMesh';
import {
  isInteractiveDomTarget,
  useCarouselControls,
  type JarDragStart,
} from './useCarouselControls';

export interface PolarCarouselSceneProps {
  onSelectSku?: (slug: string) => void;
}

export function PolarCarouselScene({ onSelectSku }: PolarCarouselSceneProps) {
  const mode = useSceneBridge((s) => s.mode);
  const webglFailed = useSceneBridge((s) => s.webglFailed);

  const [slots] = useState<(THREE.Group | null)[]>(() =>
    ATELIER_CATALOG.map(() => null)
  );
  const [spins] = useState<(THREE.Group | null)[]>(() =>
    ATELIER_CATALOG.map(() => null)
  );
  const [opacities] = useState<React.RefObject<number>[]>(() =>
    ATELIER_CATALOG.map(() => ({ current: 1 }))
  );
  const [scales] = useState<React.RefObject<number>[]>(() =>
    ATELIER_CATALOG.map((_, idx) => ({
      current: idx === 0 ? 1.08 : 0.78,
    }))
  );
  const [hovers] = useState<number[]>(() => ATELIER_CATALOG.map(() => 0));
  const tiltRef = useRef<THREE.Vector2 | null>(null);

  const rawProgressRef = useRef<number>(0);
  const displayProgressRef = useRef<number>(0);
  const lastBridgeProgressRef = useRef<number>(0);
  const lastWheelTimeRef = useRef<number>(0);
  const spinAngleRef = useRef<number>(0);
  const spinVelocityRef = useRef<number>(0);
  const isJarDraggingRef = useRef<boolean>(false);
  const jarDragStartRef = useRef<JarDragStart | null>(null);
  const isBgDraggingRef = useRef<boolean>(false);
  const bgDragLastXRef = useRef<number>(0);
  const entryRef = useRef(0);
  const lastSkuRef = useRef('');

  useEffect(() => {
    const initialProgress = useSceneBridge.getState().carouselProgress;
    rawProgressRef.current = initialProgress;
    displayProgressRef.current = initialProgress;
    lastBridgeProgressRef.current = initialProgress;
    spinAngleRef.current = useSceneBridge.getState().dragRotationY;
  }, []);

  useCarouselControls({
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
  });

  useFrame(({ camera, size, pointer }, delta) => {
    const bridge = useSceneBridge.getState();
    if (bridge.mode === 'detail' || bridge.webglFailed) {
      entryRef.current = 0;
      return;
    }

    if (tiltRef.current === null) {
      tiltRef.current = new THREE.Vector2();
    }
    const tilt = tiltRef.current;

    const dt = Math.min(delta, 0.08);
    const still = bridge.reducedMotion;
    const changing = bridge.mode === 'transitioning';
    const transition = changing ? bridge.transitionProgress : 0;
    const { width, height } = size;
    const stage = Math.max(height, 580);
    const unit = (2 * Math.tan((19 * Math.PI) / 180) * 6.6) / height;
    camera.position.z = 6.6;

    if (lastSkuRef.current !== bridge.activeSkuId) {
      spinVelocityRef.current = 0;
      spinAngleRef.current = 0;
      bridge.setDragRotationY(0);
      lastSkuRef.current = bridge.activeSkuId;
    }
    if (bridge.carouselProgress !== lastBridgeProgressRef.current) {
      rawProgressRef.current = bridge.carouselProgress;
      lastBridgeProgressRef.current = bridge.carouselProgress;
    }
    if (
      !changing &&
      bridge.cursorState !== 'drag' &&
      !isBgDraggingRef.current &&
      performance.now() - lastWheelTimeRef.current > 140
    ) {
      const snapped = wrapIndex(Math.round(rawProgressRef.current));
      if (snapped !== rawProgressRef.current) {
        rawProgressRef.current = lastBridgeProgressRef.current = snapped;
        bridge.setCarouselProgress(snapped);
        bridge.setActiveSku(ATELIER_CATALOG[snapped].id);
      }
    }

    const travel = wheelDistance(
      rawProgressRef.current - displayProgressRef.current
    );
    const speed = bridge.cursorState === 'drag' ? 24 : 9;
    displayProgressRef.current +=
      still || Math.abs(travel) < 0.0001
        ? travel
        : travel * (1 - Math.exp(-speed * dt));

    if (still || changing) spinVelocityRef.current = 0;
    if (still) tilt.set(0, 0);
    if (!isJarDraggingRef.current && Math.abs(spinVelocityRef.current) > 0.001) {
      spinAngleRef.current += spinVelocityRef.current * dt;
      spinVelocityRef.current *= Math.exp(-6 * dt);
      bridge.setDragRotationY(spinAngleRef.current);
    }

    entryRef.current = still ? 1 : Math.min(1, entryRef.current + dt / 0.8);
    const intro = (1 - entryRef.current) ** 3;
    const follow =
      !still &&
      !bridge.viewport.isTouch &&
      !isJarDraggingRef.current &&
      !changing;
    tilt.x = THREE.MathUtils.damp(tilt.x, follow ? pointer.x : 0, 5, dt);
    tilt.y = THREE.MathUtils.damp(tilt.y, follow ? pointer.y : 0, 5, dt);

    const center = carouselCenter(width, stage) * stage;
    const scale = (carouselHeight(width, stage) * stage * unit) / 2.16;
    const spacing =
      width < 640 ? width * 0.55 : Math.min(width * 0.285, stage * 0.54);
    for (let i = 0; i < ATELIER_CATALOG.length; i++) {
      const slot = slots[i];
      const spin = spins[i];
      if (!slot || !spin) continue;
      const sku = ATELIER_CATALOG[i];
      const offset = wheelDistance(i - displayProgressRef.current);
      const distance = Math.abs(offset);
      slot.visible =
        distance < 1.75 && !(changing && sku.id === bridge.activeSkuId);
      if (!slot.visible) continue;

      const side = THREE.MathUtils.smoothstep(distance, 0, 1.15);
      const lift = (hovers[i] = still
        ? 0
        : THREE.MathUtils.damp(
            hovers[i],
            bridge.hoveredSkuId === sku.id && !changing ? 1 : 0,
            10,
            dt
          ));
      const y =
        center +
        stage * (0.082 * side + 0.026 * intro - 0.014 * lift) +
        transition * stage * 0.34 -
        window.scrollY;
      const z = -0.85 * side;
      const perspective = (6.6 - z) / 6.6;
      slot.position.set(
        offset * spacing * unit * perspective,
        (height / 2 - y) * unit * perspective,
        z
      );
      slot.rotation.set(
        0.045 - tilt.y * 0.055,
        0,
        -0.21 * offset + (still ? 0 : Math.max(-1, Math.min(1, travel)) * 0.085)
      );
      scales[i].current = scale * (1 - 0.31 * side + 0.025 * lift - 0.04 * intro);
      opacities[i].current =
        (1 - THREE.MathUtils.smoothstep(distance, 1.05, 1.75)) * (1 - transition);
      spin.rotation.y =
        (1 - side) * (spinAngleRef.current + tilt.x * 0.13) -
        offset * 0.23 -
        intro * 0.32;
    }
  }, -1);

  if (mode === 'detail' || webglFailed) {
    return null;
  }

  const handleJarPointerDown =
    (index: number, slug: string) => (e: ThreeEvent<PointerEvent>) => {
      const bridge = useSceneBridge.getState();
      if (bridge.mode !== 'carousel' || e.button !== 0) return;
      if (isInteractiveDomTarget(e.nativeEvent.target) || !slots[index]?.visible) {
        return;
      }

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
      if (isInteractiveDomTarget(e.nativeEvent.target) || !slots[index]?.visible) {
        return;
      }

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
            slots[index] = el;
          }}
        >
          <group
            ref={(el) => {
              spins[index] = el;
            }}
          >
            <JarMesh
              sku={sku}
              formatIndex={0}
              scaleMultiplierRef={scales[index]}
              opacityRef={opacities[index]}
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
