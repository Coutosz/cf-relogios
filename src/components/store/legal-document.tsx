import type { Metadata } from "next";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { MinuteTrack } from "@/components/brand/motifs";
import { InfoIcon } from "@/components/ui/icons";
import { PREENCHER } from "@/config/store";
import { legalDocs, LEGAL_SLUGS, type LegalBlock, type LegalSlug } from "@/content/legal";
import { PageTransition } from "./page-transition";

const SHORT_TITLES: Record<LegalSlug, string> = {
  "politica-de-privacidade": "Privacidade",
  "termos-de-uso": "Termos de uso",
  "trocas-e-devolucoes": "Trocas e devoluções",
  entrega: "Entrega",
  pagamento: "Pagamento",
};

export function legalMetadata(slug: LegalSlug): Metadata {
  const doc = legalDocs[slug];
  return { title: doc.title, description: doc.summary, alternates: { canonical: `/${slug}` } };
}

/** Highlights every pending "PREENCHER" marker so it can never pass as real information. */
function Text({ children }: { children: string }) {
  const parts = children.split(PREENCHER);
  if (parts.length === 1) return <>{children}</>;
  return (
    <>
      {parts.map((part, i) => (
        <Fragment key={i}>
          {part}
          {i < parts.length - 1 ? (
            <mark className="border border-dashed border-gold-deep bg-transparent px-1 font-mono text-[0.75em] tracking-[0.12em] text-gold">
              {PREENCHER}
            </mark>
          ) : null}
        </Fragment>
      ))}
    </>
  );
}

function Block({ block }: { block: LegalBlock }): ReactNode {
  switch (block.type) {
    case "p":
      return (
        <p>
          <Text>{block.text}</Text>
        </p>
      );
    case "ul":
      return (
        <ul>
          {block.items.map((item, i) => (
            <li key={i}>
              <Text>{item}</Text>
            </li>
          ))}
        </ul>
      );
    case "note":
      return (
        <div className="my-5 flex gap-3 border-l-2 border-gold bg-ink-2 px-4 py-3 text-[0.9375rem]">
          <InfoIcon size={17} className="mt-1 shrink-0 text-gold" />
          <p className="!mt-0">
            <Text>{block.text}</Text>
          </p>
        </div>
      );
  }
}

const dateFmt = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** Editorial layout for legal / policy documents: title, summary, sticky table of contents. */
export function LegalDocument({ slug }: { slug: LegalSlug }) {
  const doc = legalDocs[slug];
  return (
    <PageTransition>
      <article className="mx-auto max-w-[var(--container-page)] px-5 pt-10 lg:px-8 lg:pt-16">
        <header className="max-w-3xl">
          <p className="eyebrow text-gold">Informações da loja</p>
          <h1 className="mt-4 text-display-lg">{doc.title}</h1>
          <p className="mt-6 text-[1.0625rem] leading-relaxed text-ivory/80">
            <Text>{doc.summary}</Text>
          </p>
          <p className="mt-4 text-[0.8125rem] text-mist">
            Atualizado em <time dateTime={doc.updatedAt}>{dateFmt.format(new Date(`${doc.updatedAt}T00:00:00Z`))}</time>
          </p>
        </header>
        <MinuteTrack className="mt-10" />

        <div className="mt-12 grid gap-12 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-20">
          <aside className="lg:sticky lg:top-28 lg:self-start">
            <nav aria-labelledby="sumario">
              <h2 id="sumario" className="eyebrow text-mist">
                Nesta página
              </h2>
              <ol className="mt-4 flex flex-col gap-2.5 border-l border-line pl-4 text-[0.875rem]">
                {doc.sections.map((s, i) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="grid grid-cols-[1.75rem_minmax(0,1fr)] text-ivory/75 transition-colors hover:text-gold">
                      <span className="tabular text-mist">{String(i + 1).padStart(2, "0")}</span>
                      {s.heading}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
            <nav aria-label="Outras políticas" className="mt-10 hidden lg:block">
              <h2 className="eyebrow text-mist">Outras políticas</h2>
              <ul className="mt-4 flex flex-col gap-2 text-[0.875rem]">
                {LEGAL_SLUGS.filter((s) => s !== slug).map((s) => (
                  <li key={s}>
                    <Link href={`/${s}`} className="link-draw text-ivory/75 hover:text-ivory">
                      {SHORT_TITLES[s]}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </aside>

          <div className="prose-cf max-w-[var(--container-prose)]">
            {doc.sections.map((s, i) => (
              <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} className="scroll-mt-28 border-t border-line pb-10 pt-8 first:border-t-0 first:pt-0">
                <h2 id={`${s.id}-h`} className="mb-5 flex items-baseline gap-3 font-serif text-[1.625rem] leading-tight text-ivory">
                  <span className="tabular font-sans text-[0.75rem] tracking-[0.2em] text-gold">{String(i + 1).padStart(2, "0")}</span>
                  {s.heading}
                </h2>
                {s.blocks.map((b, j) => (
                  <Block key={j} block={b} />
                ))}
              </section>
            ))}
          </div>
        </div>
      </article>
    </PageTransition>
  );
}
