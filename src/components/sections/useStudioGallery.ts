'use client';

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { computeVelocitySkew } from '@/lib/lenis-gsap';

export const TOTAL_PANELS = 3;

export function useStudioGallery() {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const skewTargetRef = useRef<HTMLDivElement | null>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const dragStateRef = useRef({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    lastX: 0,
    lastTime: 0,
  });
  const wakeSkew = useRef(() => {});
  const skewRef = useRef({ current: 0, target: 0 });
  const scrollVelocityRef = useRef({ lastLeft: 0, lastTime: 0 });
  const programmaticTargetRef = useRef<{ index: number; left: number } | null>(
    null
  );
  const programmaticTimeoutRef = useRef<number | null>(null);

  const clearProgrammaticTarget = () => {
    programmaticTargetRef.current = null;
    if (programmaticTimeoutRef.current !== null) {
      window.clearTimeout(programmaticTimeoutRef.current);
      programmaticTimeoutRef.current = null;
    }
  };

  const scheduleProgrammaticTimeout = (delayMs: number) => {
    if (programmaticTimeoutRef.current !== null) {
      window.clearTimeout(programmaticTimeoutRef.current);
    }
    programmaticTimeoutRef.current = window.setTimeout(() => {
      programmaticTargetRef.current = null;
      programmaticTimeoutRef.current = null;
    }, delayMs);
  };

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const handleScrollEnd = () => {
      const target = programmaticTargetRef.current;
      if (!target) return;

      clearProgrammaticTarget();
      if (track.clientWidth === 0) return;

      const settledIndex =
        Math.abs(track.scrollLeft - target.left) <= 8
          ? target.index
          : Math.max(
              0,
              Math.min(
                TOTAL_PANELS - 1,
                Math.round(track.scrollLeft / track.clientWidth)
              )
            );
      setActiveIndex(settledIndex);
    };

    track.addEventListener('scrollend', handleScrollEnd);
    return () => {
      track.removeEventListener('scrollend', handleScrollEnd);
      if (programmaticTimeoutRef.current !== null) {
        window.clearTimeout(programmaticTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mql.matches);
    sync();
    mql.addEventListener('change', sync);
    return () => mql.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      if (skewTargetRef.current) {
        skewTargetRef.current.style.transform = 'skewX(0deg)';
      }
      return;
    }

    let rafId = 0;
    const tick = () => {
      const s = skewRef.current;
      s.target *= 0.86;
      s.current += (s.target - s.current) * 0.22;
      if (Math.abs(s.current) < 0.01) s.current = 0;

      if (skewTargetRef.current) {
        skewTargetRef.current.style.transform = `skewX(${s.current.toFixed(3)}deg)`;
      }
      rafId =
        s.current || Math.abs(s.target) > 0.01
          ? window.requestAnimationFrame(tick)
          : 0;
    };
    wakeSkew.current = () => {
      if (!rafId) rafId = window.requestAnimationFrame(tick);
    };
    return () => {
      wakeSkew.current = () => {};
      window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  const goToPanel = (index: number) => {
    const clamped = Math.max(0, Math.min(TOTAL_PANELS - 1, index));
    setActiveIndex(clamped);
    const track = trackRef.current;
    if (!track) return;

    const targetLeft = clamped * track.clientWidth;
    clearProgrammaticTarget();

    if (!reducedMotion && Math.abs(track.scrollLeft - targetLeft) > 8) {
      programmaticTargetRef.current = { index: clamped, left: targetLeft };
      scheduleProgrammaticTimeout(2200);
    }

    track.scrollTo({
      left: targetLeft,
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  };

  const handleScroll = () => {
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return;

    const now = performance.now();
    const dt = Math.max(8, now - scrollVelocityRef.current.lastTime);
    const dx = track.scrollLeft - scrollVelocityRef.current.lastLeft;
    scrollVelocityRef.current.lastLeft = track.scrollLeft;
    scrollVelocityRef.current.lastTime = now;

    if (!reducedMotion && Math.abs(dx) > 1) {
      const velocity = (dx / dt) * 1000;
      skewRef.current.target = computeVelocitySkew(velocity);
      wakeSkew.current();
    }

    const target = programmaticTargetRef.current;
    if (target) {
      if (Math.abs(track.scrollLeft - target.left) <= 8) {
        clearProgrammaticTarget();
        setActiveIndex(target.index);
      } else {
        scheduleProgrammaticTimeout(1200);
      }
      return;
    }

    const nextIdx = Math.round(track.scrollLeft / track.clientWidth);
    const clamped = Math.max(0, Math.min(TOTAL_PANELS - 1, nextIdx));
    if (clamped !== activeIndex) {
      setActiveIndex(clamped);
    }
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    clearProgrammaticTarget();
    if (event.pointerType === 'touch') return;
    const track = trackRef.current;
    if (!track) return;

    dragStateRef.current = {
      active: true,
      startX: event.clientX,
      startScrollLeft: track.scrollLeft,
      lastX: event.clientX,
      lastTime: performance.now(),
    };
    setIsDragging(true);
    track.style.scrollBehavior = 'auto';
    track.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    const track = trackRef.current;
    if (!drag.active || !track) return;

    const deltaX = event.clientX - drag.startX;
    track.scrollLeft = drag.startScrollLeft - deltaX;

    const now = performance.now();
    const dt = Math.max(8, now - drag.lastTime);
    const stepX = event.clientX - drag.lastX;
    drag.lastX = event.clientX;
    drag.lastTime = now;

    if (!reducedMotion) {
      const velocity = -(stepX / dt) * 1000;
      skewRef.current.target = computeVelocitySkew(velocity);
      wakeSkew.current();
    }
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active) return;
    drag.active = false;
    setIsDragging(false);
    const track = trackRef.current;
    if (track) {
      track.style.scrollBehavior = '';
      if (track.hasPointerCapture(event.pointerId)) {
        track.releasePointerCapture(event.pointerId);
      }
    }
  };

  return {
    trackRef,
    skewTargetRef,
    activeIndex,
    isDragging,
    clearProgrammaticTarget,
    goToPanel,
    handleScroll,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
  };
}
