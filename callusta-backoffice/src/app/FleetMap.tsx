"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import type { LandingCopy } from "./landing-i18n";
import { ROADS, type Road } from "./fleet-map-data";
import { Icon } from "./LandingIcon";
import s from "./home.module.css";

/** Sample vehicles. `at` is the place on the road (0 to 1), `v` the share of the
 * road covered per second (minus = the other direction). */
type Kind = "go" | "wait" | "help";
const PINS: { id: string; road: Road; at: number; v: number; kind: Kind; plate?: boolean }[] = [
  { id: "34 MKL 008", road: "tem", at: 0.2, v: 0.008, kind: "go" },
  { id: "34 MKL 031", road: "tem", at: 0.93, v: -0.007, kind: "go", plate: true },
  { id: "41 MKL 022", road: "d100", at: 0.12, v: 0.007, kind: "go", plate: true },
  { id: "34 MKL 017", road: "d100", at: 0.78, v: -0.008, kind: "go" },
  { id: "41 MKL 040", road: "kmo", at: 0.3, v: 0.009, kind: "go", plate: true },
  { id: "34 MKL 026", road: "kmo", at: 0.8, v: -0.008, kind: "go" },
  { id: "34 MKL 012", road: "tem", at: 0.5, v: 0, kind: "wait" },
  { id: "usta", road: "tem", at: 0.3, v: 0, kind: "help" },
];
const FROM = 0.3, TO = 0.485; // the mechanic's drive to the waiting truck
const DRIVE = 16, STAY = 4; // seconds
const MIN = 12; // sample minutes at the start of the drive
const CITIES = [["Tuzla", 14, 63], ["Gebze", 30, 69], ["Dilovası", 57, 82], ["Körfez", 90, 79]] as const;

export function FleetMap({ t, soon, sample }: { t: LandingCopy["fleet"]["map"]; soon: string; sample: string }) {
  const box = useRef<HTMLElement>(null);
  const paused = useRef(false);
  const [stop, setStop] = useState(false);
  const [eta, setEta] = useState(MIN);

  useEffect(() => {
    const el = box.current!;
    const roads = Object.fromEntries([...el.querySelectorAll<SVGPathElement>("path[data-road]")].map((p) => [p.dataset.road, { p, len: p.getTotalLength() }]));
    const pins = [...el.querySelectorAll<HTMLElement>("[data-pin]")];
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let time = 0, last = 0, raf = 0, px = 0, py = 0, mx = 0, my = 0;

    const place = () => {
      const lap = time % (DRIVE + STAY);
      const drive = Math.min(lap / DRIVE, 1);
      PINS.forEach((x, i) => {
        const { p, len } = roads[x.road];
        const at = x.kind === "help" ? FROM + (TO - FROM) * drive : (((x.at + x.v * time) % 1) + 1) % 1;
        const q = p.getPointAtLength(at * len);
        pins[i].style.left = `${q.x / 20}%`;
        pins[i].style.top = `${q.y / 10}%`;
      });
      setEta(Math.ceil(MIN * (1 - drive))); // React skips it while the number is the same
    };
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (!paused.current) { time += dt; place(); }
      // The map leans back as it scrolls up the screen, and follows the mouse a little.
      const seen = Math.min(Math.max((window.innerHeight - el.getBoundingClientRect().top) / (window.innerHeight * 1.05), 0), 1);
      px += (mx - px) * 0.06;
      py += (my - py) * 0.06;
      el.style.setProperty("--rx", `${(14 + 38 * seen - py * 5).toFixed(2)}deg`);
      el.style.setProperty("--rz", `${(3 - 13 * seen + px * 6).toFixed(2)}deg`);
      raf = requestAnimationFrame(tick);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = el.getBoundingClientRect();
      mx = (e.clientX - r.left) / r.width - 0.5;
      my = (e.clientY - r.top) / r.height - 0.5;
    };
    const leave = () => { mx = my = 0; };

    place();
    el.dataset.ready = "";
    // Runs only while the map is on screen.
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e.isIntersecting && !mq.matches) { last = performance.now(); raf = requestAnimationFrame(tick); }
    });
    io.observe(el);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, []);

  const toggle = () => { paused.current = !stop; setStop(!stop); };

  return (
    <figure ref={box} className={s.map3d} data-paused={stop || undefined}>
      <figcaption className={s.mapHead}>
        <div>
          <p className={s.badge}><Icon name="clock" size={18} />{soon}</p>
          <h3>{t.title}</h3>
          <p className={s.lead}>{t.lead}</p>
        </div>
        <ul className={s.legend}>{(["go", "wait", "help"] as const).map((k) => <li key={k} data-kind={k}>{t[k]}</li>)}</ul>
      </figcaption>
      <div className={s.mapScene} role="img" aria-label={t.alt}>
        <div className={s.mapPlane}>
          <Image src="/welcome/v2/harita.webp" alt="" fill sizes="(min-width: 1000px) 1600px, 1100px" />
          <svg viewBox="0 0 2000 1000" aria-hidden>
            {Object.entries(ROADS).map(([k, d]) => <path key={k} d={d} data-road={k} />)}
            {Object.entries(ROADS).map(([k, d]) => <path key={k} d={d} data-flow />)}
          </svg>
          {CITIES.map(([name, x, y]) => <div key={name} className={s.city} style={{ left: `${x}%`, top: `${y}%` }}><span className={s.stand}>{name}</span></div>)}
          {PINS.map((x) => (
            <div key={x.id} className={s.pin} data-pin data-kind={x.kind}>
              <div className={s.stand}>
                {x.plate && <b>{x.id}</b>}
                {x.kind === "wait" && <b data-ok={!eta || undefined}>{x.id}<small>{eta ? t.eta.replace("{n}", String(eta)) : t.here}</small></b>}
                <i><Icon name={x.kind === "help" ? "wrench" : "truck"} size={20} /></i>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className={s.mapFoot}>
        <button type="button" onClick={toggle}><Icon name={stop ? "play" : "pause"} size={16} />{stop ? t.play : t.pause}</button>
        <p>{sample} · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · OpenMapTiles · OpenFreeMap</p>
      </div>
    </figure>
  );
}
