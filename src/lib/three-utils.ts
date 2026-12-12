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

function createGlassGeometry(): THREE.LatheGeometry {
  const points: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -1.0),
    new THREE.Vector2(0.46, -1.0),
    new THREE.Vector2(0.53, -0.97),
    new THREE.Vector2(0.555, -0.92),
    new THREE.Vector2(0.56, -0.85),
    new THREE.Vector2(0.56, 0.46),
    new THREE.Vector2(0.55, 0.55),
    new THREE.Vector2(0.515, 0.64),
    new THREE.Vector2(0.47, 0.72),
    new THREE.Vector2(0.45, 0.77),
    new THREE.Vector2(0.45, 0.79),
    new THREE.Vector2(0.475, 0.805),
    new THREE.Vector2(0.475, 0.84),
    new THREE.Vector2(0.43, 0.84),
    new THREE.Vector2(0.0, 0.84),
  ];
  const geometry = new THREE.LatheGeometry(points, 48);
  geometry.computeVertexNormals();
  return geometry;
}

function createLidGeometry(): THREE.LatheGeometry {
  const points: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.8),
    new THREE.Vector2(0.45, 0.8),
    new THREE.Vector2(0.482, 0.805),
    new THREE.Vector2(0.485, 0.825),
    new THREE.Vector2(0.476, 0.855),
    new THREE.Vector2(0.476, 1.01),
    new THREE.Vector2(0.462, 1.042),
    new THREE.Vector2(0.425, 1.06),
    new THREE.Vector2(0.0, 1.06),
  ];
  const geometry = new THREE.LatheGeometry(points, 48);
  geometry.computeVertexNormals();
  return geometry;
}

function createContentsGeometry(): THREE.LatheGeometry {
  const points: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.92),
    new THREE.Vector2(0.44, -0.92),
    new THREE.Vector2(0.495, -0.88),
    new THREE.Vector2(0.51, -0.82),
    new THREE.Vector2(0.51, 0.45),
    new THREE.Vector2(0.495, 0.515),
    new THREE.Vector2(0.43, 0.545),
    new THREE.Vector2(0.28, 0.558),
    new THREE.Vector2(0.12, 0.56),
    new THREE.Vector2(0.0, 0.558),
  ];
  const geometry = new THREE.LatheGeometry(points, 48);
  geometry.computeVertexNormals();
  return geometry;
}

function createLabelGeometry(): THREE.CylinderGeometry {
  const geometry = new THREE.CylinderGeometry(
    LABEL_RADIUS,
    LABEL_RADIUS,
    LABEL_HEIGHT,
    48,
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

export function createContentsBumpTexture(sku: ProductSKU): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const rand = createRng(sku.id);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);

    // Organic pulp / preserve mottling wrapped seamlessly across X.
    for (let i = 0; i < 240; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      const radius = 3 + rand() * 14;
      const tone = Math.round(92 + rand() * 90);
      const alpha = 0.14 + rand() * 0.2;

      for (let wrap = -1; wrap <= 1; wrap += 1) {
        const wx = x + wrap * size;
        const grad = ctx.createRadialGradient(wx, y, 0, wx, y, radius);
        grad.addColorStop(0, `rgba(${tone},${tone},${tone},${alpha})`);
        grad.addColorStop(1, `rgba(${tone},${tone},${tone},0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(wx, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Fine seed/skin stipple specks.
    for (let i = 0; i < 900; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 0.6 + rand() * 1.4;
      const lum = rand() > 0.45 ? 215 : 52;
      ctx.fillStyle = `rgba(${lum},${lum},${lum},0.28)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 1.5);
  texture.needsUpdate = true;
  return texture;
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
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const { labelConfig } = sku;
    const ink = labelConfig.inkColor || '#1C1B18';
    const band = labelConfig.bandColor || sku.contentColor;
    const accent = labelConfig.accentColor || '#C64B32';

    // Warm cream uncoated paper base.
    ctx.fillStyle = '#F3F0E9';
    ctx.fillRect(0, 0, width, height);

    // Subtle paper fiber texture.
    const rand = createRng(`${sku.id}:${formatLabel}`);
    for (let i = 0; i < 1600; i += 1) {
      const px = rand() * width;
      const py = rand() * height;
      const shade = rand() > 0.5 ? 'rgba(28, 27, 24, 0.025)' : 'rgba(255, 255, 255, 0.25)';
      ctx.fillStyle = shade;
      ctx.fillRect(px, py, 2, 1);
    }

    // Subtle divider seam marks at x = 0 / 512 / 1024
    ctx.strokeStyle = 'rgba(28, 27, 24, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(512, 26);
    ctx.lineTo(512, height - 26);
    ctx.stroke();

    // --------------------------------------------------------
    // FRONT EDITORIAL PANEL: x = 0..512 (centered at x = 256, u = 0.25 facing +Z)
    // --------------------------------------------------------
    const frontX = 256;
    const margin = 34;
    const panelW = 512 - margin * 2;
    const panelH = height - margin * 2;

    // Outer thin ink hairline border
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(margin, margin, panelW, panelH);

    // Inner accent hairline border
    ctx.strokeStyle = 'rgba(28, 27, 24, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(margin + 7, margin + 7, panelW - 14, panelH - 14);

    // Micro house header
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.font = '600 14px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('A T E L I E R   V E R G E R', frontX, 74);

    ctx.fillStyle = 'rgba(28, 27, 24, 0.65)';
    ctx.font = '500 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('CONSERVERIE ARTISANALE · NANCY', frontX, 94);

    // Band color rule
    ctx.fillStyle = band;
    ctx.fillRect(margin + 28, 110, panelW - 56, 6);

    // Category pill text
    ctx.fillStyle = accent;
    ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(sku.category.toUpperCase(), frontX, 144);

    // Editorial serif title lines
    ctx.fillStyle = ink;
    ctx.font = '500 48px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(sku.titleLines[0], frontX, 206);
    ctx.font = 'italic 500 44px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(sku.titleLines[1], frontX, 256);

    // Stamp & origin
    ctx.strokeStyle = 'rgba(28, 27, 24, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(margin + 64, 286);
    ctx.lineTo(512 - margin - 64, 286);
    ctx.stroke();

    ctx.fillStyle = ink;
    ctx.font = '600 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(labelConfig.subtitleStamp, frontX, 314);

    ctx.fillStyle = 'rgba(28, 27, 24, 0.72)';
    ctx.font = '500 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(sku.origin, frontX, 340);

    // Accent dot ornament
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(frontX, 374, 4, 0, Math.PI * 2);
    ctx.fill();

    // Bottom metadata strip
    ctx.strokeStyle = 'rgba(28, 27, 24, 0.22)';
    ctx.beginPath();
    ctx.moveTo(margin + 28, 404);
    ctx.lineTo(512 - margin - 28, 404);
    ctx.stroke();

    ctx.fillStyle = ink;
    ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(labelConfig.batchCode, margin + 28, 434);

    ctx.textAlign = 'center';
    ctx.fillText(`RÉCOLTE ${labelConfig.harvestYear}`, frontX, 434);

    ctx.textAlign = 'right';
    ctx.font = '700 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(`${formatLabel} e`, 512 - margin - 28, 434);

    // --------------------------------------------------------
    // BACK NUTRITION PANEL: x = 512..1024 (centered at x = 768, u = 0.75 facing -Z)
    // --------------------------------------------------------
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
    ctx.fillText('VALEURS NUTRITIONNELLES MOYENNES / 100g', backInnerLeft, 84);

    const n = labelConfig.nutritionPer100g;
    const rows: [string, string][] = [
      ['Énergie', `${n.energyKcal} kcal`],
      ['Matières grasses', `${n.fatGrams.toFixed(1)} g`],
      ['Glucides', `${n.carbsGrams.toFixed(1)} g`],
      ['dont sucres', `${n.sugarsGrams.toFixed(1)} g`],
      ['Protéines', `${n.proteinGrams.toFixed(1)} g`],
      ['Sel', `${n.saltGrams.toFixed(2)} g`],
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
    ctx.fillText('INGRÉDIENTS', backInnerLeft, 304);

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
    ctx.fillText('14 Rue des Vergers, 54000 Nancy — France', backInnerLeft, 434);

    ctx.fillStyle = ink;
    ctx.font = '700 14px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`POIDS NET ${formatLabel} e`, backInnerRight, 434);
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
