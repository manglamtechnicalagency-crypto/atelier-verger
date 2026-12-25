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
import { carouselCenter, carouselHeight } from '@/lib/carousel';
import { projectJarBounds } from '@/lib/three-utils';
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
  if (typeof document !== 'undefined' && document.querySelector('[aria-modal="true"]')) {
    return true;
  }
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
  const opacityRef = useRef(1);
  const framing = useRef<{center: number; height: number} | null>(null);
  const hasFrame = useRef(false);
  const rest = useRef(0);
  const hover = useRef(0);

  useEffect(() => {
    if (mode === 'carousel') hasFrame.current = false;
    const el = document.querySelector<HTMLElement>('[data-jar-stage]');
    if (!el) return;
    const measure = () => {
      const box = el.getBoundingClientRect();
      framing.current = { center: box.top + window.scrollY + box.height / 2, height: box.height };
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      observer.disconnect();
      framing.current = null;
    };
  }, [mode, activeSkuId, webglFailed]);

  const spinAngleRef = useRef<number>(0);
  const spinVelocityRef = useRef<number>(0);
  const pitchAngleRef = useRef<number>(0);
  const smoothPitchRef = useRef<number>(0);
  const smoothZoomRef = useRef<number>(1.0);
  const isDraggingRef = useRef<boolean>(false);
  const dragLastRef = useRef<{ x: number; y: number; time: number }>({ x: 0, y: 0, time: 0 });
  const fpsEmaRef = useRef<number>(60);

  const activeSku = useMemo(
    () => getSkuById(activeSkuId) ?? ATELIER_CATALOG[0],
    [activeSkuId]
  );

  // Reset angular velocity cleanly when switching SKUs.
  useEffect(() => {
    spinVelocityRef.current = 0;
    const bridge = useSceneBridge.getState();
    spinAngleRef.current = bridge.dragRotationY;
    pitchAngleRef.current = bridge.dragRotationX;
  }, [activeSkuId, mode]);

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

      // Smooth damped vertical pitch tilt so shoppers can inspect lid, shoulder, and glass foot
      pitchAngleRef.current = THREE.MathUtils.clamp(
        pitchAngleRef.current + dy * 0.005,
        -0.36,
        0.46
      );
      bridge.setDragRotationX(pitchAngleRef.current);
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (!isDraggingRef.current) return;
      if (event.type === 'pointercancel' || performance.now() - dragLastRef.current.time > 90) {
        spinVelocityRef.current = 0;
      }
      isDraggingRef.current = false;
      useSceneBridge.getState().setCursorState('default');
    };

    const handleWheelZoom = (e: WheelEvent) => {
      const bridge = useSceneBridge.getState();
      if (bridge.mode !== 'detail' || !e.ctrlKey) return;
      if (isInteractiveDomTarget(e.target)) return;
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

    const dt = delta > .2 ? 1 / 60 : Math.min(delta, .08);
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
    const mobile = vw < 768;
    const still = bridge.reducedMotion;
    const transitioning = bridge.mode === 'transitioning';
    camera.position.z = 6.6;
    const unit = 2 * Math.tan(HALF_FOV_RAD) * 6.6 / vh;
    const stage = Math.max(580, vh);
    const homeScale = carouselHeight(vw, stage) * stage * unit / 2.16;
    const homeY = (vh / 2 - carouselCenter(vw, stage) * stage) * unit;
    const progress = transitioning ? bridge.transitionProgress : 1;
    const t = transitioning ? 0 : THREE.MathUtils.clamp(bridge.detailScrollProgress, 0, 1);
    const frame = framing.current;
    const center = frame?.center ?? vh * .5;
    const available = frame?.height ?? vh * .58;
    const targetScale = Math.min(available / 2.83, vw * .46, vh * .2) * unit;
    const targetY = (vh * .5 - center + 6) * unit;

    // Ease into the measured hero slot after the route mounts. Keep format
    // changes local to the jar so that the camera never resizes with the lid.
    const blend = still || transitioning || !hasFrame.current ? 1 : 1 - Math.exp(-13 * dt);
    hasFrame.current = true;
    const zoomTarget = transitioning ? 1.0 : bridge.zoomLevel;
    smoothZoomRef.current = still
      ? zoomTarget
      : THREE.MathUtils.damp(smoothZoomRef.current, zoomTarget, 10, dt);
    const destination = THREE.MathUtils.lerp(homeScale, targetScale * smoothZoomRef.current, progress);
    outerGroup.scale.setScalar(THREE.MathUtils.lerp(outerGroup.scale.x, destination, blend));
    rest.current = THREE.MathUtils.lerp(rest.current, THREE.MathUtils.lerp(homeY, targetY, progress), blend);

    // Narrow screens and reduced motion keep the jar fixed to the document.
    // Wide screens carry it alongside the ingredients before the gallery.
    const anchored = mobile || still;
    const glide = anchored ? 0 : THREE.MathUtils.smootherstep(t, 0, .43);
    const exit = anchored ? 0 : THREE.MathUtils.smootherstep(t, .54, .74);
    const arc = Math.sin(Math.PI * glide);
    const turn = still ? 0 : Math.sin(Math.PI * progress);
    const lift = !still && bridge.cursorState === 'hover-jar' ? .045 : 0;
    hover.current = still ? 0 : THREE.MathUtils.damp(hover.current, lift, 9, dt);

    if (!isDraggingRef.current) {
      pitchAngleRef.current = bridge.dragRotationX;
    }
    const pointerPitch = !still && !bridge.viewport.isTouch && !isDraggingRef.current && !transitioning
      ? -bridge.pointerNorm.y * 0.045
      : 0;
    const targetPitch = transitioning ? 0 : pitchAngleRef.current + pointerPitch;
    smoothPitchRef.current = still
      ? targetPitch
      : THREE.MathUtils.damp(smoothPitchRef.current, targetPitch, 9, dt);

    outerGroup.position.set(
      unit * Math.min(vw * .277, 398) * glide,
      rest.current + hover.current - (anchored ? window.scrollY * unit : .14 * arc + exit * 3.8),
      .24 * arc + .36 * turn + (smoothZoomRef.current - 1.0) * 0.65
    );
    outerGroup.rotation.set(.045 + .18 * glide + .06 * turn + smoothPitchRef.current, 0, -.09 * arc);
    outerGroup.visible = exit < 1 && (!anchored || window.scrollY < center + available);
    opacityRef.current = 1 - exit;
    if (still || transitioning) spinVelocityRef.current = 0;
    // Damped 360° Y-axis inspection spin (supports smooth button flips too!)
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
      spinAngleRef.current = still
        ? bridge.dragRotationY
        : THREE.MathUtils.damp(spinAngleRef.current, bridge.dragRotationY, 10, dt);
    }
    const angle = bridge.dragRotationY;
    const shortest = Math.atan2(Math.sin(angle), Math.cos(angle));
    spinGroup.rotation.y = transitioning
      ? shortest * (1 - progress) + turn * .39
      : spinAngleRef.current + arc * .38;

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
    if (bridge.mode !== 'detail' || !outerGroupRef.current?.visible) return;
    if (isInteractiveDomTarget(e.nativeEvent.target)) return;

    e.stopPropagation();
    isDraggingRef.current = true;
    spinVelocityRef.current = 0;
    dragLastRef.current.x = e.clientX;
    dragLastRef.current.y = e.clientY;
    dragLastRef.current.time = performance.now();
    bridge.setCursorState('drag');
  };

  const handleDoubleClick = (e: ThreeEvent<MouseEvent>) => {
    const bridge = useSceneBridge.getState();
    if (bridge.mode !== 'detail' || !outerGroupRef.current?.visible) return;
    if (isInteractiveDomTarget(e.nativeEvent.target)) return;
    e.stopPropagation();
    bridge.setZoomLevel(bridge.zoomLevel > 1.1 ? 1.0 : 1.3);
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    const bridge = useSceneBridge.getState();
    if (bridge.mode !== 'detail' || !outerGroupRef.current?.visible) return;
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
          opacityRef={opacityRef}
          useBridgeScaleY
          highRes
          interactive
          groupRef={jarGroupRef}
          onPointerDown={handlePointerDown}
          onPointerOver={handlePointerOver}
          onPointerOut={handlePointerOut}
          onDoubleClick={handleDoubleClick}
        />
      </group>
    </group>
  );
}
