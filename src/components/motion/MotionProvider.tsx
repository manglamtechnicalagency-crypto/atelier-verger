'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ATELIER_CATALOG, getSkuBySlug } from '@/config/catalog';
import { initLenisGsap } from '@/lib/lenis-gsap';
import { useSceneBridge } from '@/lib/scene-bridge';

export function MotionProvider({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pathname = usePathname();
  const [isReducedMotion, setIsReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncPreference = () => {
      useSceneBridge.setState({ reducedMotion: mediaQuery.matches });
      setIsReducedMotion(mediaQuery.matches);
    };

    syncPreference();
    mediaQuery.addEventListener('change', syncPreference);

    return () => {
      mediaQuery.removeEventListener('change', syncPreference);
    };
  }, []);

  useEffect(() => {
    const cleanupLenis = initLenisGsap();
    return () => {
      cleanupLenis();
    };
  }, [isReducedMotion]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const updateViewport = () => {
      const isTouch =
        window.matchMedia('(hover: none) and (pointer: coarse)').matches ||
        (navigator.maxTouchPoints > 0 && !window.matchMedia('(pointer: fine)').matches);

      useSceneBridge.getState().setViewport({
        width: window.innerWidth,
        height: window.innerHeight,
        isTouch,
        dpr: window.devicePixelRatio || 1,
      });
    };

    updateViewport();
    window.addEventListener('resize', updateViewport, { passive: true });

    return () => {
      window.removeEventListener('resize', updateViewport);
    };
  }, []);

  useEffect(() => {
    if (!pathname) return;

    const bridge = useSceneBridge.getState();
    bridge.setCursorState('default');
    bridge.setHoveredSku(null);

    if (pathname === '/') {
      bridge.setMode('carousel');
      bridge.setDragRotationY(0);
      bridge.setDragRotationX(0);
      bridge.setZoomLevel(1.0);
      bridge.setDetailScrollProgress(0);
      bridge.setTransitionProgress(0);
    } else if (pathname.startsWith('/product/')) {
      const slug = pathname.slice('/product/'.length).split('/')[0] ?? '';
      const sku = getSkuBySlug(slug);
      if (sku) {
        const skuIndex = ATELIER_CATALOG.findIndex((item) => item.id === sku.id);
        bridge.setActiveSku(sku.id);
        bridge.setFormatIndex(0, sku.formats[0].scaleY);
        bridge.setMode('detail');
        bridge.setDetailScrollProgress(0);
        bridge.setTransitionProgress(0);
        bridge.setDragRotationY(0);
        bridge.setDragRotationX(0);
        bridge.setZoomLevel(1.0);
        if (skuIndex >= 0) {
          bridge.setCarouselProgress(skuIndex);
        }
      }
    }

    if (typeof window !== 'undefined') {
      gsap.registerPlugin(ScrollTrigger);
      const frameId = window.requestAnimationFrame(() => {
        ScrollTrigger.refresh();
      });
      return () => {
        window.cancelAnimationFrame(frameId);
      };
    }
  }, [pathname]);

  return (
    <div
      id="app-root"
      data-reduced-motion={isReducedMotion ? 'true' : 'false'}
      className="relative min-h-screen"
    >
      {children}
    </div>
  );
}
