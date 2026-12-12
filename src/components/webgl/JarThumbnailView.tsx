'use client';

import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer, PerspectiveCamera, View } from '@react-three/drei';
import * as THREE from 'three';
import type { ProductSKU } from '@/config/catalog';
import { useSceneBridge } from '@/lib/scene-bridge';
import { JarMesh } from './JarMesh';

export interface JarThumbnailViewProps {
  sku: ProductSKU;
  isHovered: boolean;
  className?: string;
}

const HOVER_ROTATION_RAD = 0.2618; // +15 deg

function ThumbnailJar({
  sku,
  isHovered,
}: {
  sku: ProductSKU;
  isHovered: boolean;
}) {
  const spinGroupRef = useRef<THREE.Group | null>(null);

  useFrame((_, delta) => {
    const group = spinGroupRef.current;
    if (!group) return;
    const dt = Math.min(delta, 0.1);
    const targetY = isHovered ? HOVER_ROTATION_RAD : 0;
    group.rotation.y = THREE.MathUtils.damp(group.rotation.y, targetY, 8, dt);
  });

  return (
    <group ref={spinGroupRef} position={[0, -0.05, 0]}>
      <JarMesh sku={sku} formatIndex={0} scaleMultiplier={1.0} />
    </group>
  );
}

export function JarThumbnailView({
  sku,
  isHovered,
  className,
}: JarThumbnailViewProps) {
  const isLowPower = useSceneBridge((s) => s.isLowPower);
  const webglFailed = useSceneBridge((s) => s.webglFailed);

  if (isLowPower || webglFailed) {
    return null;
  }

  const containerClass = className
    ? `relative bg-transparent pointer-events-none ${className}`
    : 'relative h-full w-full bg-transparent pointer-events-none';

  return (
    <View className={containerClass}>
      <PerspectiveCamera makeDefault fov={35} position={[0, 0, 5.2]} />
      <ambientLight intensity={0.7} />
      <directionalLight position={[2, 4, 3]} intensity={1.2} />
      <Environment resolution={64} frames={1}>
        <Lightformer
          form="rect"
          intensity={2.2}
          color="#FFFDF7"
          position={[-3, 1.5, 2]}
          scale={[2, 4, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.6}
          color="#EEF3FF"
          position={[3, 1.0, 2]}
          scale={[2, 4, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={2.0}
          color="#FFFFFF"
          position={[0, 4, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[4, 4, 1]}
        />
      </Environment>
      <ThumbnailJar sku={sku} isHovered={isHovered} />
    </View>
  );
}
