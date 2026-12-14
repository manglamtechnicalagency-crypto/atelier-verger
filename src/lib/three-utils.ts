import * as THREE from 'three';
import type { ProductSKU } from '@/config/catalog';
import type { ScreenBox } from '@/lib/scene-bridge';

export const R_JAR = 0.56;
export const JAR_MIN_Y = -1.0;
export const JAR_MAX_Y = 1.06;
export const JAR_HEIGHT = 2.06;
export const LABEL_RADIUS = 0.563;
export const LABEL_HEIGHT = 0.92;
export const LABEL_MIN_Y = -0.56;
export const LABEL_MAX_Y = 0.36;
export const LABEL_CENTER_Y = -0.1;

// Pre-allocated module-level scratch objects for zero-allocation useFrame updates.
export const SCRATCH_VEC3_A = new THREE.Vector3();
export const SCRATCH_VEC3_B = new THREE.Vector3();
export const SCRATCH_EULER = new THREE.Euler();
export const SCRATCH_BOX3 = new THREE.Box3();
export const SCRATCH_COLOR = new THREE.Color();

export interface SharedJarGeometries {
  glassGeometry: THREE.LatheGeometry;
  lidGeometry: THREE.LatheGeometry;
  contentsGeometry: THREE.LatheGeometry;
  labelGeometry: THREE.CylinderGeometry;
}

export interface ProjectedJarBounds {
  jarBox: ScreenBox;
  labelBox: ScreenBox;
  aboveFoldRatio: number;
}

let cachedGeometries: SharedJarGeometries | null = null;

const SCRATCH_JAR_BOX: ScreenBox = {
  left: 0,
  top: 0,
  right: 0,
  bottom: 0,
  width: 0,
  height: 0,
};

const SCRATCH_LABEL_BOX: ScreenBox = {
  left: 0,
  top: 0,
  right: 0,
  bottom: 0,
  width: 0,
  height: 0,
};

const SCRATCH_BOUNDS_RESULT: ProjectedJarBounds = {
  jarBox: SCRATCH_JAR_BOX,
  labelBox: SCRATCH_LABEL_BOX,
  aboveFoldRatio: 1,
};

// Lathe UVs normally follow point indices. Use physical height so that adding
// bevels to the profile never stretches the pulp or the stamped cap flutes.
function turn(profile: [number, number][]) {
  const geometry = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)), 96
  );
  const { position, uv } = geometry.attributes;
  const bottom = profile[0][1];
  const height = profile[profile.length - 1][1] - bottom;
  for (let i = 0; i < uv.count; i++) {
    uv.setY(i, (position.getY(i) - bottom) / height);
  }
  return geometry;
}

function createGlassGeometry() {
  return turn([
    [0,-0.976], [.38,-0.976], [.452,-.999], [.487,-1], [.517,-.99],
    [.54,-.973], [.554,-.95], [.56,-.917], [.56,-.89], [.557,-.88],
    [.56,-.86], [.56,.47], [.558,.514], [.55,.558], [.535,.601],
    [.51,.645], [.476,.69], [.464,.718], [.464,.73], [.476,.74],
    [.48,.75], [.478,.768], [.46,.78], [.46,.84], [0,.84],
  ]);
}

function createLidGeometry() {
  return turn([
    [0,.8], [.477,.8], [.49,.804], [.5,.815], [.5,.828],
    [.494,.838], [.487,.842], [.487,.864], [.489,.872], [.489,1.005],
    [.487,1.024], [.48,1.042], [.464,1.055], [.45,1.06], [.421,1.06],
    [.41,1.055], [.399,1.043], [.387,1.039], [.358,1.039],
    [.346,1.046], [.331,1.048], [0,1.048],
  ]);
}

function createContentsGeometry() {
  return turn([
    [0,-.94], [.465,-.94], [.505,-.93], [.531,-.906], [.541,-.865],
    [.541,.48], [.536,.527], [.52,.574], [.496,.619], [.47,.654],
    [.46,.657], [.445,.647], [.42,.643], [0,.643],
  ]);
}

function createLabelGeometry(): THREE.CylinderGeometry {
  const geometry = new THREE.CylinderGeometry(
    LABEL_RADIUS,
    LABEL_RADIUS,
    LABEL_HEIGHT,
    96,
    1,
    true,
    -Math.PI / 2,
    Math.PI * 2
  );
  // Shift vertically so the label spans y = -0.56..+0.36 directly in jar local space.
  geometry.translate(0, LABEL_CENTER_Y, 0);
  geometry.computeVertexNormals();
  return geometry;
}

export function getSharedJarGeometries(): SharedJarGeometries {
  if (!cachedGeometries) {
    cachedGeometries = {
      glassGeometry: createGlassGeometry(),
      lidGeometry: createLidGeometry(),
      contentsGeometry: createContentsGeometry(),
      labelGeometry: createLabelGeometry(),
    };
  }
  return cachedGeometries;
}

export function disposeSharedAssets(): void {
  if (!cachedGeometries) return;
  cachedGeometries.glassGeometry.dispose();
  cachedGeometries.lidGeometry.dispose();
  cachedGeometries.contentsGeometry.dispose();
  cachedGeometries.labelGeometry.dispose();
  cachedGeometries = null;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seedInput: string): () => number {
  let state = hashSeed(seedInput) || 1;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createPreserveTexture(sku: ProductSKU) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 352;
  const ctx = canvas.getContext('2d')!;
  const rand = createRng(sku.id);
  ctx.fillStyle = sku.contentColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Translucent pulp, fragments of skin, and pinpricks of light in the syrup.
  for (let i = 0; i < 5200; i++) {
    const x = rand() * canvas.width;
    const y = rand() * canvas.height;
    const pulp = i < 850;
    const r = pulp ? 3 + rand() * 21 : .25 + rand() ** 4 * 2.5;
    const shade = rand() < .54 ? '#260b06' : '#ffdc88';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * Math.PI);
    ctx.scale(1, .32 + rand() * .65);
    ctx.globalAlpha = pulp ? .10 + rand() * .25 : .12 + rand() * .38;
    if (pulp) {
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      grad.addColorStop(0, shade);
      grad.addColorStop(.56, shade + '9a');
      grad.addColorStop(1, shade + '00');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = shade;
    }
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, 2 * Math.PI);
    ctx.fill();
    ctx.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

// Small two-colour botanical block prints, centred on the front panel.
function drawProduce(ctx: CanvasRenderingContext2D, sku: ProductSKU) {
  ctx.save();
  ctx.translate(256, 92);
  const ink = '#343423';
  const green = '#526638';
  const fruit = sku.contentColor;
  function print(path: string, fill: string, stroke = ink) {
    const shape = new Path2D(path);
    ctx.fillStyle = fill;
    ctx.fill(shape);
    ctx.strokeStyle = stroke;
    ctx.stroke(shape);
  }
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.lineWidth = 1.6;
  if (sku.id.startsWith('artichauts')) {
    print('M-4 19 L-2 35 L6 35 L4 19 Z', green);
    for (let row = 0; row < 3; row++) {
      for (const i of [-1, 1, 0]) {
        ctx.save();
        ctx.translate(i * (16 - row * 2), -8 + row * 11);
        ctx.rotate(i * .5);
        print('M0 -22 Q-24 3 0 15 Q24 3 0 -22Z', row === 1 ? '#96a056' : green);
        print('M0 -16 L-3 6 L1 -2Z', '#ccca76', 'transparent');
        ctx.restore();
      }
    }
  } else if (sku.id.startsWith('tomates')) {
    print('M0 -16 C-40 -28 -39 29 0 30 C39 29 40 -28 0 -16Z', '#d64423');
    print('M0 -15 Q-6 -30 -27 -29 Q-22 -12 0 -15 M0 -15 Q12 -39 30 -29 Q21 -11 0 -15Z', green);
    print('M0 -24 L5 -16 L17 -13 L5 -11 L10 -4 L0 -10 L-13 -5 L-6 -13 L-17 -16 L-2 -16Z', green);
    print('M-14 -8 Q-25 -4 -21 7 Q-20 -2 -14 -8', '#ffd189','transparent');
  } else {
    const paired = sku.id.startsWith('mirabelle') || sku.id.startsWith('cerises');
    print('M-2 -23 Q-16 -42 -39 -30 Q-24 -13 -2 -23 M-2 -23 Q14 -40 33 -27 Q16 -10 -2 -23', green);
    print('M-32 -29 L-2 -23 L28 -27', 'transparent', '#b6bc77');
    print(paired ? 'M-17 5 Q-13 -13 0 -28 Q12 -17 16 5' : 'M0 -12 Q3 -20 -4 -31', 'transparent');
    for (const offset of paired ? [-15, 15] : [0]) {
      ctx.save();
      ctx.translate(offset, offset < 0 ? -3 : 1);
      ctx.rotate(offset ? -.22 : .1);
      print(paired
        ? 'M0 -5 C-22 -12 -24 27 -1 30 C18 30 22 -10 0 -5Z'
        : 'M-5 -18 Q-9 -6 -18 3 C-39 38 37 43 19 4 Q7 -9 5 -18Z', fruit);
      print(paired ? 'M-4 -2 Q-15 1 -12 13 Q-10 4 -4 -2' : 'M-4 -10 Q-21 8 -15 17 Q-14 8 -4 -10', '#ffda84','transparent');
      ctx.globalAlpha = .5;
      print('M13 6 Q13 23 1 26 Q16 26 13 6', ink, 'transparent');
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): void {
  const words = text.split(/\s+/);
  let line = '';
  let currentY = y;
  let linesDrawn = 0;

  for (let i = 0; i < words.length; i += 1) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      linesDrawn += 1;
      if (linesDrawn >= maxLines) return;
      line = words[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line && linesDrawn < maxLines) {
    ctx.fillText(line, x, currentY);
  }
}

export function createWrapLabelTexture(
  sku: ProductSKU,
  formatLabel: '250g' | '380g'
): THREE.CanvasTexture {
  const width = 1024;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 536;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const { labelConfig } = sku;
    const ink = labelConfig.inkColor || '#1C1B18';
    const band = labelConfig.bandColor || sku.contentColor;
    ctx.scale(2, 2);
    ctx.fillStyle = '#fff7df';
    ctx.fillRect(0, 0, width, 268);
    const rand = createRng(sku.id);
    for (let i = 0; i < 8500; i++) {
      ctx.fillStyle = 'rgba(78,46,12,0.065)';
      ctx.fillRect(rand() * width, rand() * 268, rand() * 1.8, .65);
    }
    ctx.fillStyle = band;
    ctx.fillRect(0, 6, width, 4);
    ctx.fillRect(0, 258, width, 4);
    ctx.strokeStyle = band;
    ctx.lineWidth = 1;
    ctx.strokeRect(0, 14, width, 240);
    ctx.textAlign = 'center';
    ctx.fillStyle = ink;
    ctx.font = 'bold 18px Georgia, serif';
    ctx.fillText('A T E L I E R   V E R G E R', 256, 43);
    drawProduce(ctx, sku);
    ctx.fillStyle = ink;
    ctx.font = '34px Georgia, serif';
    ctx.fillText(sku.titleLines[0], 256, 159, 262);
    ctx.font = 'italic 39px Georgia, serif';
    ctx.fillText(sku.titleLines[1], 256, 199, 276);
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(`N A N C Y    ·    ${formatLabel}    ·    ${labelConfig.harvestYear}`, 256, 236);

    // Back panel
    ctx.scale(1, 268 / height);
    const margin = 34;
    const panelW = 512 - margin * 2;
    const panelH = height - margin * 2;
    const backLeft = 512 + margin;
    const backRight = 1024 - margin;
    const backInnerLeft = backLeft + 22;
    const backInnerRight = backRight - 22;
    const backInnerW = backInnerRight - backInnerLeft;

    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(backLeft, margin, panelW, panelH);

    ctx.fillStyle = band;
    ctx.fillRect(backInnerLeft, 54, backInnerW, 4);

    ctx.fillStyle = ink;
    ctx.textAlign = 'left';
    ctx.font = '700 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('NUTRITION FACTS / 100G', backInnerLeft, 84);

    const n = labelConfig.nutritionPer100g;
    const rows: [string, string][] = [
      ['Energy', `${n.energyKcal} kcal`],
      ['Total Fat', `${n.fatGrams.toFixed(1)} g`],
      ['Carbohydrates', `${n.carbsGrams.toFixed(1)} g`],
      ['of which sugars', `${n.sugarsGrams.toFixed(1)} g`],
      ['Protein', `${n.proteinGrams.toFixed(1)} g`],
      ['Salt', `${n.saltGrams.toFixed(2)} g`],
    ];

    let rowY = 114;
    for (let i = 0; i < rows.length; i += 1) {
      const [label, val] = rows[i];
      ctx.strokeStyle = 'rgba(28, 27, 24, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(backInnerLeft, rowY + 8);
      ctx.lineTo(backInnerRight, rowY + 8);
      ctx.stroke();

      ctx.fillStyle = i === 3 ? 'rgba(28, 27, 24, 0.72)' : ink;
      ctx.font = i === 3 ? '400 12px "Plus Jakarta Sans", system-ui, sans-serif' : '500 12px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(label, i === 3 ? backInnerLeft + 12 : backInnerLeft, rowY);

      ctx.textAlign = 'right';
      ctx.font = '600 12px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(val, backInnerRight, rowY);

      rowY += 28;
    }

    // Ingredients block
    ctx.fillStyle = ink;
    ctx.textAlign = 'left';
    ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('INGREDIENTS', backInnerLeft, 304);

    ctx.fillStyle = 'rgba(28, 27, 24, 0.85)';
    ctx.font = '400 12px "Plus Jakarta Sans", system-ui, sans-serif';
    drawWrappedText(
      ctx,
      sku.ingredients.join(', ') + '.',
      backInnerLeft,
      324,
      backInnerW,
      17,
      3
    );

    // Footer provenance + weight
    ctx.strokeStyle = 'rgba(28, 27, 24, 0.22)';
    ctx.beginPath();
    ctx.moveTo(backInnerLeft, 404);
    ctx.lineTo(backInnerRight, 404);
    ctx.stroke();

    ctx.fillStyle = 'rgba(28, 27, 24, 0.7)';
    ctx.font = '500 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(labelConfig.batchCode + '  ·  ' + labelConfig.subtitleStamp, backInnerLeft, 434);

    ctx.fillStyle = ink;
    ctx.font = '700 14px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`NET WEIGHT ${formatLabel}`, backInnerRight, 434);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

function projectBoxCorners(
  matrixWorld: THREE.Matrix4,
  camera: THREE.Camera,
  halfWidth: number,
  minY: number,
  maxY: number,
  halfDepth: number,
  viewportWidth: number,
  viewportHeight: number,
  out: ScreenBox
): void {
  let minX = Infinity;
  let minScreenY = Infinity;
  let maxX = -Infinity;
  let maxScreenY = -Infinity;

  for (let ix = 0; ix < 2; ix += 1) {
    const lx = ix === 0 ? -halfWidth : halfWidth;
    for (let iy = 0; iy < 2; iy += 1) {
      const ly = iy === 0 ? minY : maxY;
      for (let iz = 0; iz < 2; iz += 1) {
        const lz = iz === 0 ? -halfDepth : halfDepth;
        SCRATCH_VEC3_A.set(lx, ly, lz);
        SCRATCH_VEC3_A.applyMatrix4(matrixWorld);
        SCRATCH_VEC3_A.project(camera);

        const sx = (SCRATCH_VEC3_A.x * 0.5 + 0.5) * viewportWidth;
        const sy = (-SCRATCH_VEC3_A.y * 0.5 + 0.5) * viewportHeight;

        if (sx < minX) minX = sx;
        if (sx > maxX) maxX = sx;
        if (sy < minScreenY) minScreenY = sy;
        if (sy > maxScreenY) maxScreenY = sy;
      }
    }
  }

  out.left = minX;
  out.top = minScreenY;
  out.right = maxX;
  out.bottom = maxScreenY;
  out.width = Math.max(0, maxX - minX);
  out.height = Math.max(0, maxScreenY - minScreenY);
}

export function projectJarBounds(
  group: THREE.Object3D,
  camera: THREE.Camera,
  viewportWidth: number,
  viewportHeight: number
): ProjectedJarBounds {
  group.updateMatrixWorld(true);
  const w = Math.max(1, viewportWidth);
  const h = Math.max(1, viewportHeight);

  projectBoxCorners(
    group.matrixWorld,
    camera,
    R_JAR,
    JAR_MIN_Y,
    JAR_MAX_Y,
    R_JAR,
    w,
    h,
    SCRATCH_JAR_BOX
  );

  projectBoxCorners(
    group.matrixWorld,
    camera,
    LABEL_RADIUS,
    LABEL_MIN_Y,
    LABEL_MAX_Y,
    LABEL_RADIUS,
    w,
    h,
    SCRATCH_LABEL_BOX
  );

  const visibleTop = Math.max(0, SCRATCH_JAR_BOX.top);
  const visibleBottom = Math.min(h, SCRATCH_JAR_BOX.bottom);
  const visibleHeight = Math.max(0, visibleBottom - visibleTop);
  const ratio =
    SCRATCH_JAR_BOX.height > 0
      ? Math.min(1, Math.max(0, visibleHeight / SCRATCH_JAR_BOX.height))
      : 0;

  SCRATCH_BOUNDS_RESULT.aboveFoldRatio = ratio;
  return SCRATCH_BOUNDS_RESULT;
}
