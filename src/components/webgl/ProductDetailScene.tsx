'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { ATELIER_CATALOG, getSkuById } from '@/config/catalog';
import {
  useSceneBridge,
  type SceneDebugSnapshot,
  type ScreenBox,
} from '@/lib/scene-bridge';
import { projectJarBounds, SCRATCH_VEC3_A } from '@/lib/three-utils';
import { JarMesh } from './JarMesh';

const DETAIL_FOV_DEG = 38;
const HALF_FOV_RAD = THREE.MathUtils.degToRad(DETAIL_FOV_DEG / 2);

const DEBUG_JAR_BOX: ScreenBox = {
  left: 0,
  top: 0,
  right: 0,
  bottom: 0,
  width: 0,
  height: 0,
};

const DEBUG_LABEL_BOX: ScreenBox = {
  left: 0,
  top: 0,
  right: 0,
  bottom: 0,
  width: 0,
  height: 0,
};

const DEBUG_SNAPSHOT: SceneDebugSnapshot = {
  activeSkuId: 'mirabelle-de-lorraine',
  mode: 'detail',
  scaleY: 1.0,
  pitchDeg: 0,
  jarScreenBox: DEBUG_JAR_BOX,
  labelScreenBox: DEBUG_LABEL_BOX,
  aboveFoldRatio: 1,
  fpsEstimate: 60,
};

function isInteractiveDomTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      'button, a, input, select, textarea, [role="button"], [data-cart-drawer], [data-nav-drawer]'
    )
  );
}

export function ProductDetailScene() {
  const mode = useSceneBridge((s) => s.mode);
  const activeSkuId = useSceneBridge((s) => s.activeSkuId);
  const selectedFormatIndex = useSceneBridge((s) => s.selectedFormatIndex);
  const webglFailed = useSceneBridge((s) => s.webglFailed);

  const outerGroupRef = useRef<THREE.Group | null>(null);
  const spinGroupRef = useRef<THREE.Group | null>(null);
  const jarGroupRef = useRef<THREE.Group | null>(null);
  const scaleMultRef = useRef<number>(1);

  const spinAngleRef = useRef<number>(0);
  const spinVelocityRef = useRef<number>(0);
  const isDraggingRef = useRef<boolean>(false);
  const dragLastRef = useRef<{ x: number; time: number }>({ x: 0, time: 0 });
  const fpsEmaRef = useRef<number>(60);

  const activeSku = useMemo(
    () => getSkuById(activeSkuId) ?? ATELIER_CATALOG[0],
    [activeSkuId]
  );

  // Reset angular velocity cleanly when switching SKUs.
  useEffect(() => {
    spinVelocityRef.current = 0;
    spinAngleRef.current = useSceneBridge.getState().dragRotationY;
  }, [activeSkuId]);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (!isDraggingRef.current) return;
      const bridge = useSceneBridge.getState();
      if (bridge.mode !== 'detail') return;

      const now = performance.now();
      const dx = e.clientX - dragLastRef.current.x;
      const dt = Math.max(0.004, (now - dragLastRef.current.time) / 1000);
      dragLastRef.current.x = e.clientX;
      dragLastRef.current.time = now;

      const deltaAngle = dx * 0.011;
      spinAngleRef.current += deltaAngle;
      spinVelocityRef.current = THREE.MathUtils.clamp(deltaAngle / dt, -14, 14);
      bridge.setDragRotationY(spinAngleRef.current);
    };

    const handlePointerUp = () => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      useSceneBridge.getState().setCursorState('default');
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, []);

  useFrame(({ camera, size }, delta) => {
    const bridge = useSceneBridge.getState();
    if (
      (bridge.mode !== 'detail' && bridge.mode !== 'transitioning') ||
      bridge.webglFailed
    ) {
      return;
    }

    const outerGroup = outerGroupRef.current;
    const spinGroup = spinGroupRef.current;
    const jarGroup = jarGroupRef.current;
    if (!outerGroup || !spinGroup || !jarGroup) return;

    const dt = Math.min(delta, 0.1);
    const instFps = 1 / Math.max(0.001, delta);
    fpsEmaRef.current = fpsEmaRef.current * 0.9 + Math.min(120, instFps) * 0.1;

    const vw = bridge.viewport.width > 0 ? bridge.viewport.width : size.width;
    const vh =
      bridge.viewport.height > 0 ? bridge.viewport.height : size.height;
    const aspect = vw / Math.max(1, vh);
    if (camera instanceof THREE.PerspectiveCamera) {
      if (Math.abs(camera.aspect - aspect) > 1e-4) {
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
      }
    }
    const d = aspect < 0.75 ? 7.4 : 6.6;

    if (bridge.mode === 'detail') {
      camera.position.z = d;
    } else {
      camera.position.z = THREE.MathUtils.damp(camera.position.z, d, 10, dt);
    }

    const h = 2 * Math.tan(HALF_FOV_RAD) * d;
    const w = h * aspect;
    const restY = -0.06 * h;

    if (bridge.mode === 'transitioning') {
      const transT = THREE.MathUtils.clamp(bridge.transitionProgress, 0, 1);
      SCRATCH_VEC3_A.set(
        0,
        THREE.MathUtils.lerp(-0.45, restY, transT),
        0
      );
      outerGroup.position.copy(SCRATCH_VEC3_A);
      outerGroup.rotation.set(0, 0, 0);
      outerGroup.visible = true;
      scaleMultRef.current = THREE.MathUtils.lerp(1.08, 1.0, transT);
    } else {
      const t = THREE.MathUtils.clamp(bridge.detailScrollProgress, 0, 1);
      const xOut = aspect < 0.75 ? 0.22 * w : 0.28 * w;

      // Cubic Bézier B(t): P0 -> P1 -> P2 -> P3 using zero allocations
      const u = 1 - t;
      const uu = u * u;
      const tt = t * t;
      const ttt = tt * t;

      const p1x = xOut * 0.45;
      const p1y = restY - 0.12;
      const p1z = 0.2;

      const p2x = xOut * 0.95;
      const p2y = restY + 0.05;
      const p2z = 0.1;

      const p3x = xOut;
      const p3y = restY + 0.1;
      const p3z = -0.15;

      const bx =
        3 * uu * t * p1x + 3 * u * tt * p2x + ttt * p3x;
      const by =
        u * uu * restY + 3 * uu * t * p1y + 3 * u * tt * p2y + ttt * p3y;
      const bz =
        3 * uu * t * p1z + 3 * u * tt * p2z + ttt * p3z;

      SCRATCH_VEC3_A.set(bx, by, bz);

      // Clear portrait/mobile editorial copy after hero scrolls off, and exit smoothly before StudioGallery
      if (aspect < 0.75) {
        if (t >= 0.14) {
          const mobileExitT = Math.min(1, (t - 0.14) / 0.2);
          SCRATCH_VEC3_A.y -= mobileExitT * 3.2;
        }
        outerGroup.position.copy(SCRATCH_VEC3_A);
        outerGroup.rotation.set(-THREE.MathUtils.degToRad(18) * t, 0, 0);
        outerGroup.visible = t < 0.34;
      } else {
        if (t >= 0.72) {
          const exitT = Math.min(1, (t - 0.72) / 0.16);
          SCRATCH_VEC3_A.y -= exitT * 3.0;
        }
        outerGroup.position.copy(SCRATCH_VEC3_A);
        outerGroup.rotation.set(-THREE.MathUtils.degToRad(18) * t, 0, 0);
        outerGroup.visible = t < 0.88;
      }
      scaleMultRef.current = 1.0;
    }

    // Damped 360° Y-axis inspection spin
    if (!isDraggingRef.current && Math.abs(spinVelocityRef.current) > 0.0001) {
      spinAngleRef.current += spinVelocityRef.current * dt;
      spinVelocityRef.current *= Math.exp(-5.5 * dt);
      if (Math.abs(spinVelocityRef.current) < 0.001) {
        spinVelocityRef.current = 0;
      }
      if (Math.abs(spinAngleRef.current - bridge.dragRotationY) > 0.0005) {
        bridge.setDragRotationY(spinAngleRef.current);
      }
    } else if (!isDraggingRef.current) {
      spinAngleRef.current = bridge.dragRotationY;
    }
    spinGroup.rotation.y = spinAngleRef.current;

    outerGroup.updateMatrixWorld(true);

    // Project screen bounds & publish mutable debug snapshot without React setState
    const projected = projectJarBounds(jarGroup, camera, vw, vh);
    DEBUG_JAR_BOX.left = projected.jarBox.left;
    DEBUG_JAR_BOX.top = projected.jarBox.top;
    DEBUG_JAR_BOX.right = projected.jarBox.right;
    DEBUG_JAR_BOX.bottom = projected.jarBox.bottom;
    DEBUG_JAR_BOX.width = projected.jarBox.width;
    DEBUG_JAR_BOX.height = projected.jarBox.height;

    DEBUG_LABEL_BOX.left = projected.labelBox.left;
    DEBUG_LABEL_BOX.top = projected.labelBox.top;
    DEBUG_LABEL_BOX.right = projected.labelBox.right;
    DEBUG_LABEL_BOX.bottom = projected.labelBox.bottom;
    DEBUG_LABEL_BOX.width = projected.labelBox.width;
    DEBUG_LABEL_BOX.height = projected.labelBox.height;

    DEBUG_SNAPSHOT.activeSkuId = bridge.activeSkuId;
    DEBUG_SNAPSHOT.mode = bridge.mode;
    DEBUG_SNAPSHOT.scaleY = jarGroup.scale.y;
    DEBUG_SNAPSHOT.pitchDeg = THREE.MathUtils.radToDeg(outerGroup.rotation.x);
    DEBUG_SNAPSHOT.aboveFoldRatio = projected.aboveFoldRatio;
    DEBUG_SNAPSHOT.fpsEstimate = Math.round(fpsEmaRef.current);

    if (typeof window !== 'undefined') {
      window.__ATELIER_DEBUG__ = DEBUG_SNAPSHOT;
    }
  });

  if ((mode !== 'detail' && mode !== 'transitioning') || webglFailed) {
    return null;
  }

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    const bridge = useSceneBridge.getState();
    if (bridge.mode !== 'detail') return;
    if (isInteractiveDomTarget(e.nativeEvent.target)) return;

    e.stopPropagation();
    isDraggingRef.current = true;
    spinVelocityRef.current = 0;
    dragLastRef.current.x = e.clientX;
    dragLastRef.current.time = performance.now();
    bridge.setCursorState('drag');
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    const bridge = useSceneBridge.getState();
    if (bridge.mode !== 'detail') return;
    if (isInteractiveDomTarget(e.nativeEvent.target)) return;

    e.stopPropagation();
    if (!isDraggingRef.current) {
      bridge.setCursorState('hover-jar');
    }
  };

  const handlePointerOut = () => {
    if (!isDraggingRef.current) {
      useSceneBridge.getState().setCursorState('default');
    }
  };

  return (
    <group ref={outerGroupRef}>
      <group ref={spinGroupRef}>
        <JarMesh
          sku={activeSku}
          formatIndex={selectedFormatIndex}
          scaleMultiplierRef={scaleMultRef}
          useBridgeScaleY
          interactive
          groupRef={jarGroupRef}
          onPointerDown={handlePointerDown}
          onPointerOver={handlePointerOver}
          onPointerOut={handlePointerOut}
        />
      </group>
    </group>
  );
}
