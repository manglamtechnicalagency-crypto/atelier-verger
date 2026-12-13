'use client';

import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { PerspectiveCamera, View } from '@react-three/drei';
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
      <JarMesh sku={sku} formatIndex={0} scaleMultiplier={1.0} disableTransmission />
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
    <View index={2} className={containerClass}>
      <PerspectiveCamera makeDefault fov={35} position={[0, 0, 5.2]} />
      <ambientLight intensity={0.85} color="#FFFDF7" />
      <hemisphereLight args={['#FFFDF7', '#D8D2C5', 0.7]} />
      <directionalLight position={[2.5, 4, 3]} intensity={1.35} color="#FFF9EE" />
      <directionalLight position={[-3, 1.5, -2]} intensity={0.65} color="#EEF3FF" />
      <ThumbnailJar sku={sku} isHovered={isHovered} />
    </View>
  );
}
