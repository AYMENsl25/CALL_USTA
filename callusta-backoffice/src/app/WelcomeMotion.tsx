"use client";

import { useEffect, useRef, useState } from "react";
import s from "./home.module.css";

// Films, stills and the walk sprite are cached for a year (next.config.ts):
// put changed files in a new folder (v2), never overwrite v1.
const DIR = "/welcome/v1/";
const PHONE = "(max-width: 700px)";
const CALM = "(prefers-reduced-motion: reduce)";

type Labels = { play: string; pause: string; replay: string };

/** Still picture first, the arrival film once, then a seamless loop. Plays only
 * while on screen. Reduced motion: the finished picture, films only on request. */
export function Scene({ id, alt, labels, phoneCut = false, priority = false, className }: {
  id: "h1" | "h2"; alt: string; labels: Labels; phoneCut?: boolean; priority?: boolean; className: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const arrive = useRef<HTMLVideoElement>(null);
  const loop = useRef<HTMLVideoElement>(null);
  const asked = useRef(false);
  const [films, setFilms] = useState<{ arrive?: string; loop?: string }>({});
  const [looping, setLooping] = useState(false);
  const [started, setStarted] = useState(false);
  const [wanted, setWanted] = useState<boolean | null>(null); // null = the visitor has not chosen
  const [visible, setVisible] = useState(false);
  const [calm, setCalm] = useState(true); // until the browser says otherwise
  const playing = wanted ?? !calm;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      const saveData = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
      setCalm(matchMedia(CALM).matches || !!saveData);
      setVisible(e.isIntersecting);
    }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const now = looping ? loop.current : arrive.current;
    if (!playing || !visible) {
      arrive.current?.pause();
      loop.current?.pause();
      return;
    }
    // Autoplay can be refused (battery saver): show the Play button again.
    now?.play().catch((e: Error) => { if (e.name === "NotAllowedError") setWanted(false); });
  }, [playing, visible, looping, films]);

  // Fetched whole, the first time the scene is on screen and allowed to move. Safari
  // only plays a video URL that answers Range requests; the Worker's assets do not, a blob does.
  // ponytail: blob URLs live until the page unloads (about 1 MB); revoke them if this is reused elsewhere.
  useEffect(() => {
    if (!playing || !visible || asked.current) return;
    asked.current = true;
    const cut = phoneCut && matchMedia(PHONE).matches ? "-phone" : "";
    const get = async (part: "arrive" | "loop") => {
      const res = await fetch(`${DIR}${id}-${part}${cut}.mp4`);
      if (!res.ok) throw new Error(`film ${res.status}`);
      const url = URL.createObjectURL(await res.blob());
      setFilms((f) => ({ ...f, [part]: url }));
    };
    // Offline or blocked: the still picture stays, and the next try starts over.
    get("arrive").then(() => get("loop")).catch(() => { asked.current = false; });
  }, [playing, visible, id, phoneCut]);

  const replay = () => {
    if (arrive.current) arrive.current.currentTime = 0;
    setLooping(false);
    setWanted(true);
  };

  return (
    <div ref={box} className={`${s.scene} ${className}`}>
      <picture>
        {phoneCut && <source media={`${CALM} and ${PHONE}`} srcSet={`${DIR}${id}-end-phone.webp`} />}
        <source media={CALM} srcSet={`${DIR}${id}-end.webp`} />
        {phoneCut && <source media={PHONE} srcSet={`${DIR}${id}-start-phone.webp`} />}
        <img src={`${DIR}${id}-start.webp`} alt={alt} fetchPriority={priority ? "high" : undefined} loading={priority ? undefined : "lazy"} />
      </picture>
      {films.arrive && (
        <video ref={arrive} src={films.arrive} muted playsInline preload="auto" aria-hidden tabIndex={-1} data-on={started || undefined} onPlaying={() => setStarted(true)} onEnded={() => setLooping(true)} />
      )}
      {films.loop && (
        <video ref={loop} src={films.loop} muted playsInline loop preload="auto" aria-hidden tabIndex={-1} data-on={looping || undefined} />
      )}
      <div className={s.ctl}>
        <button type="button" onClick={() => setWanted(!playing)}>{playing ? labels.pause : labels.play}</button>
        <button type="button" onClick={replay}>{labels.replay}</button>
      </div>
    </div>
  );
}

/** A robot that rolls its wheel along a road, driven only by scrolling: down
 * moves it forward, up takes it back. 24 frames = one walk cycle. */
export function ScrollRoller() {
  const road = useRef<HTMLDivElement>(null);
  const bot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const r = road.current, b = bot.current;
    if (!r || !b || matchMedia(CALM).matches) return;
    let raf = 0;
    const draw = () => {
      raf = 0;
      const box = r.getBoundingClientRect(), w = b.offsetWidth;
      const seen = (innerHeight - box.top) / (innerHeight + box.height);
      if (seen < 0 || seen > 1) return;
      const x = seen * (box.width + w) - w;
      const cycle = w * (0.377 / 1.5); // metres per cycle / metres across one frame: the wheel never slips
      const f = Math.floor((((x / cycle) % 1) + 1) % 1 * 24);
      b.style.transform = `translate3d(${x}px,0,0)`;
      b.style.backgroundPosition = `${(f % 6) * 20}% ${Math.floor(f / 6) * (100 / 3)}%`;
    };
    const ask = () => { raf ||= requestAnimationFrame(draw); };
    draw();
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", ask);
    return () => { cancelAnimationFrame(raf); removeEventListener("scroll", ask); removeEventListener("resize", ask); };
  }, []);

  return <div ref={road} className={s.road} aria-hidden><div ref={bot} className={s.roller} /></div>;
}
