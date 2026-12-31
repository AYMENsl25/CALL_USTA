"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { LandingCopy } from "./landing-i18n";
import { Icon, type IconName } from "./LandingIcon";
import s from "./home.module.css";

const IMG = "/welcome/v2";
/** Same three answers as the app's welcome screen (callusta-app/src/lib/welcomeChoice.ts).
 * `id` is read by /hesap as ?hizmet=. */
const SERVICES: { id: string; icons: IconName[]; photos: string[] }[] = [
  { id: "tamir", icons: ["wrench"], photos: ["dukkan"] },
  { id: "ikisi", icons: ["wrench", "tow"], photos: ["dukkan", "t-cekici-bos"] },
  { id: "cekici", icons: ["tow"], photos: ["cekici"] },
];

export function JoinPicker({ t, photoNote }: { t: LandingCopy["join"]; photoNote: string }) {
  const [on, setOn] = useState(0);
  return (
    <div data-rise className={s.join}>
      <div className={s.joinPhoto}>
        {SERVICES.map((x, i) => (
          <div key={x.id} className={s.joinShot} data-on={i === on || undefined} aria-hidden={i !== on}>
            {x.photos.map((p, j) => (
              <span key={p}><Image src={`${IMG}/${p}.webp`} alt={j ? "" : t.options[i].alt} fill sizes="(min-width: 980px) 580px, 100vw" /></span>
            ))}
          </div>
        ))}
        <span className={s.photoNote}>{photoNote}</span>
      </div>
      <div className={s.joinText}>
        <p className={s.eyebrow}>{t.eyebrow}</p>
        <h2 id="katil-h">{t.title}</h2>
        <p className={s.lead}>{t.lead}</p>
        <fieldset className={s.picks}>
          <legend>{t.question}</legend>
          {SERVICES.map((x, i) => (
            <label key={x.id}>
              <input type="radio" name="hizmet" value={x.id} checked={i === on} onChange={() => setOn(i)} />
              <span className={s.pickIcons}>{x.icons.map((n) => <Icon key={n} name={n} size={22} />)}</span>
              <span><strong>{t.options[i].t}</strong><span>{t.options[i].b}</span></span>
              <span className={s.pickDot} aria-hidden><Icon name="check" size={16} /></span>
            </label>
          ))}
        </fieldset>
        <Link href={`/hesap?tur=usta&hizmet=${SERVICES[on].id}`} className={`${s.key} ${s.keyAct}`}>{t.options[on].cta}<Icon name="arrow" size={18} /></Link>
        <p className={s.check}><Icon name="shield" size={18} />{t.check}</p>
        <p className={s.sell}>{t.sell} <a href="#pazar">{t.sellLink}</a>.</p>
      </div>
    </div>
  );
}
