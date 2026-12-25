import { create } from 'zustand';

export type SceneMode = 'carousel' | 'transitioning' | 'detail';

export type CursorState = 'default' | 'hover-jar' | 'drag' | 'explore' | 'pointer';

export interface ViewportInfo {
  width: number;
  height: number;
  isTouch: boolean;
  dpr: number;
}

export interface ScreenBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface SceneDebugSnapshot {
  activeSkuId: string;
  mode: SceneMode;
  scaleY: number;
  pitchDeg: number;
  jarScreenBox: ScreenBox | null;
  labelScreenBox: ScreenBox | null;
  aboveFoldRatio: number;
  fpsEstimate: number;
}

declare global {
  interface Window {
    __ATELIER_DEBUG__?: SceneDebugSnapshot;
  }
}

export interface SceneBridgeState {
  mode: SceneMode;
  activeSkuId: string;
  selectedFormatIndex: 0 | 1;
  carouselProgress: number;
  detailScrollProgress: number;
  hoveredSkuId: string | null;
  cursorState: CursorState;
  viewport: ViewportInfo;
  dragRotationY: number;
  dragRotationX: number;
  zoomLevel: number;
  pointerNorm: { x: number; y: number };
  targetScaleY: number;
  transitionProgress: number;
  isCanvasReady: boolean;
  webglFailed: boolean;
  reducedMotion: boolean;
  isLowPower: boolean;
  setMode: (mode: SceneMode) => void;
  setActiveSku: (skuId: string) => void;
  setFormatIndex: (index: 0 | 1, targetScaleY: number) => void;
  setCarouselProgress: (progress: number) => void;
  setDetailScrollProgress: (progress: number) => void;
  setHoveredSku: (skuId: string | null) => void;
  setCursorState: (cursorState: CursorState) => void;
  setViewport: (viewport: ViewportInfo) => void;
  setDragRotationY: (rotationY: number) => void;
  setDragRotationX: (rotationX: number) => void;
  setZoomLevel: (zoom: number) => void;
  setPointerNorm: (x: number, y: number) => void;
  setTransitionProgress: (progress: number) => void;
  setCanvasReady: (ready: boolean) => void;
  setWebglFailed: (failed: boolean) => void;
  setLowPower: (lowPower: boolean) => void;
}

export const useSceneBridge = create<SceneBridgeState>((set, get) => ({
  mode: 'carousel',
  activeSkuId: 'mirabelle-de-lorraine',
  selectedFormatIndex: 0,
  carouselProgress: 0,
  detailScrollProgress: 0,
  hoveredSkuId: null,
  cursorState: 'default',
  viewport: {
    width: 1440,
    height: 900,
    isTouch: false,
    dpr: 1,
  },
  dragRotationY: 0,
  dragRotationX: 0,
  zoomLevel: 1.0,
  pointerNorm: { x: 0, y: 0 },
  targetScaleY: 1.0,
  transitionProgress: 0,
  isCanvasReady: false,
  webglFailed: false,
  reducedMotion: false,
  isLowPower: false,

  setMode: (mode) => {
    if (get().mode !== mode) set({ mode });
  },
  setActiveSku: (activeSkuId) => {
    if (get().activeSkuId !== activeSkuId) set({ activeSkuId });
  },
  setFormatIndex: (selectedFormatIndex, targetScaleY) => {
    const state = get();
    if (
      state.selectedFormatIndex !== selectedFormatIndex ||
      state.targetScaleY !== targetScaleY
    ) {
      set({ selectedFormatIndex, targetScaleY });
    }
  },
  setCarouselProgress: (carouselProgress) => {
    if (get().carouselProgress !== carouselProgress) set({ carouselProgress });
  },
  setDetailScrollProgress: (detailScrollProgress) => {
    if (get().detailScrollProgress !== detailScrollProgress) {
      set({ detailScrollProgress });
    }
  },
  setHoveredSku: (hoveredSkuId) => {
    if (get().hoveredSkuId !== hoveredSkuId) set({ hoveredSkuId });
  },
  setCursorState: (cursorState) => {
    if (get().cursorState !== cursorState) set({ cursorState });
  },
  setViewport: (viewport) => {
    const prev = get().viewport;
    if (
      prev.width !== viewport.width ||
      prev.height !== viewport.height ||
      prev.isTouch !== viewport.isTouch ||
      prev.dpr !== viewport.dpr
    ) {
      set({ viewport });
    }
  },
  setDragRotationY: (dragRotationY) => {
    if (get().dragRotationY !== dragRotationY) set({ dragRotationY });
  },
  setDragRotationX: (dragRotationX) => {
    if (get().dragRotationX !== dragRotationX) set({ dragRotationX });
  },
  setZoomLevel: (zoomLevel) => {
    const clamped = Math.max(1.0, Math.min(1.42, zoomLevel));
    if (get().zoomLevel !== clamped) set({ zoomLevel: clamped });
  },
  setPointerNorm: (x, y) => {
    const prev = get().pointerNorm;
    if (Math.abs(prev.x - x) > 0.002 || Math.abs(prev.y - y) > 0.002) {
      set({ pointerNorm: { x, y } });
    }
  },
  setTransitionProgress: (transitionProgress) => {
    if (get().transitionProgress !== transitionProgress) {
      set({ transitionProgress });
    }
  },
  setCanvasReady: (isCanvasReady) => {
    if (get().isCanvasReady !== isCanvasReady) set({ isCanvasReady });
  },
  setWebglFailed: (webglFailed) => {
    if (get().webglFailed !== webglFailed) set({ webglFailed });
  },
  setLowPower: (isLowPower) => {
    if (get().isLowPower !== isLowPower) set({ isLowPower });
  },
}));
