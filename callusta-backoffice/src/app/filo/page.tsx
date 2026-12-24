import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getProfile } from "@/lib/auth/profile";
import { roleHome } from "@/lib/auth/role-home";
import { Logo } from "@/components/ui";
import { CONTACT, phoneHref } from "@/lib/contact";
import { Faq } from "../Faq";
import { FleetTry } from "../FleetTry";
import { getLang } from "../get-lang";
import { DICT } from "../landing-i18n";
import { Icon, type IconName } from "../LandingIcon";
import { LandingMotion } from "../LandingMotion";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { FILO_DICT } from "./filo-i18n";
import s from "../home.module.css";
import f from "./filo.module.css";

// Public fleet page. The signed-in fleet panel is /fleet.
const IMG = "/welcome/v2";
const ROOT = "filo-sayfasi";
const APPLY = "/hesap?tur=filo";
const TRUCKS = ["t-beyaz-kutu", "t-frigo", "t-damper", "t-tanker"];
const SOON: IconName[] = ["pin", "clock", "phone"];

export async function generateMetadata(): Promise<Metadata> {
  return FILO_DICT[await getLang()].meta;
}

export default async function FiloPage() {
  const lang = await getLang();
  const c = DICT[lang];
  const t = FILO_DICT[lang];
  const profile = await getProfile();
  const account = profile ? { href: roleHome(profile.role), label: c.nav.toPanel } : { href: "/login", label: c.nav.login };
  const tel = phoneHref();
  const contact = tel ? { href: tel, label: t.hero.call } : { href: `mailto:${CONTACT.EMAIL}?subject=${encodeURIComponent(t.hero.subject)}`, label: t.hero.write };
  const links = (
    <>
      <a href="#onay">{t.nav.inbox}</a>
      <a href="#panel">{t.nav.panel}</a>
      <a href="#basla">{t.nav.start}</a>
      <a href="#sorular">{t.nav.faq}</a>
      <Link href="/">{t.nav.single}</Link>
    </>
  );

  return (
    <div lang={lang} id={ROOT} className={s.page}>
      <LandingMotion key={lang} rootId={ROOT} />
      <header className={s.header}>
        <Logo size={36} />
        <nav aria-label={c.nav.label} className={s.nav}>{links}</nav>
        <div className={s.headEnd}>
          <div className={s.headLang}><LanguageSwitcher lang={lang} label={c.language} next="/filo" /></div>
          <Link href={account.href} className={s.login}>{account.label}</Link>
          {!profile && <Link href={APPLY} className={`${s.key} ${s.keyAct} ${f.headApply}`}>{c.fleet.open}</Link>}
          <details className={s.menu} data-menu>
            <summary aria-label={c.nav.menu}><Icon name="menu" size={22} /></summary>
            <nav aria-label={c.nav.phoneLabel}>{links}<Link href={account.href}>{account.label}</Link><LanguageSwitcher lang={lang} label={c.language} next="/filo" /></nav>
          </details>
        </div>
      </header>

      <main>
        <section className={s.hero} aria-labelledby="hero-h">
          <div className={`${s.heroPhoto} ${f.hero}`}>
            <Image src={`${IMG}/f-yolda.webp`} alt={t.hero.alt} fill priority sizes="(min-width: 1440px) 1376px, 100vw" />
            <div className={s.heroCopy}>
              <p className={s.badge}><Icon name="truck" size={18} />{c.fleet.eyebrow}</p>
              <h1 id="hero-h">{t.hero.h1}</h1>
              <p>{t.hero.lead}</p>
              <div className={f.btns}>
                <Link href={APPLY} className={`${s.key} ${s.keyAct}`}>{c.fleet.open}<Icon name="arrow" size={18} /></Link>
                <a href={contact.href} className={`${s.key} ${s.keyLight} ${s.onDark}`}>{contact.label}</a>
              </div>
              <p className={f.area}><Icon name="pin" size={18} />{t.hero.area}</p>
            </div>
            <span className={s.photoNote}>{c.photoNote}</span>
          </div>
        </section>

        <section id="onay" className={s.section} aria-labelledby="onay-h">
          <div className={f.inbox}>
            <div data-rise>
              <p className={s.eyebrow}>{t.inbox.eyebrow}</p>
              <h2 id="onay-h">{t.inbox.title}</h2>
              <ul className={f.points}>{t.inbox.points.map((p) => <li key={p.t}><Icon name="check" /><div><strong>{p.t}</strong><p>{p.b}</p></div></li>)}</ul>
            </div>
            <div data-tilt><FleetTry key={lang} t={c.fleet} sample={c.sample} /></div>
          </div>
        </section>

        <section id="panel" className={s.edge} aria-labelledby="panel-h">
          <div className={`${s.band} ${s.market}`}>
            <div className={s.headRow}>
              <div><p className={s.eyebrow}>{t.panel.eyebrow}</p><h2 id="panel-h">{t.panel.title}</h2></div>
              <small>{c.sample} · {c.photoNote}</small>
            </div>
            <div className={f.tiles}>
              <div data-rise className={f.wide}>
                <h3>{t.panel.trucks.t}</h3><p>{t.panel.trucks.b}</p>
                <ul className={f.trucks}>
                  {TRUCKS.map((x, i) => <li key={x}><Image src={`${IMG}/${x}.webp`} alt="" width={253} height={253} /><code>{t.panel.trucks.tags[i]}</code></li>)}
                </ul>
              </div>
              <div data-rise>
                <h3>{t.panel.spend.t}</h3><p>{t.panel.spend.b}</p>
                <p className={f.total}><strong>{t.panel.spend.total}</strong><small>{t.panel.spend.month}</small></p>
                <ul className={f.bars}>
                  {t.panel.spend.rows.map(([k, v, w]) => <li key={k}><span>{k}</span><span>{v}</span><i aria-hidden style={{ width: `${w}%` }} /></li>)}
                </ul>
              </div>
              <div data-rise className={f.invite}>
                <div><h3>{t.panel.drivers.t}</h3><p>{t.panel.drivers.b}</p></div>
                <p aria-hidden className={f.link}><code>{t.panel.drivers.link}</code><span>{t.panel.drivers.copy}</span></p>
              </div>
            </div>
          </div>
        </section>

        <section id="basla" className={s.section} aria-labelledby="basla-h">
          <div className={s.howHead}><h2 id="basla-h">{t.start.title}</h2></div>
          <div className={`${s.steps} ${f.steps}`}>
            <div data-line className={s.line} aria-hidden />
            <ol>
              {t.start.steps.map((x, i) => (
                <li key={x.t}><span data-key aria-hidden className={s.stepKey}>{`0${i + 1}`}</span><h3>{x.t}</h3><p>{x.b}</p>
                  {i === 0 && <p><a href="/fleet-trucks-template.csv" download className={f.dl}>{t.start.template}</a></p>}
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className={s.edge} aria-labelledby="soon-h">
          <div className={s.band}>
            <p className={s.badge}><Icon name="clock" size={18} />{c.soon}</p>
            <h2 id="soon-h">{t.soon.title}</h2>
            <ul className={f.soon}>{t.soon.items.map((x, i) => <li key={x.t}><Icon name={SOON[i]} size={24} /><strong>{x.t}</strong><p>{x.b}</p></li>)}</ul>
          </div>
        </section>

        <Faq title={t.faq.title} items={t.faq.items} />

        <section className={s.edge} aria-labelledby="end-h">
          <div className={`${s.band} ${s.fleet} ${f.end}`}>
            <div><h2 id="end-h">{t.end.title}</h2><p className={s.lead}>{t.end.lead}</p></div>
            <div className={s.fleetBtns}>
              <Link href={APPLY} className={`${s.key} ${s.keyLight}`}>{c.fleet.open}<Icon name="arrow" size={18} /></Link>
              <a href={contact.href}>{contact.label}</a>
            </div>
          </div>
        </section>
      </main>

      <footer className={`${s.footer} ${f.foot}`}>
        <div className={s.legal}>
          <p>© {new Date().getFullYear()} Usta Çağır</p>
          <p><Link href="/">{t.nav.single}</Link><Link href="/kvkk">{c.footer.kvkk}</Link><Link href="/kvkk#cerez">{c.footer.cookies}</Link></p>
        </div>
      </footer>
    </div>
  );
}
