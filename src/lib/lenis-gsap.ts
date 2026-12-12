import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { useSceneBridge } from '@/lib/scene-bridge';

let isScrollTriggerRegistered = false;
let activeTransitionTimeline: gsap.core.Timeline | null = null;

function ensureScrollTriggerRegistered(): void {
  if (typeof window !== 'undefined' && !isScrollTriggerRegistered) {
    gsap.registerPlugin(ScrollTrigger);
    isScrollTriggerRegistered = true;
  }
}

export function isReducedMotionPreferred(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function initLenisGsap(): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  ensureScrollTriggerRegistered();

  if (isReducedMotionPreferred()) {
    ScrollTrigger.defaults({ scrub: false });
    ScrollTrigger.refresh();
    let cleanedUp = false;
    return () => {
      if (cleanedUp) return;
      cleanedUp = true;
    };
  }

  const lenis = new Lenis({
    duration: 1.15,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
  });

  const handleLenisScroll = () => {
    ScrollTrigger.update();
  };

  const unsubscribeScroll = lenis.on('scroll', handleLenisScroll);

  const tick = (time: number) => {
    lenis.raf(time * 1000);
  };

  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  ScrollTrigger.refresh();

  let cleanedUp = false;
  return () => {
    if (cleanedUp) return;
    cleanedUp = true;
    gsap.ticker.remove(tick);
    unsubscribeScroll();
    lenis.destroy();
  };
}

export function runSharedElementTransition(onNavigate: () => void): gsap.core.Timeline {
  ensureScrollTriggerRegistered();

  if (activeTransitionTimeline) {
    activeTransitionTimeline.kill();
    activeTransitionTimeline = null;
  }

  const bridge = useSceneBridge.getState();
  bridge.setMode('transitioning');
  bridge.setTransitionProgress(0);

  if (isReducedMotionPreferred()) {
    const timeline = gsap.timeline({ defaults: { duration: 0 } });
    bridge.setTransitionProgress(1);
    onNavigate();
    activeTransitionTimeline = timeline;
    return timeline;
  }

  const proxy = { p: 0 };
  const timeline = gsap.timeline({
    onComplete: () => {
      if (activeTransitionTimeline === timeline) {
        activeTransitionTimeline = null;
      }
    },
  });

  timeline.to(proxy, {
    p: 1,
    duration: 0.55,
    ease: 'power3.inOut',
    onUpdate: () => {
      useSceneBridge.getState().setTransitionProgress(proxy.p);
    },
    onComplete: () => {
      useSceneBridge.getState().setTransitionProgress(1);
      onNavigate();
    },
  });

  activeTransitionTimeline = timeline;
  return timeline;
}

export function computeVelocitySkew(velocityPxPerSec: number): number {
  if (!Number.isFinite(velocityPxPerSec)) {
    return 0;
  }
  return Math.max(-3, Math.min(3, velocityPxPerSec * 0.004));
}
