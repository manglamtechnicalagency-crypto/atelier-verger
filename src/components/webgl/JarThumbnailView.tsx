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
    const hover = isHovered && !useSceneBridge.getState().reducedMotion;
    const targetY = hover ? HOVER_ROTATION_RAD : 0;
    const targetScale = hover ? 1.07 : 1.0;
    group.position.y = THREE.MathUtils.damp(group.position.y, hover ? .07 : -.05, 10, dt);
    group.rotation.z = THREE.MathUtils.damp(group.rotation.z, hover ? -.055 : 0, 10, dt);
    group.rotation.x = THREE.MathUtils.damp(group.rotation.x, hover ? 0.08 : 0.02, 9, dt);
    group.rotation.y = THREE.MathUtils.damp(group.rotation.y, targetY, 8, dt);
    const nextScale = THREE.MathUtils.damp(group.scale.x, targetScale, 10, dt);
    group.scale.setScalar(nextScale);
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
    <View index={2} className={containerClass}>
      <PerspectiveCamera makeDefault fov={35} position={[0, 0, 5.2]} />
      <ThumbnailJar sku={sku} isHovered={isHovered} />
    </View>
  );
}
