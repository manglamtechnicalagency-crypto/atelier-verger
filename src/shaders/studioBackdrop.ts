import * as THREE from 'three';

export const studioVertexShader = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const studioFragmentShader = /* glsl */ `
  precision mediump float;

  varying vec2 vUv;
  uniform float uIntensity;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    vec2 centered = vUv - vec2(0.5, 0.52);
    float dist = length(centered);
    float vignette = smoothstep(0.18, 0.88, dist);
    float grain = (hash12(vUv * 512.0) - 0.5) * 0.035;

    // Warm cream shadow falloff that stays airy and unobtrusive over #F3F0E9
    vec3 shadowTint = vec3(0.86, 0.83, 0.77);
    float alpha = clamp((vignette * 0.12 + abs(grain) * 0.4) * uIntensity, 0.0, 0.16);
    gl_FragColor = vec4(shadowTint, alpha);
  }
`;

export interface StudioBackdropHandle {
  material: THREE.ShaderMaterial;
  dispose: () => void;
}

export function createStudioBackdropMaterial(intensity = 0.65): StudioBackdropHandle {
  const material = new THREE.ShaderMaterial({
    vertexShader: studioVertexShader,
    fragmentShader: studioFragmentShader,
    uniforms: {
      uIntensity: { value: intensity },
    },
    transparent: true,
    depthWrite: false,
  });

  return {
    material,
    dispose: () => {
      material.dispose();
    },
  };
}
