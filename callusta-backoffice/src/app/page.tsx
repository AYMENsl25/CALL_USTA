import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import { getProfile } from "@/lib/auth/profile";
import { roleHome } from "@/lib/auth/role-home";
import { Logo } from "@/components/ui";
import { CONTACT, phoneHref, whatsappHref } from "@/lib/contact";
import { DICT, isLang, type Lang } from "./landing-i18n";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Scene, ScrollRoller } from "./WelcomeMotion";
import s from "./home.module.css";

// Public landing page (proxy.ts lets "/" through without a session).
// Copy + honesty rules: ./landing-i18n.ts. Styles: ./home.module.css.

export const metadata: Metadata = { title: DICT.tr.title };

/** CONTACT still holds "[...]" placeholders until the founder fills it in; never print those. */
const known = (v: string) => !!v && !v.includes("[");

function WhatsAppIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm0 18.2a8.2 8.2 0 01-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1112 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 01-3.3-2.9c-.3-.4.3-.4.8-1.4a.5.5 0 000-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 00-.7.3 3 3 0 00-.9 2.2 5.2 5.2 0 001.1 2.7 11.8 11.8 0 004.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 001.8-1.2 2.2 2.2 0 00.1-1.2c0-.1-.2-.2-.4-.3z" />
    </svg>
  );
}

const FEATURE_IMAGES = ["/welcome/v1/teslim.webp", "/welcome/v1/nobet.webp"];

export default async function LandingPage({ searchParams }: PageProps<"/">) {
  const q = (await searchParams).lang;
  const saved = (await cookies()).get("uc_lang")?.value;
  const lang: Lang = isLang(q) ? q : isLang(saved) ? saved : "tr";
  const t = DICT[lang];

  const profile = await getProfile();
  const account = profile ? { href: roleHome(profile.role), label: t.nav.toPanel } : { href: "/login", label: t.nav.login };
  const waReal = whatsappHref(t.wa.text); // null until CONTACT.PHONE_E164 is set
  const tel = phoneHref();
  const navLinks = [
    { href: "#nasil", label: t.nav.how },
    { href: "#ozellikler", label: t.nav.features },
    { href: "#hizmetler", label: t.nav.services },
    { href: "#sss", label: t.nav.faq },
  ];

  return (
    <div lang={lang} className={s.page}>
      <header className={s.header}>
        <div className={`${s.wrap} ${s.bar}`}>
          <Logo size={34} />
          <nav className={s.nav} aria-label={t.nav.label}>
            {navLinks.map((l) => <a key={l.href} href={l.href}>{l.label}</a>)}
          </nav>
          <div className={s.barEnd}>
            <div className={s.wideOnly}><LanguageSwitcher lang={lang} label={t.language} /></div>
            <Link href={account.href} className={s.login}>{account.label}</Link>
            <Link href="/hesap?tur=filo" className={`${s.btn} ${s.btnSmall}`}>{t.nav.signup}</Link>
          </div>
        </div>
      </header>

      <main id="top">
        {/* 1. The usta is alone, then the crew arrives */}
        <section className={s.hero}>
          <Scene id="h1" phoneCut priority alt={t.hero.alt} labels={t.scene} className={s.heroScene} />
          <div className={`${s.wrap} ${s.heroText}`}>
            <h1>{t.hero.h1[0]}<br />{t.hero.h1[1]}</h1>
            <p>{t.hero.lead}</p>
            <div className={s.actions}>
              <Link href="/hesap?tur=filo" className={s.btn}>{t.nav.signup}</Link>
              <Link href="/hesap?tur=usta" className={`${s.btn} ${s.btnLine}`}>{t.hero.provider}</Link>
            </div>
          </div>
        </section>

        {/* 2. One example job beside the pit stop */}
        <section id="nasil" className={`${s.canvas} ${s.howBand}`}>
          <div className={`${s.wrap} ${s.how}`}>
            <div>
              <h2>{t.how.title}</h2>
              <p className={s.sub}>{t.how.example}</p>
              <ol className={s.steps}>
                {t.how.steps.map((st) => (
                  <li key={st.time} data-tone={st.tone}>
                    <time>{st.time}</time>
                    <div><h3>{st.t}</h3><p>{st.b}</p></div>
                  </li>
                ))}
              </ol>
            </div>
            <Scene id="h2" alt={t.how.alt} labels={t.scene} className={s.pit} />
          </div>
          <ScrollRoller />
        </section>

        {/* 3. Shared features, not live yet */}
        <section id="ozellikler" className={`${s.wrap} ${s.section}`}>
          <h2>{t.features.title}</h2>
          <ul className={s.features}>
            {t.features.items.map((f, i) => (
              <li key={f.t}>
                <Image src={FEATURE_IMAGES[i]} alt={f.alt} width={1100} height={688} sizes="(min-width: 900px) 570px, 100vw" />
                <h3>{f.t} <span>{t.features.soon}</span></h3>
                <p>{f.b}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* 4. Services and pilot area */}
        <section id="hizmetler" className={s.canvas}>
          <div className={`${s.wrap} ${s.section}`}>
            <h2>{t.services.title}</h2>
            <dl className={s.services}>
              {t.services.items.map((v) => <div key={v.t}><dt>{v.t}</dt><dd>{v.b}</dd><dd>{v.where}</dd></div>)}
            </dl>
            <p className={s.note}>{t.services.note}</p>
          </div>
        </section>

        {/* 5. FAQ */}
        <section id="sss" className={`${s.wrap} ${s.section} ${s.faq}`}>
          <h2>{t.faq.title}</h2>
          <div>
            {t.faq.items.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
          </div>
        </section>
      </main>

      {/* 6. Closing call and footer */}
      <footer className={s.footer}>
        <div className={`${s.wrap} ${s.closing}`}>
          <h2>{t.closing.title}</h2>
          <Link href="/hesap?tur=filo" className={`${s.btn} ${s.btnWhite}`}>{t.nav.signup}</Link>
          <p>
            {t.closing.contact} <a href={`mailto:${CONTACT.EMAIL}`}>{CONTACT.EMAIL}</a>
            {tel && <> · <a href={tel}>{CONTACT.PHONE_DISPLAY}</a></>}
            {waReal && <> · <a href={waReal}>{t.footer.whatsapp}</a></>}
          </p>
        </div>
        <div className={`${s.wrap} ${s.legal}`}>
          <div>
            <p>{t.footer.about}</p>
            <p>
              © {new Date().getFullYear()} {known(CONTACT.LEGAL_NAME) ? CONTACT.LEGAL_NAME : "Usta Çağır"}
              {known(CONTACT.MERSIS) && <> · MERSİS {CONTACT.MERSIS}</>}
              {known(CONTACT.TAX) && <> · {CONTACT.TAX}</>}
              {known(CONTACT.ADDRESS) && <> · {CONTACT.ADDRESS}</>}
            </p>
          </div>
          <nav aria-label={t.footer.label}>
            <Link href="/kvkk">{t.footer.kvkk}</Link>
            <Link href="/kvkk#cerez">{t.footer.cookies}</Link>
          </nav>
          <LanguageSwitcher lang={lang} label={t.language} />
        </div>
      </footer>

      {waReal && (
        <a href={waReal} className={s.waFab} aria-label={t.wa.label}>
          <WhatsAppIcon className="size-7" />
        </a>
      )}
    </div>
  );
}
