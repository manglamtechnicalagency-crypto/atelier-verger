'use client';

import React, { Component, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  PerformanceMonitor,
  View,
} from '@react-three/drei';
import * as THREE from 'three';
import { useSceneBridge } from '@/lib/scene-bridge';
import { disposeSharedAssets } from '@/lib/three-utils';
import { PolarCarouselScene } from './PolarCarouselScene';
import { ProductDetailScene } from './ProductDetailScene';

interface ErrorBoundaryState {
  hasError: boolean;
}

class WebGLErrorBoundary extends Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(): void {
    useSceneBridge.getState().setWebglFailed(true);
    useSceneBridge.getState().setCanvasReady(false);
  }

  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

// Wake the renderer for input, DOM scroll (including scissored product
// thumbnails) and scene changes. Keep damping alive only until it settles.
function FrameScheduler() {
  const invalidate = useThree(state => state.invalidate);
  const remaining = useRef(1.5);
  useEffect(() => {
    const wake = () => {
      remaining.current = useSceneBridge.getState().reducedMotion ? .12 : 1.5;
      invalidate();
    };
    const onPointer = (e: PointerEvent) => {
      const state = useSceneBridge.getState();
      if (!state.reducedMotion && !state.viewport.isTouch) {
        const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        const ny = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
        state.setPointerNorm(nx, ny);
        wake();
      }
    };
    const unsubscribe = useSceneBridge.subscribe(wake);
    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('pointerdown', wake, { passive: true });
    window.addEventListener('focusin', wake);
    window.addEventListener('focusout', wake);
    return () => {
      unsubscribe();
      window.removeEventListener('scroll', wake);
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('focusin', wake);
      window.removeEventListener('focusout', wake);
    };
  }, [invalidate]);

  useFrame((_, delta) => {
    remaining.current -= Math.min(delta, .08);
    if (remaining.current > 0) invalidate();
  });
  return null;
}

function RootRenderer() {
  useFrame(({ gl, scene, camera, size }) => {
    if (camera instanceof THREE.PerspectiveCamera) {
      const aspect = size.width / Math.max(1, size.height);
      if (Math.abs(camera.aspect - aspect) > 1e-4) {
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
      }
    }
    gl.setViewport(0, 0, size.width, size.height);
    gl.setScissorTest(false);
    gl.render(scene, camera);
    const bridge = useSceneBridge.getState();
    if (!bridge.isCanvasReady && !bridge.webglFailed) bridge.setCanvasReady(true);
  }, 1);

  return null;
}

export function SceneCanvas() {
  const isLowPower = useSceneBridge((s) => s.isLowPower);
  const webglFailed = useSceneBridge((s) => s.webglFailed);
  const [appRoot, setAppRoot] = useState<HTMLElement | null>(null);
  const contextCleanupRef = useRef<(() => void) | null>(null);
  const isSoftwareGpuRef = useRef(false);

  useEffect(() => {
    setAppRoot(document.getElementById('app-root') ?? document.body);
    return () => {
      contextCleanupRef.current?.();
      contextCleanupRef.current = null;
      disposeSharedAssets();
      useSceneBridge.getState().setCanvasReady(false);
    };
  }, []);

  if (!appRoot) {
    return null;
  }

  return (
    <WebGLErrorBoundary>
      <div className={webglFailed ? 'hidden' : 'h-full w-full pointer-events-none'}>
        <Canvas
          frameloop={webglFailed ? 'never' : 'demand'}
          eventSource={appRoot}
          eventPrefix="client"
          dpr={isLowPower ? 1 : [1, 2]}
          camera={{ fov: 38, near: 0.1, far: 50, position: [0, 0, 6.6] }}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            alpha: true,
            stencil: false,
          }}
          style={{ pointerEvents: 'none' }}
          onCreated={({ gl }) => {
            const rawGl = gl.getContext();
            const debugInfo = rawGl.getExtension('WEBGL_debug_renderer_info');
            const rendererStr = String(
              (debugInfo
                ? rawGl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)
                : rawGl.getParameter(rawGl.RENDERER)) ?? ''
            );
            if (/swiftshader|llvmpipe|software|mesa offscreen/i.test(rendererStr)) {
              isSoftwareGpuRef.current = true;
              useSceneBridge.getState().setLowPower(true);
            }

            const domElement = gl.domElement;

            const handleContextLost = (event: Event) => {
              event.preventDefault();
              const bridge = useSceneBridge.getState();
              bridge.setWebglFailed(true);
              bridge.setCanvasReady(false);
            };

            const handleContextRestored = () => {
              const bridge = useSceneBridge.getState();
              bridge.setWebglFailed(false);
              bridge.setCanvasReady(true);
            };

            domElement.addEventListener('webglcontextlost', handleContextLost);
            domElement.addEventListener(
              'webglcontextrestored',
              handleContextRestored
            );

            contextCleanupRef.current?.();
            contextCleanupRef.current = () => {
              domElement.removeEventListener(
                'webglcontextlost',
                handleContextLost
              );
              domElement.removeEventListener(
                'webglcontextrestored',
                handleContextRestored
              );
            };

          }}
        >
          <PerformanceMonitor
            ms={300}
            iterations={6}
            onDecline={() => useSceneBridge.getState().setLowPower(true)}
            onIncline={() => {
              if (!isSoftwareGpuRef.current) {
                useSceneBridge.getState().setLowPower(false);
              }
            }}
            bounds={(refreshrate) => [
              Math.min(28, refreshrate * 0.5),
              refreshrate,
            ]}
          />

          <FrameScheduler />
          <PolarCarouselScene />
          <ProductDetailScene />
          <RootRenderer />
          <View.Port />
        </Canvas>
      </div>
    </WebGLErrorBoundary>
  );
}

export default SceneCanvas;
