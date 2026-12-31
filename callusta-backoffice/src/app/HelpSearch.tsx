"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import type { LandingCopy } from "./landing-i18n";
import { Icon, type IconName } from "./LandingIcon";
import s from "./home.module.css";

const ICONS: IconName[] = ["wrench", "tow", "part"];
const TOW = 1;
const PART = 2;

/** Hero search. Web requests are not live, so submitting says so and offers two
 * things that do work: writing to us, or the waiting list. Nothing is sent. */
export function HelpSearch({ t, write }: { t: LandingCopy["search"]; write: { base: string; param: "text" | "body" } }) {
  const [tab, setTab] = useState(0);
  const [need, setNeed] = useState("");
  const [place, setPlace] = useState("");
  const [asked, setAsked] = useState(false);
  const answer = useRef<HTMLDivElement>(null);
  const cur = t.tabs[tab];
  const soon = tab === PART;
  useEffect(() => { if (asked || soon) answer.current?.scrollIntoView({ block: "nearest" }); }, [asked, soon]);

  const pick = (i: number) => { setTab(i); setAsked(false); };
  const submit = (e: FormEvent) => { e.preventDefault(); if (!soon) setAsked(true); };
  const message = `${cur.label}\n${t.mailNeed}: ${need}\n${t.mailWhere}: ${place}`;
  const href = `${write.base}?${write.param === "body" ? `subject=${encodeURIComponent(t.mailSubject)}&` : ""}${write.param}=${encodeURIComponent(message)}`;

  return (
    <form role="search" aria-label={t.label} className={s.search} onSubmit={submit}>
      <div className={s.seg} role="group" aria-label={t.group}>
        {t.tabs.map((x, i) => (
          <button key={x.label} type="button" aria-pressed={i === tab} onClick={() => pick(i)}>
            <Icon name={ICONS[i]} /><span>{x.label}</span>
          </button>
        ))}
      </div>
      <div className={s.sbox}>
        <div className={s.field}>
          <label htmlFor="q">{t.what}</label>
          <Icon name="find" />
          <input id="q" type="search" autoComplete="off" maxLength={120} placeholder={cur.ph} value={need} onChange={(e) => setNeed(e.target.value)} />
        </div>
        <div className={s.field}>
          <label htmlFor="loc">{t.where}</label>
          <Icon name="pin" />
          <input id="loc" type="text" autoComplete="address-level2" maxLength={80} placeholder={t.wherePh} value={place} onChange={(e) => setPlace(e.target.value)} />
        </div>
        <button type="submit" className={`${s.key} ${s.keyAct}`} disabled={soon}>
          {cur.btn}{!soon && <Icon name="arrow" size={18} />}
        </button>
      </div>
      <div ref={answer} role="status" className={s.answer}>
        {soon && <p className={s.soonLine}><Icon name="clock" /><span>{t.soon} <a href="#pazar">{t.soonLink}</a></span></p>}
        {asked && (
          <div className={s.ask}>
            <p><strong>{t.askTitle}</strong> {t.askBody}</p>
            <div>
              <a href={href} className={`${s.key} ${s.keyAct}`}>{t.askWrite}</a>
              <Link href="/hesap?tur=bireysel" className={`${s.key} ${s.keyLight}`}>{t.askWait}</Link>
            </div>
          </div>
        )}
      </div>
      <div className={s.chips}>
        <span>{t.popular}</span>
        {t.chips.map((c, i) => (
          <button key={c} type="button" onClick={() => { pick(i === t.chips.length - 1 ? TOW : 0); setNeed(c); }}>{c}</button>
        ))}
      </div>
    </form>
  );
}
