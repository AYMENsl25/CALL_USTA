"use client";

import { useEffect } from "react";

/** All landing motion. The robots fly in each time their spot scrolls into view
 * (the hero one only once); everything else plays once. The finished look is the
 * server HTML, so the page is complete without this script or with reduced motion. */
export function LandingMotion({ rootId }: { rootId: string }) {
  useEffect(() => {
    const root = document.getElementById(rootId);
    if (!root) return;

    // Phone menu: close after a choice, on Escape and on a tap outside.
    const menu = root.querySelector<HTMLDetailsElement>("details[data-menu]");
    const onClick = (e: MouseEvent) => {
      if (!menu?.open) return;
      const el = e.target as Element;
      if (el.closest("a") || !menu.contains(el)) menu.open = false;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !menu?.open) return;
      menu.open = false;
      menu.querySelector("summary")?.focus();
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const all = (q: string) => Array.from(root.querySelectorAll<HTMLElement>(q));
    const perches = all("[data-perch]");
    const once = all("[data-rise],[data-tilt],[data-line]");
    const seen = new Set<Element>(); // played at least once
    const here = new Set<Element>(); // robot currently landed
    let running: Animation[] = [];
    let observers: IntersectionObserver[] = [];

    const play = (el: Element | null, frames: Keyframe[], opt: KeyframeAnimationOptions) => {
      if (el) running.push(el.animate(frames, opt));
    };
    const turn = (d: number): Keyframe => ({ transform: `rotate(${d}deg)` });

    function fly(p: HTMLElement, fromAbove: boolean) {
      const f = p.querySelector<HTMLElement>("[data-flyer]")!;
      const w = Math.max(root!.clientWidth * 0.75, 420);
      const delay = p.dataset.perch === "usta" ? 260 : 0;
      f.style.opacity = "1";
      play(f, [
        { transform: `translate(${w}px,${fromAbove ? -240 : 260}px) rotate(-24deg) scale(.8)`, easing: "cubic-bezier(.25,.6,.35,1)" },
        { transform: "translate(-22px,-34px) rotate(-9deg) scale(1.03)", offset: 0.7, easing: "ease-in-out" },
        { transform: "translate(0,7px) rotate(2deg)", offset: 0.88, easing: "ease-out" },
        { transform: "none" },
      ], { duration: 1500, delay, fill: "backwards" });
      play(p.querySelector("[data-trail]"), [{ opacity: 0.9 }, { opacity: 0.8, offset: 0.5 }, { opacity: 0, offset: 0.72 }, { opacity: 0 }], { duration: 1500, delay });
      play(p.querySelector("[data-arm]"), [0, -18, 14, -18, 14, 0].map(turn), { duration: 1300, delay: delay + 1450, easing: "ease-in-out" });
      play(p.querySelector("[data-nod]"), [0, -7, 6, -4, 0].map(turn), { duration: 1000, delay: delay + 1450, easing: "ease-in-out" });
    }

    function reveal(el: HTMLElement) {
      el.style.opacity = "";
      if ("tilt" in el.dataset) {
        play(el, [{ transform: "perspective(1200px) rotateY(-12deg) rotateX(6deg) translateX(40px)", opacity: 0.3 }, { transform: "perspective(1200px)", opacity: 1 }], { duration: 800, easing: "cubic-bezier(.2,.7,.2,1)" });
      } else if ("line" in el.dataset) {
        all("[data-key]").forEach((k, i) => play(k, [{ transform: "none" }, { transform: "translateY(4px)" }, { transform: "none" }], { duration: 320, delay: 100 + i * 380 }));
        play(el, [{ transform: "scaleX(0)" }, { transform: "none" }], { duration: 1500, easing: "cubic-bezier(.4,0,.3,1)" });
      } else {
        play(el, [{ transform: "translateY(20px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 450, easing: "cubic-bezier(.2,.7,.2,1)" });
      }
    }

    function start() {
      const io = new IntersectionObserver((entries) => {
        for (const e of entries) {
          const el = e.target as HTMLElement;
          if (e.isIntersecting) {
            io.unobserve(el);
            seen.add(el);
            reveal(el);
          } else if (!("line" in el.dataset)) el.style.opacity = "0";
        }
      }, { rootMargin: "0px 0px -8% 0px" });
      // Slow load: what the visitor already sees stays put instead of vanishing and replaying.
      once.filter((el) => !seen.has(el) && el.getBoundingClientRect().top >= window.innerHeight * 0.92).forEach((el) => io.observe(el));

      const robots = new IntersectionObserver((entries) => {
        for (const e of entries) {
          const p = e.target as HTMLElement;
          const f = p.querySelector<HTMLElement>("[data-flyer]")!;
          if (e.intersectionRatio >= 0.5 && !here.has(p)) {
            here.add(p);
            // Script came late and the CSS fallback already shows the robot: leave it standing.
            if (!f.style.opacity && getComputedStyle(f).opacity === "1") {
              seen.add(p);
              f.style.opacity = "1";
              if ("once" in p.dataset) robots.unobserve(p);
              continue;
            }
            // Coming back up the page, the robot arrives from below instead of above.
            fly(p, !(seen.has(p) && e.boundingClientRect.top < window.innerHeight / 3));
            seen.add(p);
            if ("once" in p.dataset) robots.unobserve(p);
          } else if (!e.isIntersecting) {
            here.delete(p);
            f.getAnimations({ subtree: true }).forEach((a) => a.cancel());
            f.style.opacity = "0";
          }
        }
      }, { threshold: [0, 0.5] });
      perches.filter((p) => !(seen.has(p) && "once" in p.dataset)).forEach((p) => robots.observe(p));
      observers = [io, robots];
    }
    function stop() {
      observers.forEach((o) => o.disconnect());
      running.forEach((a) => a.cancel());
      observers = [];
      running = [];
      here.clear();
      once.forEach((el) => { el.style.opacity = ""; });
    }
    const restart = () => {
      stop();
      perches.forEach((p) => { p.querySelector<HTMLElement>("[data-flyer]")!.style.opacity = "1"; });
      if (!mq.matches) start();
    };
    if (!mq.matches) start(); // not restart(): the robots must keep the state the CSS gave them
    mq.addEventListener("change", restart);
    return () => {
      stop();
      mq.removeEventListener("change", restart);
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [rootId]);
  return null;
}
