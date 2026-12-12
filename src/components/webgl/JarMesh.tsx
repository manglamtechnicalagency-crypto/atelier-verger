'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { ProductSKU } from '@/config/catalog';
import { useSceneBridge } from '@/lib/scene-bridge';
import {
  createContentsBumpTexture,
  createWrapLabelTexture,
  getSharedJarGeometries,
} from '@/lib/three-utils';

export interface JarMeshProps {
  sku: ProductSKU;
  formatIndex?: 0 | 1;
  scaleMultiplier?: number;
  opacity?: number;
  opacityRef?: React.RefObject<number>;
  scaleMultiplierRef?: React.RefObject<number>;
  useBridgeScaleY?: boolean;
  interactive?: boolean;
  onSelect?: (slug: string) => void;
  onPointerDown?: (e: ThreeEvent<PointerEvent>) => void;
  onPointerOver?: (e: ThreeEvent<PointerEvent>) => void;
  onPointerOut?: (e: ThreeEvent<PointerEvent>) => void;
  groupRef?: React.RefObject<THREE.Group | null>;
}

export function JarMesh({
  sku,
  formatIndex = 0,
  scaleMultiplier = 1,
  opacity = 1,
  opacityRef,
  scaleMultiplierRef,
  useBridgeScaleY = false,
  interactive = false,
  onSelect,
  onPointerDown,
  onPointerOver,
  onPointerOut,
  groupRef,
}: JarMeshProps) {
  const internalGroupRef = useRef<THREE.Group | null>(null);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const wasTransmissiveRef = useRef<boolean>(true);
  const wasFadingRef = useRef<boolean>(false);

  const geometries = useMemo(() => getSharedJarGeometries(), []);

  const format = sku.formats[formatIndex] ?? sku.formats[0];

  const {
    bumpTexture,
    lidMaterial,
    glassMaterial,
    contentsMaterial,
    labelMaterial,
  } = useMemo(() => {
    const bump = createContentsBumpTexture(sku);

    const lid = new THREE.MeshStandardMaterial({
      color: '#1C1B18',
      roughness: 0.38,
      metalness: 0.45,
    });

    const glass = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      transmission: 0.92,
      ior: 1.5,
      thickness: 0.18,
      roughness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.35,
      transparent: false,
      opacity: 1,
    });

    const contents = new THREE.MeshStandardMaterial({
      color: sku.contentColor,
      roughness: 0.72,
      metalness: 0.02,
      bumpMap: bump,
      bumpScale: 0.035,
    });

    const label = new THREE.MeshStandardMaterial({
      roughness: 0.85,
      metalness: 0.0,
      side: THREE.FrontSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    return {
      bumpTexture: bump,
      lidMaterial: lid,
      glassMaterial: glass,
      contentsMaterial: contents,
      labelMaterial: label,
    };
  }, [sku]);

  const labelTexture = useMemo(
    () => createWrapLabelTexture(sku, format.label),
    [sku, format.label]
  );

  useEffect(() => {
    labelMaterial.map = labelTexture;
    labelMaterial.needsUpdate = true;
    return () => {
      labelTexture.dispose();
    };
  }, [labelMaterial, labelTexture]);

  useEffect(() => {
    return () => {
      bumpTexture.dispose();
      lidMaterial.dispose();
      glassMaterial.dispose();
      contentsMaterial.dispose();
      labelMaterial.dispose();
    };
  }, [bumpTexture, lidMaterial, glassMaterial, contentsMaterial, labelMaterial]);

  useFrame((_, delta) => {
    const group = internalGroupRef.current;
    if (!group) return;

    const bridge = useSceneBridge.getState();
    const isLowPower = bridge.isLowPower;

    const targetMult = scaleMultiplierRef
      ? scaleMultiplierRef.current
      : scaleMultiplier;
    const targetFormatScaleY = useBridgeScaleY
      ? bridge.targetScaleY
      : format.scaleY;

    const dt = Math.min(delta, 0.1);
    const nextScaleXZ = THREE.MathUtils.damp(group.scale.x, targetMult, 8, dt);
    const nextScaleY = THREE.MathUtils.damp(
      group.scale.y,
      targetFormatScaleY * targetMult,
      8,
      dt
    );
    group.scale.set(nextScaleXZ, nextScaleY, nextScaleXZ);

    const rawOpacity = opacityRef ? opacityRef.current : opacity;
    const clampedOpacity = THREE.MathUtils.clamp(rawOpacity, 0, 1);
    const isFading = clampedOpacity < 0.99;
    const shouldTransmit = !isLowPower && !isFading;

    if (wasTransmissiveRef.current !== shouldTransmit) {
      wasTransmissiveRef.current = shouldTransmit;
      if (shouldTransmit) {
        glassMaterial.transmission = 0.92;
        glassMaterial.roughness = 0.06;
        glassMaterial.transparent = false;
        glassMaterial.depthWrite = true;
        glassMaterial.opacity = 1;
      } else {
        glassMaterial.transmission = 0;
        glassMaterial.roughness = isLowPower ? 0.08 : 0.06;
        glassMaterial.transparent = true;
        glassMaterial.depthWrite = false;
      }
      glassMaterial.needsUpdate = true;
    }

    if (!shouldTransmit) {
      const baseGlassAlpha = isLowPower ? 0.34 : 0.42;
      glassMaterial.opacity = baseGlassAlpha * clampedOpacity;
    }

    if (wasFadingRef.current !== isFading) {
      wasFadingRef.current = isFading;
      lidMaterial.transparent = isFading;
      contentsMaterial.transparent = isFading;
      labelMaterial.transparent = isFading;
      lidMaterial.needsUpdate = true;
      contentsMaterial.needsUpdate = true;
      labelMaterial.needsUpdate = true;
    }

    if (isFading) {
      const writeDepth = clampedOpacity > 0.5;
      lidMaterial.opacity = clampedOpacity;
      contentsMaterial.opacity = clampedOpacity;
      labelMaterial.opacity = clampedOpacity;
      lidMaterial.depthWrite = writeDepth;
      contentsMaterial.depthWrite = writeDepth;
      labelMaterial.depthWrite = writeDepth;
    } else {
      lidMaterial.opacity = 1;
      contentsMaterial.opacity = 1;
      labelMaterial.opacity = 1;
      lidMaterial.depthWrite = true;
      contentsMaterial.depthWrite = true;
      labelMaterial.depthWrite = true;
    }
  });

  const setMergedRef = (node: THREE.Group | null) => {
    internalGroupRef.current = node;
    if (groupRef) {
      groupRef.current = node;
    }
  };

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive) return;
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
    onPointerDown?.(e);
  };

  const handlePointerUp = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive || !onSelect || !pointerDownPosRef.current) return;
    const dx = e.clientX - pointerDownPosRef.current.x;
    const dy = e.clientY - pointerDownPosRef.current.y;
    pointerDownPosRef.current = null;
    if (Math.hypot(dx, dy) < 6) {
      e.stopPropagation();
      onSelect(sku.slug);
    }
  };

  const initialMult = scaleMultiplierRef
    ? scaleMultiplierRef.current
    : scaleMultiplier;
  const initialScaleY = format.scaleY * initialMult;

  return (
    <group
      ref={setMergedRef}
      scale={[initialMult, initialScaleY, initialMult]}
      onPointerDown={interactive ? handlePointerDown : undefined}
      onPointerUp={interactive && onSelect ? handlePointerUp : undefined}
      onPointerOver={interactive ? onPointerOver : undefined}
      onPointerOut={interactive ? onPointerOut : undefined}
    >
      <mesh
        geometry={geometries.contentsGeometry}
        material={contentsMaterial}
        renderOrder={1}
      />
      <mesh
        geometry={geometries.glassGeometry}
        material={glassMaterial}
        renderOrder={2}
      />
      <mesh
        geometry={geometries.labelGeometry}
        material={labelMaterial}
        renderOrder={3}
      />
      <mesh
        geometry={geometries.lidGeometry}
        material={lidMaterial}
        renderOrder={4}
      />
    </group>
  );
}
