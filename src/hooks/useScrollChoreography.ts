'use client';

import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useSceneBridge } from '@/lib/scene-bridge';

let isScrollTriggerRegistered = false;

function ensureScrollTriggerRegistered(): void {
  if (typeof window !== 'undefined' && !isScrollTriggerRegistered) {
    gsap.registerPlugin(ScrollTrigger);
    isScrollTriggerRegistered = true;
  }
}

export function useScrollChoreography(): void {
  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    ensureScrollTriggerRegistered();

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let triggerInstance: ScrollTrigger | null = null;
    let observer: MutationObserver | null = null;
    let activeStageEl: Element | null = null;

    const computeStageProgress = (stageEl: Element) => {
      const rect = stageEl.getBoundingClientRect();
      const total = Math.max(1, rect.height);
      const rawProgress = -rect.top / total;
      const clamped = Math.max(0, Math.min(1, rawProgress));
      useSceneBridge.getState().setDetailScrollProgress(clamped);
    };

    const bindStage = (stageEl: Element) => {
      if (activeStageEl === stageEl && triggerInstance) {
        return;
      }

      if (triggerInstance) {
        triggerInstance.kill();
        triggerInstance = null;
      }

      activeStageEl = stageEl;
      const isReducedMotion = mediaQuery.matches;

      triggerInstance = ScrollTrigger.create({
        trigger: stageEl,
        start: 'top top',
        end: 'bottom top',
        scrub: isReducedMotion ? false : 0.15,
        onUpdate: (self) => {
          useSceneBridge.getState().setDetailScrollProgress(self.progress);
        },
      });

      computeStageProgress(stageEl);
      ScrollTrigger.refresh();
    };

    const handleNativeScroll = () => {
      const stageEl = activeStageEl ?? document.querySelector('[data-detail-scroll-stage]');
      if (!stageEl) return;
      if (!activeStageEl) {
        bindStage(stageEl);
      }
      if (mediaQuery.matches || !triggerInstance) {
        computeStageProgress(stageEl);
      } else {
        ScrollTrigger.update();
      }
    };

    const handleResize = () => {
      const stageEl = activeStageEl ?? document.querySelector('[data-detail-scroll-stage]');
      if (!stageEl) return;
      computeStageProgress(stageEl);
      ScrollTrigger.refresh();
    };

    const handleReducedMotionChange = () => {
      if (activeStageEl) {
        const el = activeStageEl;
        activeStageEl = null;
        bindStage(el);
      }
    };

    const initialStage = document.querySelector('[data-detail-scroll-stage]');
    if (initialStage) {
      bindStage(initialStage);
    } else {
      observer = new MutationObserver(() => {
        const found = document.querySelector('[data-detail-scroll-stage]');
        if (found) {
          bindStage(found);
          observer?.disconnect();
          observer = null;
        }
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }

    window.addEventListener('scroll', handleNativeScroll, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });
    mediaQuery.addEventListener('change', handleReducedMotionChange);

    return () => {
      window.removeEventListener('scroll', handleNativeScroll);
      window.removeEventListener('resize', handleResize);
      mediaQuery.removeEventListener('change', handleReducedMotionChange);
      observer?.disconnect();
      observer = null;
      if (triggerInstance) {
        triggerInstance.kill();
        triggerInstance = null;
      }
      activeStageEl = null;
    };
  }, []);
}
