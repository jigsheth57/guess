// Lenis smooth scroll, driven by the GSAP ticker (one frame loop) and synced to ScrollTrigger.
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import gsap from 'gsap';

export function initSmoothScroll() {
  const lenis = new Lenis({ autoRaf: false });
  const tick = t => lenis.raf(t * 1000);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  return () => { gsap.ticker.remove(tick); lenis.destroy(); };
}
