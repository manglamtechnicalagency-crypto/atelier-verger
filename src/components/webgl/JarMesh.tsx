'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { ProductSKU } from '@/config/catalog';
import { useSceneBridge } from '@/lib/scene-bridge';
import {
  createPreserveTexture,
  createWrapLabelTexture,
  getSharedJarGeometries,
} from '@/lib/three-utils';
import { jarVertex, jarFragment } from '@/shaders/jarStudio';

export interface JarMeshProps {
  sku: ProductSKU;
  formatIndex?: 0 | 1;
  scaleMultiplier?: number;
  opacity?: number;
  opacityRef?: React.RefObject<number>;
  scaleMultiplierRef?: React.RefObject<number>;
  useBridgeScaleY?: boolean;
  highRes?: boolean;
  interactive?: boolean;
  onSelect?: (slug: string) => void;
  onPointerDown?: (e: ThreeEvent<PointerEvent>) => void;
  onPointerOver?: (e: ThreeEvent<PointerEvent>) => void;
  onPointerOut?: (e: ThreeEvent<PointerEvent>) => void;
  onDoubleClick?: (e: ThreeEvent<MouseEvent>) => void;
  groupRef?: React.RefObject<THREE.Group | null>;
}

const parts = ['PRESERVE', 'GLASS', 'PAPER', 'LID'] as const;
const defines = parts.map(part => ({ [part]: 1 }));

export function JarMesh({
  sku, formatIndex = 0, scaleMultiplier = 1, opacity = 1,
  opacityRef, scaleMultiplierRef, useBridgeScaleY = false, highRes = false,
  interactive = false, onSelect, onPointerDown, onPointerOver, onPointerOut, onDoubleClick, groupRef,
}: JarMeshProps) {
  const internalGroupRef = useRef<THREE.Group | null>(null);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const { glassGeometry, lidGeometry, contentsGeometry, labelGeometry } = getSharedJarGeometries();
  const geometries = [contentsGeometry, glassGeometry, labelGeometry, lidGeometry];
  const format = sku.formats[formatIndex];
  const pulp = useMemo(() => createPreserveTexture(sku, highRes), [sku, highRes]);
  const label = useMemo(() => createWrapLabelTexture(sku, format.label, highRes), [sku, format.label, highRes]);
  useEffect(() => () => pulp.dispose(), [pulp]);
  useEffect(() => () => label.dispose(), [label]);

  const contentColorVec = useMemo(() => new THREE.Color(sku.contentColor), [sku.contentColor]);
  const pointerVec = useMemo(() => new THREE.Vector2(0, 0), []);

  const materials = useRef<(THREE.ShaderMaterial | null)[]>([]);
  const uniforms = useMemo(() => parts.map(part => ({
    opacity: { value: 1 },
    surface: { value: part === 'PAPER' ? label : pulp },
    uPointer: { value: pointerVec },
    uContentColor: { value: contentColorVec },
  })), [pulp, label, pointerVec, contentColorVec]);
  const height = useRef<number>(format.scaleY);
  const shadow = useRef<THREE.ShaderMaterial>(null);
  const shadowPlane = useRef<THREE.Mesh>(null);

  useFrame((_, delta) => {
    const group = internalGroupRef.current;
    if (!group) return;
    const bridge = useSceneBridge.getState();
    const dt = delta > .2 ? 1 / 60 : Math.min(delta, .08);
    const mult = scaleMultiplierRef?.current ?? scaleMultiplier;
    const target = useBridgeScaleY ? bridge.targetScaleY : format.scaleY;
    height.current = bridge.reducedMotion ? target :
      THREE.MathUtils.damp(height.current, target, 9, dt);
    group.scale.set(mult, height.current * mult, mult);
    const alpha = opacityRef?.current ?? opacity;
    group.visible = alpha > .001;

    // Smooth live studio softbox sweep following pointer / tilt
    const targetPx = bridge.reducedMotion ? 0 : bridge.pointerNorm.x;
    const targetPy = bridge.reducedMotion ? 0 : bridge.pointerNorm.y;
    pointerVec.x = THREE.MathUtils.damp(pointerVec.x, targetPx, 6, dt);
    pointerVec.y = THREE.MathUtils.damp(pointerVec.y, targetPy, 6, dt);

    for (const material of materials.current) {
      if (material) material.uniforms.opacity.value = alpha;
    }
    if (shadow.current) shadow.current.uniforms.opacity.value = alpha;
    // Keep the contact shadow on the shelf while the label turns.
    if (shadowPlane.current && group.parent) {
      shadowPlane.current.rotation.y = -group.parent.rotation.y;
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

  return (
    <group
      ref={setMergedRef}
      onPointerDown={interactive ? handlePointerDown : undefined}
      onPointerUp={interactive && onSelect ? handlePointerUp : undefined}
      onPointerOver={interactive ? onPointerOver : undefined}
      onPointerOut={interactive ? onPointerOut : undefined}
      onDoubleClick={interactive ? onDoubleClick : undefined}
    >
      <mesh ref={shadowPlane} position={[0, -1.086, 0]} raycast={() => {}}>
        <planeGeometry args={[2.10, .34]} />
        <shaderMaterial
          ref={shadow}
          transparent depthWrite={false}
          uniforms={{ opacity: { value: 1 } }}
          vertexShader={jarVertex}
          fragmentShader={`
            varying vec2 vUv;
            uniform float opacity;
            void main() {
              vec2 p = (vUv - .5) * 2.;
              float d = dot(p,p);
              float shade = .28 * exp(-4. * d) + .39 * exp(-12. * d);
              gl_FragColor = vec4(.085,.049,.024,shade * opacity);
            }`}
        />
      </mesh>
      {parts.map((part, i) => (
        <mesh key={part} geometry={geometries[i]} renderOrder={i + 1}>
          <shaderMaterial
            ref={node => { materials.current[i] = node; }}
            uniforms={uniforms[i]}
            defines={defines[i]}
            vertexShader={jarVertex}
            fragmentShader={jarFragment}
            transparent
            depthWrite={part !== 'GLASS'}
          />
        </mesh>
      ))}
    </group>
  );
}
