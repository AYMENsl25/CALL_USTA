import type { ReactNode } from "react";
import { Icon } from "./LandingIcon";
import s from "./home.module.css";

/** Questions list for the welcome and fleet pages. `children` sits under the title. */
export function Faq({ title, items, children }: { title: string; items: { q: string; a: string }[]; children?: ReactNode }) {
  return (
    <section id="sorular" className={s.section} aria-labelledby="faq-h">
      <div className={s.faq}>
        <div><h2 id="faq-h">{title}</h2>{children}</div>
        <div>{items.map((x) => <details key={x.q}><summary>{x.q}<Icon name="plus" /></summary><p>{x.a}</p></details>)}</div>
      </div>
    </section>
  );
}
