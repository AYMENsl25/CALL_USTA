"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import type { LandingCopy } from "./landing-i18n";
import { Icon } from "./LandingIcon";
import s from "./home.module.css";

/** Paste the id from youtube.com/watch?v=<id> to play the sharper YouTube copy.
 * Empty = our own file. The frame is allowed by frame-src in next.config.ts. */
const YOUTUBE_ID = "";

export function VideoButton({ t }: { t: LandingCopy["app"] }) {
  const box = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const show = () => { setOpen(true); box.current?.showModal(); };
  const close = () => box.current?.close();
  return (
    <>
      <button type="button" className={s.video} aria-haspopup="dialog" onClick={show}>
        <Image src="/welcome/v2/uygulama-poster.webp" alt="" width={1024} height={576} sizes="(min-width: 980px) 760px, 100vw" />
        <span className={`${s.key} ${s.keyAct}`}><Icon name="play" />{t.watch}</span>
      </button>
      {/* A click on the dialog itself is a click on the dark area around the player. */}
      <dialog ref={box} className={s.player} aria-label={t.videoLabel} onClose={() => setOpen(false)} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
        <div>
          <button type="button" className={`${s.key} ${s.keyLight} ${s.onDark}`} onClick={close}><Icon name="close" size={18} />{t.close}</button>
          {open && (YOUTUBE_ID ? (
            <iframe src={`https://www.youtube-nocookie.com/embed/${YOUTUBE_ID}?autoplay=1&rel=0`} title={t.videoLabel} allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowFullScreen />
          ) : (
            <video controls autoPlay muted playsInline poster="/welcome/v2/uygulama-poster.webp" src="/welcome/v2/uygulama-demo.mp4" aria-label={t.videoLabel} />
          ))}
        </div>
      </dialog>
    </>
  );
}
