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
import {
  isDetailInteractiveDomTarget,
  useProductDetailControls,
} from './useProductDetailControls';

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

function publishDebugSnapshot(
  jarGroup: THREE.Group,
  outerGroup: THREE.Group,
  camera: THREE.Camera,
  vw: number,
  vh: number,
  fpsEstimate: number
) {
  const bridge = useSceneBridge.getState();
  const projected = projectJarBounds(jarGroup, camera, vw, vh);
  Object.assign(DEBUG_JAR_BOX, projected.jarBox);
  Object.assign(DEBUG_LABEL_BOX, projected.labelBox);

  DEBUG_SNAPSHOT.activeSkuId = bridge.activeSkuId;
  DEBUG_SNAPSHOT.mode = bridge.mode;
  DEBUG_SNAPSHOT.scaleY = jarGroup.scale.y;
  DEBUG_SNAPSHOT.pitchDeg = THREE.MathUtils.radToDeg(outerGroup.rotation.x);
  DEBUG_SNAPSHOT.aboveFoldRatio = projected.aboveFoldRatio;
  DEBUG_SNAPSHOT.fpsEstimate = Math.round(fpsEstimate);

  if (typeof window !== 'undefined') {
    window.__ATELIER_DEBUG__ = DEBUG_SNAPSHOT;
  }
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
  const framing = useRef<{ center: number; height: number } | null>(null);
  const hasFrame = useRef(false);
  const rest = useRef(0);
  const hover = useRef(0);

  const spinAngleRef = useRef<number>(0);
  const spinVelocityRef = useRef<number>(0);
  const pitchAngleRef = useRef<number>(0);
  const smoothPitchRef = useRef<number>(0);
  const smoothZoomRef = useRef<number>(1.0);
  const isDraggingRef = useRef<boolean>(false);
  const dragLastRef = useRef<{ x: number; y: number; time: number }>({
    x: 0,
    y: 0,
    time: 0,
  });
  const fpsEmaRef = useRef<number>(60);

  const activeSku = useMemo(
    () => getSkuById(activeSkuId) ?? ATELIER_CATALOG[0],
    [activeSkuId]
  );

  useEffect(() => {
    if (mode === 'carousel') hasFrame.current = false;
    const el = document.querySelector<HTMLElement>('[data-jar-stage]');
    if (!el) return;
    const measure = () => {
      const box = el.getBoundingClientRect();
      framing.current = {
        center: box.top + window.scrollY + box.height / 2,
        height: box.height,
      };
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      observer.disconnect();
      framing.current = null;
    };
  }, [mode, activeSkuId, webglFailed]);

  useEffect(() => {
    spinVelocityRef.current = 0;
    const bridge = useSceneBridge.getState();
    spinAngleRef.current = bridge.dragRotationY;
    pitchAngleRef.current = bridge.dragRotationX;
  }, [activeSkuId, mode]);

  useProductDetailControls({
    isDraggingRef,
    dragLastRef,
    spinAngleRef,
    spinVelocityRef,
    pitchAngleRef,
  });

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

    const dt = delta > 0.2 ? 1 / 60 : Math.min(delta, 0.08);
    const instFps = 1 / Math.max(0.001, delta);
    fpsEmaRef.current = fpsEmaRef.current * 0.9 + Math.min(120, instFps) * 0.1;

    const vw = bridge.viewport.width > 0 ? bridge.viewport.width : size.width;
    const vh =
      bridge.viewport.height > 0 ? bridge.viewport.height : size.height;
    const aspect = vw / Math.max(1, vh);
    if (
      camera instanceof THREE.PerspectiveCamera &&
      Math.abs(camera.aspect - aspect) > 1e-4
    ) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }

    const mobile = vw < 768;
    const still = bridge.reducedMotion;
    const transitioning = bridge.mode === 'transitioning';
    camera.position.z = 6.6;
    const unit = (2 * Math.tan(HALF_FOV_RAD) * 6.6) / vh;
    const stage = Math.max(580, vh);
    const homeScale = (carouselHeight(vw, stage) * stage * unit) / 2.16;
    const homeY = (vh / 2 - carouselCenter(vw, stage) * stage) * unit;
    const progress = transitioning ? bridge.transitionProgress : 1;
    const t = transitioning
      ? 0
      : THREE.MathUtils.clamp(bridge.detailScrollProgress, 0, 1);
    const frame = framing.current;
    const center = frame?.center ?? vh * 0.5;
    const available = frame?.height ?? vh * 0.58;
    const targetScale = Math.min(available / 2.83, vw * 0.46, vh * 0.2) * unit;
    const targetY = (vh * 0.5 - center + 6) * unit;

    const blend =
      still || transitioning || !hasFrame.current ? 1 : 1 - Math.exp(-13 * dt);
    hasFrame.current = true;
    const zoomTarget = transitioning ? 1.0 : bridge.zoomLevel;
    smoothZoomRef.current = still
      ? zoomTarget
      : THREE.MathUtils.damp(smoothZoomRef.current, zoomTarget, 10, dt);
    const destination = THREE.MathUtils.lerp(
      homeScale,
      targetScale * smoothZoomRef.current,
      progress
    );
    outerGroup.scale.setScalar(
      THREE.MathUtils.lerp(outerGroup.scale.x, destination, blend)
    );
    rest.current = THREE.MathUtils.lerp(
      rest.current,
      THREE.MathUtils.lerp(homeY, targetY, progress),
      blend
    );

    const anchored = mobile || still;
    const glide = anchored ? 0 : THREE.MathUtils.smootherstep(t, 0, 0.43);
    const exit = anchored ? 0 : THREE.MathUtils.smootherstep(t, 0.54, 0.74);
    const arc = Math.sin(Math.PI * glide);
    const turn = still ? 0 : Math.sin(Math.PI * progress);
    const lift = !still && bridge.cursorState === 'hover-jar' ? 0.045 : 0;
    hover.current = still
      ? 0
      : THREE.MathUtils.damp(hover.current, lift, 9, dt);

    if (!isDraggingRef.current) {
      pitchAngleRef.current = bridge.dragRotationX;
    }
    const pointerPitch =
      !still &&
      !bridge.viewport.isTouch &&
      !isDraggingRef.current &&
      !transitioning
        ? -bridge.pointerNorm.y * 0.045
        : 0;
    const targetPitch = transitioning
      ? 0
      : pitchAngleRef.current + pointerPitch;
    smoothPitchRef.current = still
      ? targetPitch
      : THREE.MathUtils.damp(smoothPitchRef.current, targetPitch, 9, dt);

    outerGroup.position.set(
      unit * Math.min(vw * 0.277, 398) * glide,
      rest.current +
        hover.current -
        (anchored ? window.scrollY * unit : 0.14 * arc + exit * 3.8),
      0.24 * arc + 0.36 * turn + (smoothZoomRef.current - 1.0) * 0.65
    );
    outerGroup.rotation.set(
      0.045 + 0.18 * glide + 0.06 * turn + smoothPitchRef.current,
      0,
      -0.09 * arc
    );
    outerGroup.visible =
      exit < 1 && (!anchored || window.scrollY < center + available);
    opacityRef.current = 1 - exit;

    if (still || transitioning) spinVelocityRef.current = 0;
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
      ? shortest * (1 - progress) + turn * 0.39
      : spinAngleRef.current + arc * 0.38;

    outerGroup.updateMatrixWorld(true);
    publishDebugSnapshot(
      jarGroup,
      outerGroup,
      camera,
      vw,
      vh,
      fpsEmaRef.current
    );
  });

  if ((mode !== 'detail' && mode !== 'transitioning') || webglFailed) {
    return null;
  }

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    const bridge = useSceneBridge.getState();
    if (bridge.mode !== 'detail' || !outerGroupRef.current?.visible) return;
    if (isDetailInteractiveDomTarget(e.nativeEvent.target)) return;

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
    if (isDetailInteractiveDomTarget(e.nativeEvent.target)) return;
    e.stopPropagation();
    bridge.setZoomLevel(bridge.zoomLevel > 1.1 ? 1.0 : 1.3);
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    const bridge = useSceneBridge.getState();
    if (bridge.mode !== 'detail' || !outerGroupRef.current?.visible) return;
    if (isDetailInteractiveDomTarget(e.nativeEvent.target)) return;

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
