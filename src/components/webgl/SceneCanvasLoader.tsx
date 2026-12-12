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
    let idleId: number | null = null;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let observer: IntersectionObserver | null = null;

    const activate = () => {
      if (cancelled) return;
      cancelled = true;
      setShouldLoad(true);
    };

    const scheduleIdleActivate = () => {
      if (cancelled) return;
      if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
        idleId = window.requestIdleCallback(
          () => {
            activate();
          },
          { timeout: 120 }
        );
      } else {
        timeoutId = setTimeout(activate, 120);
      }
    };

    const interactionEvents: (keyof WindowEventMap)[] = [
      'pointerdown',
      'wheel',
      'keydown',
      'touchstart',
    ];

    const onFirstInteraction = () => {
      activate();
    };

    for (let i = 0; i < interactionEvents.length; i += 1) {
      window.addEventListener(interactionEvents[i], onFirstInteraction, {
        once: true,
        passive: true,
        capture: true,
      });
    }

    const el = containerRef.current;
    if (el && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          for (let i = 0; i < entries.length; i += 1) {
            if (entries[i].isIntersecting) {
              scheduleIdleActivate();
              observer?.disconnect();
              break;
            }
          }
        },
        { threshold: 0.01 }
      );
      observer.observe(el);
    } else {
      scheduleIdleActivate();
    }

    // Hard 120ms fallback in case IntersectionObserver delays on headless/background tabs.
    const fallbackId = setTimeout(activate, 120);

    return () => {
      cancelled = true;
      if (observer) observer.disconnect();
      if (
        idleId !== null &&
        typeof window !== 'undefined' &&
        'cancelIdleCallback' in window
      ) {
        window.cancelIdleCallback(idleId);
      }
      if (timeoutId !== null) clearTimeout(timeoutId);
      clearTimeout(fallbackId);
      for (let i = 0; i < interactionEvents.length; i += 1) {
        window.removeEventListener(interactionEvents[i], onFirstInteraction, {
          capture: true,
        });
      }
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
