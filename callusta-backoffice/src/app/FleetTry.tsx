"use client";

import { useState } from "react";
import Image from "next/image";
import type { LandingCopy } from "./landing-i18n";
import { Icon } from "./LandingIcon";
import s from "./home.module.css";

const TRUCKS = ["t-beyaz-kutu", "t-frigo", "t-damper"];

/** A sample approval inbox visitors can press. Nothing is sent. */
export function FleetTry({ t, sample }: { t: LandingCopy["fleet"]; sample: string }) {
  const [ok, setOk] = useState<string[]>([]);
  const left = t.rows.length - ok.length;
  return (
    <div className={s.decisions}>
      <div><p>{t.decisions} <b data-ok={!left || undefined}>{left}</b></p><small>{sample}</small></div>
      <ul>
        {t.rows.map((r, i) => {
          const done = ok.includes(r.plate);
          return (
            <li key={r.plate} data-ok={done || undefined}>
              <Image src={`/welcome/v2/${TRUCKS[i]}.webp`} alt="" width={64} height={64} />
              <div><code>{r.plate}</code><span>{r.t}</span></div>
              <div><strong>{r.price}</strong><em>{done ? t.recorded : r.wait}</em></div>
              <button type="button" aria-disabled={done} aria-label={`${r.plate}, ${r.t}, ${r.price}: ${done ? t.approved : r.btn}`}
                onClick={() => { if (!done) setOk([...ok, r.plate]); }} className={`${s.key} ${i || done ? s.keyLight : s.keyAct}`}>
                {done && <Icon name="check" size={18} />}{done ? t.approved : r.btn}
              </button>
            </li>
          );
        })}
      </ul>
      <p role="status" className={s.tryNote}>{left ? t.tryIt : t.tryDone}</p>
    </div>
  );
}
