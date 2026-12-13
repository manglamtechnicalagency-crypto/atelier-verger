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
  disableTransmission?: boolean;
  interactive?: boolean;
  onSelect?: (slug: string) => void;
  onPointerDown?: (e: ThreeEvent<PointerEvent>) => void;
  onPointerOver?: (e: ThreeEvent<PointerEvent>) => void;
  onPointerOut?: (e: ThreeEvent<PointerEvent>) => void;
  groupRef?: React.RefObject<THREE.Group | null>;
}

interface JarMaterialBundle {
  skuId: string;
  bumpTexture: THREE.CanvasTexture;
  lidMaterial: THREE.MeshStandardMaterial;
  lidFadeMaterial: THREE.MeshStandardMaterial;
  glassMaterial: THREE.MeshPhysicalMaterial;
  fallbackGlassMaterial: THREE.MeshPhysicalMaterial;
  contentsMaterial: THREE.MeshStandardMaterial;
  contentsFadeMaterial: THREE.MeshStandardMaterial;
  labelMaterial: THREE.MeshStandardMaterial;
  labelFadeMaterial: THREE.MeshStandardMaterial;
  disposed: boolean;
}

interface LabelTextureBundle {
  key: string;
  texture: THREE.CanvasTexture;
  disposed: boolean;
}

function createJarMaterialBundle(sku: ProductSKU): JarMaterialBundle {
  const bump = createContentsBumpTexture(sku);

  const lid = new THREE.MeshStandardMaterial({
    color: '#1C1B18',
    roughness: 0.38,
    metalness: 0.45,
    transparent: false,
    opacity: 1,
  });

  const lidFade = new THREE.MeshStandardMaterial({
    color: '#1C1B18',
    roughness: 0.38,
    metalness: 0.45,
    transparent: true,
    depthWrite: false,
    opacity: 1,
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

  const fallbackGlass = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    ior: 1.5,
    thickness: 0.18,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.35,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });

  const contents = new THREE.MeshStandardMaterial({
    color: sku.contentColor,
    roughness: 0.72,
    metalness: 0.02,
    bumpMap: bump,
    bumpScale: 0.035,
    transparent: false,
    opacity: 1,
  });

  const contentsFade = new THREE.MeshStandardMaterial({
    color: sku.contentColor,
    roughness: 0.72,
    metalness: 0.02,
    bumpMap: bump,
    bumpScale: 0.035,
    transparent: true,
    depthWrite: false,
    opacity: 1,
  });

  const label = new THREE.MeshStandardMaterial({
    roughness: 0.85,
    metalness: 0.0,
    side: THREE.FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    transparent: false,
    opacity: 1,
  });

  const labelFade = new THREE.MeshStandardMaterial({
    roughness: 0.85,
    metalness: 0.0,
    side: THREE.FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    transparent: true,
    depthWrite: false,
    opacity: 1,
  });

  return {
    skuId: sku.id,
    bumpTexture: bump,
    lidMaterial: lid,
    lidFadeMaterial: lidFade,
    glassMaterial: glass,
    fallbackGlassMaterial: fallbackGlass,
    contentsMaterial: contents,
    contentsFadeMaterial: contentsFade,
    labelMaterial: label,
    labelFadeMaterial: labelFade,
    disposed: false,
  };
}

function disposeMaterialBundle(bundle: JarMaterialBundle): void {
  if (bundle.disposed) return;
  bundle.disposed = true;
  bundle.bumpTexture.dispose();
  bundle.lidMaterial.dispose();
  bundle.lidFadeMaterial.dispose();
  bundle.glassMaterial.dispose();
  bundle.fallbackGlassMaterial.dispose();
  bundle.contentsMaterial.dispose();
  bundle.contentsFadeMaterial.dispose();
  bundle.labelMaterial.dispose();
  bundle.labelFadeMaterial.dispose();
}

export function JarMesh({
  sku,
  formatIndex = 0,
  scaleMultiplier = 1,
  opacity = 1,
  opacityRef,
  scaleMultiplierRef,
  useBridgeScaleY = false,
  disableTransmission = false,
  interactive = false,
  onSelect,
  onPointerDown,
  onPointerOver,
  onPointerOut,
  groupRef,
}: JarMeshProps) {
  const internalGroupRef = useRef<THREE.Group | null>(null);
  const contentsMeshRef = useRef<THREE.Mesh | null>(null);
  const glassMeshRef = useRef<THREE.Mesh | null>(null);
  const labelMeshRef = useRef<THREE.Mesh | null>(null);
  const lidMeshRef = useRef<THREE.Mesh | null>(null);

  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const hasInitializedScaleRef = useRef<boolean>(false);

  const geometries = useMemo(() => getSharedJarGeometries(), []);

  const format = sku.formats[formatIndex] ?? sku.formats[0];
  const labelKey = `${sku.id}:${format.label}`;

  const initialMaterials = useMemo(() => createJarMaterialBundle(sku), [sku]);
  const materialsRef = useRef<JarMaterialBundle>(initialMaterials);

  const initialLabelBundle = useMemo<LabelTextureBundle>(
    () => ({
      key: labelKey,
      texture: createWrapLabelTexture(sku, format.label),
      disposed: false,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [labelKey]
  );
  const labelBundleRef = useRef<LabelTextureBundle>(initialLabelBundle);

  // Set initial group scale once on first mount so formatIndex changes tween smoothly without snapping.
  useEffect(() => {
    if (!hasInitializedScaleRef.current && internalGroupRef.current) {
      hasInitializedScaleRef.current = true;
      const mult = scaleMultiplierRef
        ? scaleMultiplierRef.current
        : scaleMultiplier;
      const fmtScaleY = useBridgeScaleY
        ? useSceneBridge.getState().targetScaleY
        : format.scaleY;
      internalGroupRef.current.scale.set(mult, fmtScaleY * mult, mult);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync/recreate material bundle cleanly across SKU changes & React 19 StrictMode remounts.
  useEffect(() => {
    let active = materialsRef.current;
    if (active.disposed || active.skuId !== sku.id) {
      active =
        !initialMaterials.disposed && initialMaterials.skuId === sku.id
          ? initialMaterials
          : createJarMaterialBundle(sku);
      materialsRef.current = active;
    }

    // Rebind shared geometries in case SceneCanvas StrictMode cleanup disposed cached geometries.
    const geos = getSharedJarGeometries();
    if (contentsMeshRef.current) {
      contentsMeshRef.current.geometry = geos.contentsGeometry;
      contentsMeshRef.current.material = active.contentsMaterial;
    }
    if (glassMeshRef.current) {
      glassMeshRef.current.geometry = geos.glassGeometry;
      const useFallback =
        disableTransmission || useSceneBridge.getState().isLowPower;
      glassMeshRef.current.material = useFallback
        ? active.fallbackGlassMaterial
        : active.glassMaterial;
    }
    if (labelMeshRef.current) {
      labelMeshRef.current.geometry = geos.labelGeometry;
      labelMeshRef.current.material = active.labelMaterial;
    }
    if (lidMeshRef.current) {
      lidMeshRef.current.geometry = geos.lidGeometry;
      lidMeshRef.current.material = active.lidMaterial;
    }

    return () => {
      disposeMaterialBundle(active);
    };
  }, [sku, initialMaterials, disableTransmission]);

  // Sync/recreate label CanvasTexture cleanly across format changes & StrictMode remounts.
  useEffect(() => {
    let activeLabel = labelBundleRef.current;
    if (activeLabel.disposed || activeLabel.key !== labelKey) {
      activeLabel =
        !initialLabelBundle.disposed && initialLabelBundle.key === labelKey
          ? initialLabelBundle
          : {
              key: labelKey,
              texture: createWrapLabelTexture(sku, format.label),
              disposed: false,
            };
      labelBundleRef.current = activeLabel;
    }

    const activeMaterials = materialsRef.current;
    activeMaterials.labelMaterial.map = activeLabel.texture;
    activeMaterials.labelMaterial.needsUpdate = true;
    activeMaterials.labelFadeMaterial.map = activeLabel.texture;
    activeMaterials.labelFadeMaterial.needsUpdate = true;

    return () => {
      if (!activeLabel.disposed) {
        activeLabel.disposed = true;
        activeLabel.texture.dispose();
      }
    };
  }, [sku, format.label, labelKey, initialLabelBundle]);

  useFrame((_, delta) => {
    const group = internalGroupRef.current;
    const bundle = materialsRef.current;
    if (!group || bundle.disposed) return;

    const {
      lidMaterial,
      lidFadeMaterial,
      glassMaterial,
      fallbackGlassMaterial,
      contentsMaterial,
      contentsFadeMaterial,
      labelMaterial,
      labelFadeMaterial,
    } = bundle;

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
    const isVisible = clampedOpacity > 0.01;
    const shouldTransmit = !disableTransmission && !isLowPower && !isFading;

    if (glassMeshRef.current) {
      const targetGlassMat = shouldTransmit
        ? glassMaterial
        : fallbackGlassMaterial;
      if (glassMeshRef.current.material !== targetGlassMat) {
        glassMeshRef.current.material = targetGlassMat;
      }
      glassMeshRef.current.visible = isVisible;
    }

    fallbackGlassMaterial.opacity = 0.34 * clampedOpacity;
    fallbackGlassMaterial.visible = isVisible;
    glassMaterial.visible = isVisible;

    if (isFading) {
      if (
        contentsMeshRef.current &&
        contentsMeshRef.current.material !== contentsFadeMaterial
      ) {
        contentsMeshRef.current.material = contentsFadeMaterial;
      }
      if (
        lidMeshRef.current &&
        lidMeshRef.current.material !== lidFadeMaterial
      ) {
        lidMeshRef.current.material = lidFadeMaterial;
      }
      if (
        labelMeshRef.current &&
        labelMeshRef.current.material !== labelFadeMaterial
      ) {
        labelMeshRef.current.material = labelFadeMaterial;
      }

      lidFadeMaterial.opacity = clampedOpacity;
      contentsFadeMaterial.opacity = clampedOpacity;
      labelFadeMaterial.opacity = clampedOpacity;
      lidFadeMaterial.visible = isVisible;
      contentsFadeMaterial.visible = isVisible;
      labelFadeMaterial.visible = isVisible;
    } else {
      if (
        contentsMeshRef.current &&
        contentsMeshRef.current.material !== contentsMaterial
      ) {
        contentsMeshRef.current.material = contentsMaterial;
      }
      if (lidMeshRef.current && lidMeshRef.current.material !== lidMaterial) {
        lidMeshRef.current.material = lidMaterial;
      }
      if (
        labelMeshRef.current &&
        labelMeshRef.current.material !== labelMaterial
      ) {
        labelMeshRef.current.material = labelMaterial;
      }

      lidMaterial.opacity = 1;
      contentsMaterial.opacity = 1;
      labelMaterial.opacity = 1;
      lidMaterial.visible = true;
      contentsMaterial.visible = true;
      labelMaterial.visible = true;
    }

    if (contentsMeshRef.current) contentsMeshRef.current.visible = isVisible;
    if (lidMeshRef.current) lidMeshRef.current.visible = isVisible;
    if (labelMeshRef.current) labelMeshRef.current.visible = isVisible;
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

  return (
    <group
      ref={setMergedRef}
      onPointerDown={interactive ? handlePointerDown : undefined}
      onPointerUp={interactive && onSelect ? handlePointerUp : undefined}
      onPointerOver={interactive ? onPointerOver : undefined}
      onPointerOut={interactive ? onPointerOut : undefined}
    >
      <mesh
        ref={contentsMeshRef}
        geometry={geometries.contentsGeometry}
        material={initialMaterials.contentsMaterial}
        renderOrder={1}
      />
      <mesh
        ref={glassMeshRef}
        geometry={geometries.glassGeometry}
        material={
          disableTransmission
            ? initialMaterials.fallbackGlassMaterial
            : initialMaterials.glassMaterial
        }
        renderOrder={2}
      />
      <mesh
        ref={labelMeshRef}
        geometry={geometries.labelGeometry}
        material={initialMaterials.labelMaterial}
        renderOrder={3}
      />
      <mesh
        ref={lidMeshRef}
        geometry={geometries.lidGeometry}
        material={initialMaterials.lidMaterial}
        renderOrder={4}
      />
    </group>
  );
}
