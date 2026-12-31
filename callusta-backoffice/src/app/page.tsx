import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import { getProfile } from "@/lib/auth/profile";
import { roleHome } from "@/lib/auth/role-home";
import { Logo } from "@/components/ui";
import { CONTACT, phoneHref } from "@/lib/contact";
import { DICT, isLang, type Lang, type LandingCopy } from "./landing-i18n";
import { Faq } from "./Faq";
import { FleetMap } from "./FleetMap";
import { FleetTry } from "./FleetTry";
import { HelpSearch } from "./HelpSearch";
import { JoinPicker } from "./JoinPicker";
import { Icon, type IconName } from "./LandingIcon";
import { LandingMotion } from "./LandingMotion";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { VideoButton } from "./VideoButton";
import s from "./home.module.css";

// Public landing page (proxy.ts lets "/" through without a session).
// Copy + honesty rules: ./landing-i18n.ts. Styles: ./home.module.css.

export const metadata: Metadata = {
  title: "Usta Çağır · Aracınız için usta, çekici ve parça",
  description: "Otomobil, kamyon ve tır için belgeli usta ve çekici ağı kuruyoruz. Fiyatı hep siz onaylayacaksınız.",
};

const IMG = "/welcome/v2";
const ROOT = "ana-sayfa";
const SERVICES = [
  { img: "usta", href: "#ara" },
  { img: "cekici", href: "#ara" },
  { img: "parca", href: "#pazar", soon: true, zoom: true },
  { img: "aksesuar", href: "#pazar", soon: true },
];
const LISTINGS = [
  { img: "p-kamera", driver: true },
  { img: "p-lastik", driver: false },
  { img: "p-jant", driver: true },
  { img: "p-aku", driver: false },
];

function Robot({ who, small, once, alt = "" }: { who: "yoldas" | "usta"; small?: boolean; once?: boolean; alt?: string }) {
  return (
    <div className={`${s.perch} ${small ? s.perchSmall : ""}`} data-perch={who} data-once={once || undefined}>
      <div className={s.flyer} data-flyer>
        <div className={s.trail} data-trail aria-hidden><i /><i /><i /></div>
        {who === "yoldas" ? (
          <Image data-nod className={s.nod} src={`${IMG}/yoldas.webp`} alt={alt} width={190} height={174} priority={once} />
        ) : (
          <>
            <Image src={`${IMG}/ustabot.webp`} alt={alt} width={190} height={189} />
            <Image data-arm className={s.arm} src={`${IMG}/ustabot-kol.webp`} alt="" width={190} height={189} />
          </>
        )}
      </div>
    </div>
  );
}

function Chat({ t, name, children }: { t: LandingCopy["bots"]; name: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={`${name}, ${t.chat}`} className={s.chat}>
      <p className={s.chatHead}>{t.chat}</p>
      {children}
    </div>
  );
}
function Said({ t, children }: { t: LandingCopy["bots"]; children: string }) {
  return <p className={s.said}><span><Icon name="mic" size={14} />{t.said}</span>{children}</p>;
}
function Reply({ t, name, aloud, buttons, children }: { t: LandingCopy["bots"]; name: string; aloud?: boolean; buttons?: string[]; children: string }) {
  return (
    <div className={s.reply}>
      <p className={s.replyWho}>{name}{aloud && <span><Icon name="speaker" size={14} />{t.reads}</span>}</p>
      <p>{children}</p>
      {buttons && <p aria-hidden className={s.replyBtns}>{buttons.map((b) => <span key={b}>{b}</span>)}</p>}
    </div>
  );
}
function BotPoints({ items, icons }: { items: string[]; icons: IconName[] }) {
  return <ul className={s.botPoints}>{items.map((p, i) => <li key={p}><Icon name={icons[i]} size={18} />{p}</li>)}</ul>;
}

export default async function LandingPage({ searchParams }: PageProps<"/">) {
  const q = (await searchParams).lang;
  const saved = (await cookies()).get("uc_lang")?.value;
  const lang: Lang = isLang(q) ? q : isLang(saved) ? saved : "tr";
  const t = DICT[lang];

  const profile = await getProfile();
  const account = profile ? { href: roleHome(profile.role), label: t.nav.toPanel } : { href: "/login", label: t.nav.login };
  const mail = `mailto:${CONTACT.EMAIL}`;
  const tel = phoneHref();
  // WhatsApp once CONTACT has a number, e-mail until then.
  const write = CONTACT.PHONE_E164
    ? { base: `https://wa.me/${CONTACT.PHONE_E164}`, param: "text" as const }
    : { base: mail, param: "body" as const };

  return (
    <div lang={lang} id={ROOT} className={s.page}>
      <LandingMotion key={lang} rootId={ROOT} />

      <header className={s.header}>
        <Logo size={36} />
        <nav aria-label={t.nav.label} className={s.nav}>
          <a href="#ne">{t.nav.what}</a>
          <a href="#pazar">{t.nav.market}</a>
          <a href="#uygulama">{t.nav.app}</a>
          <a href="#katil">{t.nav.join}</a>
          <Link href="/filo" className={s.navFleet}><Icon name="truck" size={18} />{t.nav.fleets}</Link>
        </nav>
        <div className={s.headEnd}>
          <div className={s.headLang}><LanguageSwitcher lang={lang} label={t.language} /></div>
          <Link href={account.href} className={s.login}>{account.label}</Link>
          {!profile && <Link href="/hesap?tur=bireysel" className={`${s.key} ${s.keyAct}`}>{t.nav.signup}</Link>}
          <details className={s.menu} data-menu>
            <summary aria-label={t.nav.menu}><Icon name="menu" size={22} /></summary>
            <nav aria-label={t.nav.phoneLabel}>
              <Link href="/filo" className={s.navFleet}><Icon name="truck" size={18} />{t.nav.fleets}</Link>
              <a href="#ne">{t.nav.what}</a>
              <a href="#nasil">{t.nav.how}</a>
              <a href="#uygulama">{t.nav.app}</a>
              <a href="#bot">{t.nav.helpers}</a>
              <a href="#pazar">{t.nav.market}</a>
              <Link href={account.href}>{account.label}</Link>
              <LanguageSwitcher lang={lang} label={t.language} />
            </nav>
          </details>
        </div>
      </header>

      <main>
        <section className={s.hero} aria-labelledby="hero-h">
          <div className={s.heroPhoto}>
            <Image src={`${IMG}/hero.webp`} alt={t.hero.photoAlt} fill priority sizes="(min-width: 1440px) 1376px, 100vw" />
            <div className={s.heroCopy}>
              <ul className={s.vehicles}>{t.hero.vehicles.map((v) => <li key={v}>{v}</li>)}</ul>
              <h1 id="hero-h">{t.hero.h1}</h1>
              <p>{t.hero.lead}</p>
            </div>
            <span className={s.photoNote}>{t.photoNote}</span>
            <div className={s.nearby}>
              <div><p>{t.hero.nearby}</p><small>{t.hero.nearbyNote}</small></div>
              <ul>
                {t.hero.results.map((r, i) => (
                  <li key={r.name}><span className={s.tile}><Icon name={i ? "tow" : "wrench"} /></span><div><strong>{r.name}</strong><p data-ok={!i || undefined}>{r.note}</p></div></li>
                ))}
              </ul>
            </div>
          </div>

          <div className={s.heroRow}>
            <div id="ara" className={s.searchCol}>
              <HelpSearch key={lang} t={t.search} write={write} />
              <div className={s.under}>
                <p>{t.hero.fleetAsk} <Link href="/filo">{t.hero.fleetLink} <span aria-hidden>→</span></Link></p>
                <a href="tel:112">{t.hero.danger}</a>
              </div>
            </div>
            <aside aria-label={t.hello.label} className={s.hello}>
              <Robot who="yoldas" small once alt={t.hello.alt} />
              <div className={s.bubble}>
                <p className={s.eyebrow}>{t.hello.who}</p>
                <p>{t.hello.text}</p>
                <a href="#bot" className={`${s.key} ${s.keyLight}`}>{t.hello.cta}</a>
              </div>
            </aside>
          </div>
        </section>

        <section id="filo" className={s.edge} aria-labelledby="filo-h">
          <div className={`${s.band} ${s.fleet} ${s.fleetBig}`}>
            <div data-rise>
              <p className={s.badge}><Icon name="truck" size={18} />{t.fleet.eyebrow}</p>
              <h2 id="filo-h">{t.fleet.title}</h2>
              <p className={s.lead}>{t.fleet.lead}</p>
              <div className={s.fleetBtns}>
                <Link href="/filo" className={`${s.key} ${s.keyLight}`}>{t.fleet.cta}<Icon name="arrow" size={18} /></Link>
                <Link href="/hesap?tur=filo" className={`${s.key} ${s.keyInk}`}>{t.fleet.open}</Link>
              </div>
            </div>
            <div data-tilt>
              <div className={s.panelWin}>
                <div className={s.panelTop}>
                  <p><Icon name="truck" />{t.fleet.panel}</p>
                  <ul>{t.fleet.kpis.map(([n, l]) => <li key={l}><strong>{n}</strong>{l}</li>)}</ul>
                </div>
                <FleetTry key={lang} t={t.fleet} sample={t.sample} />
              </div>
            </div>
            <FleetMap key={`${lang}-map`} t={t.fleet.map} soon={t.soon} sample={t.sample} />
          </div>
        </section>

        <section id="ne" className={s.section} aria-labelledby="ne-h">
          <div className={s.headRow}>
            <div><p className={s.eyebrow}>{t.what.eyebrow}</p><h2 id="ne-h">{t.what.title}</h2></div>
            <p className={s.lead}>{t.what.lead}</p>
          </div>
          <ul className={s.cards}>
            {t.what.items.map((it, i) => (
              <li key={it.t} data-rise>
                <a href={SERVICES[i].href} className={s.card}>
                  <span className={s.cardPhoto}><Image src={`${IMG}/${SERVICES[i].img}.webp`} alt={it.alt} fill sizes="(min-width: 980px) 320px, 50vw" data-zoom={SERVICES[i].zoom} /></span>
                  <span className={s.cardText}>
                    <span className={s.cardTitle}>{it.t}{SERVICES[i].soon && <span className={s.soon}>{t.soon}</span>}</span>
                    <span className={s.cardBody}>{it.b}</span>
                    <span className={s.cardCta}>{it.cta}<Icon name="arrow" size={16} /></span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section id="uygulama" className={s.edge} aria-labelledby="app-h">
          <div className={`${s.band} ${s.app}`}>
            <div data-rise>
              <p className={s.badge}><Icon name="clock" size={18} />{t.app.badge}</p>
              <h2 id="app-h">{t.app.title}</h2>
              <p className={s.lead}>{t.app.lead}</p>
              <ul className={s.ticks}>{t.app.points.map((p) => <li key={p}><Icon name="check" />{p}</li>)}</ul>
              <ul aria-label={t.app.stores} className={s.stores}>
                <li><Icon name="phone" />App Store<span>{t.soon}</span></li>
                <li><Icon name="play" />Google Play<span>{t.soon}</span></li>
              </ul>
            </div>
            <figure data-tilt>
              <VideoButton t={t.app} />
              <figcaption><span>{t.app.videoNote}</span><span>{t.app.videoSample}</span></figcaption>
            </figure>
          </div>
        </section>

        <section id="nasil" className={s.section} aria-labelledby="nasil-h">
          <div className={s.howHead}><h2 id="nasil-h">{t.how.title}</h2><small>{t.sample}</small></div>
          <div className={s.steps}>
            <div data-line className={s.line} aria-hidden />
            <ol>
              {t.how.steps.map((st, i) => (
                <li key={st.t}>
                  <span data-key aria-hidden className={s.stepKey}>{`0${i + 1}`}</span>
                  <h3>{st.t}</h3>
                  <p>{st.b}</p>
                  {st.tag && <p className={s.tag} data-ok={i === 2 || undefined}>{st.tag}</p>}
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="ucret" className={s.section} aria-labelledby="ucret-h">
          <div className={s.howHead}><h2 id="ucret-h">{t.fee.title}</h2><small>{t.soon}</small></div>
          <p className={s.lead}>{t.fee.lead}</p>
          <ul className={`${s.trust} ${s.fees}`}>
            {t.fee.items.map((it, i) => (
              <li key={it.t} data-rise><span className={s.tile} data-ok={!i || undefined}><Icon name={(["close", "tow", "check"] as const)[i]} size={22} /></span><div><h3>{it.t}</h3><strong>{it.price}</strong><p>{it.b}</p></div></li>
            ))}
          </ul>
        </section>

        <section id="bot" className={s.edge} aria-labelledby="bot-h">
          <div className={`${s.band} ${s.bots}`}>
            <div aria-hidden className={s.cab}><Image src={`${IMG}/kabin.webp`} alt="" fill sizes="(min-width: 1440px) 1376px, 100vw" /></div>
            <div data-rise className={s.botsHead}>
              <p className={s.badge}><Icon name="clock" size={18} />{t.bots.badge}</p>
              <h2 id="bot-h">{t.bots.title}</h2>
            </div>
            <ul className={s.agents}>
              <li>
                <div className={s.stage}><Robot who="yoldas" /></div>
                <div className={s.agent}>
                  <p className={s.eyebrow}>{t.bots.driver.who}</p>
                  <h3>{t.bots.driver.name}</h3>
                  <p className={s.lead}>{t.bots.driver.lead}</p>
                  <Chat t={t.bots} name={t.bots.driver.name}>
                    <Said t={t.bots}>{t.bots.driver.says}</Said>
                    <Reply t={t.bots} name={t.bots.driver.name} buttons={t.bots.driver.a1btn}>{t.bots.driver.a1}</Reply>
                  </Chat>
                  <BotPoints items={t.bots.driver.points} icons={["note", "speaker", "find"]} />
                </div>
              </li>
              <li>
                <div className={s.stage}><Robot who="usta" /></div>
                <div className={s.agent}>
                  <p className={s.eyebrow}>{t.bots.usta.who}</p>
                  <h3>{t.bots.usta.name}</h3>
                  <p className={s.lead}>{t.bots.usta.lead}</p>
                  <Chat t={t.bots} name={t.bots.usta.name}>
                    <Said t={t.bots}>{t.bots.usta.says}</Said>
                    <Reply t={t.bots} name={t.bots.usta.name} aloud buttons={t.bots.usta.a2btn}>{t.bots.usta.a2}</Reply>
                  </Chat>
                  <BotPoints items={t.bots.usta.points} icons={["speaker", "list", "mic"]} />
                </div>
              </li>
            </ul>
            <p className={s.rule}><Icon name="shield" size={22} /><span>{t.bots.rule}</span></p>
          </div>
        </section>

        <section id="pazar" className={s.edge} aria-labelledby="pazar-h">
          <div className={`${s.band} ${s.market}`}>
            <div data-rise className={s.headRow}>
              <div>
                <p className={`${s.badge} ${s.badgeDark}`}><Icon name="clock" size={18} />{t.soon}</p>
                <h2 id="pazar-h">{t.market.title}</h2>
                <p className={s.lead}>{t.market.lead}</p>
              </div>
              <p className={s.post}><Icon name="plus" />{t.market.post}<small>{t.market.postSoon}</small></p>
            </div>
            <ul aria-label={t.market.listings} className={`${s.cards} ${s.listings}`}>
              {t.market.items.map((it, i) => (
                <li key={it.t} data-rise>
                  <div className={s.listPhoto}>
                    <Image src={`${IMG}/${LISTINGS[i].img}.webp`} alt={it.alt} width={190} height={190} />
                    <span data-ok={!LISTINGS[i].driver || undefined}>{LISTINGS[i].driver ? t.market.sellerDriver : t.market.sellerUsta}</span>
                  </div>
                  <div className={s.listText}><small>{it.cat}</small><h3>{it.t}</h3><p><strong>{it.price}</strong><span>{it.place}</span></p></div>
                </li>
              ))}
            </ul>
            <p className={s.foot}><span>{t.market.banned}</span><span>{t.market.listings}</span></p>
          </div>
        </section>

        <section id="katil" className={s.edge} aria-labelledby="katil-h">
          <JoinPicker t={t.join} photoNote={t.photoNote} />
        </section>

        <section className={`${s.section} ${s.trustWrap}`} aria-label={t.trust.label}>
          <ul className={s.trust}>
            {t.trust.items.map((it, i) => (
              <li key={it.t}><span className={s.tile} data-ok={i === 1 || undefined}><Icon name={(["lines", "shield", "list"] as const)[i]} size={22} /></span><div><strong>{it.t}</strong><p>{it.b}</p></div></li>
            ))}
          </ul>
        </section>

        <Faq title={t.faq.title} items={t.faq.items}>
          <p className={s.lead}>{t.faq.more}</p>
          <a href={mail} className={`${s.key} ${s.keyLight}`}>{t.faq.write}</a>
        </Faq>
      </main>

      <footer className={s.footer}>
        <div className={s.footGrid}>
          <div><Logo size={32} /><p>{t.footer.about}</p><LanguageSwitcher lang={lang} label={t.language} /></div>
          <nav aria-label={t.footer.service}>
            <h3>{t.footer.service}</h3>
            <a href="#ara">{t.what.items[0].cta}</a><a href="#ara">{t.what.items[1].cta}</a><a href="#pazar">{t.nav.market}</a><a href="#bot">{t.nav.helpers}</a>
          </nav>
          <nav aria-label={t.footer.join}>
            <h3>{t.footer.join}</h3>
            <Link href="/filo">{t.footer.fleets}</Link><a href="#katil">{t.footer.providers}</a><a href="#pazar">{t.footer.post}</a>
          </nav>
          <nav aria-label={t.footer.support}>
            <h3>{t.footer.support}</h3>
            <a href="#sorular">{t.faq.title}</a><a href={mail}>{t.footer.contact}</a>{tel && <a href={tel}>{CONTACT.PHONE_DISPLAY}</a>}<a href="#uygulama">{t.footer.app}</a>
          </nav>
        </div>
        <div className={s.legal}>
          <p>© {new Date().getFullYear()} Usta Çağır</p>
          <p><Link href="/kvkk">{t.footer.kvkk}</Link><Link href="/kvkk#cerez">{t.footer.cookies}</Link></p>
        </div>
      </footer>
    </div>
  );
}
