'use client';

import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import {
  Environment,
  Lightformer,
  PerformanceMonitor,
  View,
} from '@react-three/drei';
import * as THREE from 'three';
import { useSceneBridge } from '@/lib/scene-bridge';
import { disposeSharedAssets } from '@/lib/three-utils';
import { createStudioBackdropMaterial } from '@/shaders/studioBackdrop';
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
  }, 1);

  return null;
}

function StudioBackdropPlane() {
  const initialBackdrop = useMemo(() => createStudioBackdropMaterial(0.55), []);
  const backdropRef = useRef(initialBackdrop);
  const meshRef = useRef<THREE.Mesh | null>(null);
  const disposedRef = useRef(false);

  useEffect(() => {
    if (disposedRef.current) {
      const fresh = createStudioBackdropMaterial(0.55);
      backdropRef.current = fresh;
      disposedRef.current = false;
      if (meshRef.current) {
        meshRef.current.material = fresh.material;
      }
    }
    return () => {
      disposedRef.current = true;
      backdropRef.current.dispose();
    };
  }, []);

  return (
    <mesh
      ref={meshRef}
      position={[0, 0, -4.5]}
      scale={[18, 12, 1]}
      renderOrder={-10}
    >
      <planeGeometry args={[1, 1]} />
      <primitive object={backdropRef.current.material} attach="material" />
    </mesh>
  );
}

export function SceneCanvas() {
  const isLowPower = useSceneBridge((s) => s.isLowPower);
  const webglFailed = useSceneBridge((s) => s.webglFailed);
  const [appRoot, setAppRoot] = useState<HTMLElement | null>(null);
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);
  const contextCleanupRef = useRef<(() => void) | null>(null);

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
          frameloop={webglFailed ? 'never' : 'always'}
          eventSource={appRoot}
          eventPrefix="client"
          dpr={isLowPower ? [1, 1.25] : [1, 2]}
          camera={{ fov: 38, near: 0.1, far: 50, position: [0, 0, 6.6] }}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            alpha: true,
          }}
          style={{ pointerEvents: 'none' }}
          onCreated={({ gl }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.05;
            gl.transmissionResolutionScale = 0.5;

            const rawGl = gl.getContext();
            const debugInfo = rawGl.getExtension('WEBGL_debug_renderer_info');
            const rendererStr = String(
              (debugInfo
                ? rawGl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)
                : rawGl.getParameter(rawGl.RENDERER)) ?? ''
            );
            if (/swiftshader|llvmpipe|software|mesa offscreen/i.test(rendererStr)) {
              useSceneBridge.getState().setLowPower(true);
            }

            const domElement = gl.domElement;
            canvasElRef.current = domElement;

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

            useSceneBridge.getState().setCanvasReady(true);
          }}
        >
          <PerformanceMonitor
            ms={100}
            iterations={2}
            onDecline={() => useSceneBridge.getState().setLowPower(true)}
            bounds={(refreshrate) => [
              Math.min(40, refreshrate * 0.65),
              refreshrate,
            ]}
          />

          <ambientLight intensity={0.45} color="#FFFDF7" />
          <directionalLight
            position={[3.5, 5.5, 4.5]}
            intensity={1.15}
            color="#FFF9EE"
          />
          <directionalLight
            position={[-4.0, 2.0, -3.0]}
            intensity={0.45}
            color="#EEF3FF"
          />

          <Environment resolution={256} frames={1}>
            {/* Left vertical warm studio strip */}
            <Lightformer
              form="rect"
              intensity={2.4}
              color="#FFFDF7"
              position={[-4.2, 0.5, 1.8]}
              scale={[1.4, 6.5, 1]}
              target={[0, 0, 0]}
            />
            {/* Right vertical cool daylight strip */}
            <Lightformer
              form="rect"
              intensity={1.9}
              color="#EEF3FF"
              position={[4.2, 0.2, 1.6]}
              scale={[1.4, 6.5, 1]}
              target={[0, 0, 0]}
            />
            {/* Top overhead softbox */}
            <Lightformer
              form="rect"
              intensity={2.1}
              color="#FFFFFF"
              position={[0, 4.8, 0.5]}
              rotation={[Math.PI / 2, 0, 0]}
              scale={[5.5, 3.2, 1]}
            />
            {/* Rear rim highlight strip */}
            <Lightformer
              form="rect"
              intensity={1.7}
              color="#F8F4EC"
              position={[0, 1.4, -4.2]}
              scale={[5.0, 2.5, 1]}
              target={[0, 0, 0]}
            />
          </Environment>

          <StudioBackdropPlane />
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
