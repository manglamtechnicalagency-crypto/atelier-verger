'use client';

import React, { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';

const SceneCanvas = dynamic(() => import('./SceneCanvas'), { ssr: false });

export function SceneCanvasLoader() {
  const [shouldLoad, setShouldLoad] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (shouldLoad) return;

    let cancelled = false;
    const activate = () => {
      if (cancelled) return;
      cancelled = true;
      setShouldLoad(true);
    };

    const opts: AddEventListenerOptions = {
      once: true,
      passive: true,
      capture: true,
    };

    window.addEventListener('pointerdown', activate, opts);
    window.addEventListener('wheel', activate, opts);
    window.addEventListener('keydown', activate, opts);
    window.addEventListener('touchstart', activate, opts);

    // Load shortly after mount/paint so first frame stays responsive.
    const fallbackId = window.setTimeout(activate, 120);

    let observer: IntersectionObserver | undefined;
    let idleId: number | undefined;
    const el = containerRef.current;
    if (el && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            if ('requestIdleCallback' in window) {
              idleId = window.requestIdleCallback(activate, { timeout: 120 });
            } else {
              activate();
            }
            observer?.disconnect();
          }
        },
        { threshold: 0.01 }
      );
      observer.observe(el);
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
      if (idleId !== undefined && 'cancelIdleCallback' in window) {
        window.cancelIdleCallback(idleId);
      }
      window.clearTimeout(fallbackId);
      window.removeEventListener('pointerdown', activate, { capture: true });
      window.removeEventListener('wheel', activate, { capture: true });
      window.removeEventListener('keydown', activate, { capture: true });
      window.removeEventListener('touchstart', activate, { capture: true });
    };
  }, [shouldLoad]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="fixed inset-0 z-10 pointer-events-none"
    >
      {shouldLoad ? <SceneCanvas /> : null}
    </div>
  );
}

export default SceneCanvasLoader;
