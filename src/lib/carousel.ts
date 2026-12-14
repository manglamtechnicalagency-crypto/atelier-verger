import { ATELIER_CATALOG } from '@/config/catalog';

const count = ATELIER_CATALOG.length;

export function wrapIndex(value: number) {
  return ((value % count) + count) % count;
}

export function wheelDistance(value: number) {
  return wrapIndex(value + count / 2) - count / 2;
}

// Fractions of the visible stage, shared by the carousel and detail handoff.
export function carouselHeight(width: number, height: number) {
  const heading = width < 640 ? 224 : 254;
  return Math.min(.51, width / height * 1.03, Math.max(.23, .83 - heading / height));
}

export function carouselCenter(width: number, height: number) {
  return .84 - carouselHeight(width, height) / 2;
}
