import type { Metadata } from "next";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { PREENCHER } from "@/config/store";
import { legalDocs, LEGAL_SLUGS, type LegalBlock, type LegalDoc, type LegalSlug } from "@/content/legal";
import { PageTransition } from "./page-transition";
import { PageHeader } from "./section-heading";

const SHORT_TITLES: Record<LegalSlug, string> = {
  "politica-de-privacidade": "Privacidade",
  "termos-de-uso": "Termos de uso",
  "trocas-e-devolucoes": "Trocas e devoluções",
  entrega: "Entrega",
  pagamento: "Pagamento",
};

const pad = (n: number) => String(n).padStart(2, "0");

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
        <p className="!my-6 border-y border-dashed border-line-strong py-3.5 text-body leading-relaxed text-mist">
          <Text>{block.text}</Text>
        </p>
      );
  }
}

const dateFmt = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** Reading time at ~200 words per minute, rounded up. */
function readingMinutes(doc: LegalDoc) {
  const text = [
    doc.summary,
    ...doc.sections.flatMap((s) => [s.heading, ...s.blocks.flatMap((b) => (b.type === "ul" ? b.items : [b.text]))]),
  ].join(" ");
  return Math.max(1, Math.ceil(text.split(/\s+/).length / 200));
}

function Contents({ doc }: { doc: LegalDoc }) {
  return (
    <ol className="flex flex-col border-t border-line text-small">
      {doc.sections.map((s, i) => (
        <li key={s.id} className="border-b border-line">
          <a href={`#${s.id}`} className="grid grid-cols-[2rem_minmax(0,1fr)] py-2 text-ivory/80 transition-colors hover:text-gold">
            <span aria-hidden="true" className="num text-caption leading-[1.6] text-mist">
              {pad(i + 1)}
            </span>
            {s.heading}
          </a>
        </li>
      ))}
    </ol>
  );
}

function OtherPolicies({ slug, className }: { slug: LegalSlug; className?: string }) {
  return (
    <ul className={className}>
      {LEGAL_SLUGS.filter((s) => s !== slug).map((s) => (
        <li key={s}>
          <Link href={`/${s}`} className="link-draw text-ivory/80 hover:text-ivory">
            {SHORT_TITLES[s]}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * Legal / policy document set as a technical sheet: document number and facts (date, sections,
 * reading time), a numbered table of contents (folded on small screens, sticky on large ones)
 * and numbered sections on hairlines. Pending data stays visibly marked as PREENCHER.
 */
export function LegalDocument({ slug }: { slug: LegalSlug }) {
  const doc = legalDocs[slug];
  const docNumber = pad(LEGAL_SLUGS.indexOf(slug) + 1);
  const facts: [string, ReactNode][] = [
    ["Atualizado", <time key="t" dateTime={doc.updatedAt}>{dateFmt.format(new Date(`${doc.updatedAt}T00:00:00Z`))}</time>],
    ["Seções", pad(doc.sections.length)],
    ["Leitura", `cerca de ${readingMinutes(doc)} min`],
  ];

  return (
    <PageTransition>
      <article className="sheet-frame">
        <div className="grid gap-8 lg:grid-cols-12 lg:gap-8 lg:border-b lg:border-line lg:pb-14">
          <PageHeader
            className="lg:col-span-8"
            size="md"
            eyebrow={
              <>
                <span className="text-gold">Doc. {docNumber}</span>
                <span aria-hidden="true">—</span>
                <span>Informações da loja</span>
              </>
            }
            title={doc.title}
            lede={<Text>{doc.summary}</Text>}
          />
          <dl className="enter-fade grid self-end border-t border-line text-meta lg:col-span-3 lg:col-start-10">
            {facts.map(([label, value]) => (
              <div key={label} className="grid grid-cols-[minmax(var(--label-col),max-content)_minmax(0,1fr)] gap-3 border-b border-line py-2.5">
                <dt className="label pt-0.5 text-mist">{label}</dt>
                <dd className="num text-ivory">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="grid gap-10 lg:mt-14 lg:grid-cols-12 lg:gap-8">
          <aside className="lg:sticky lg:top-24 lg:col-span-3 lg:self-start">
            {/* Small screens: the contents fold into the last row of the facts table. */}
            <details className="group border-b border-line lg:hidden">
              <summary className="eyebrow flex cursor-pointer list-none items-center justify-between py-3 text-mist [&::-webkit-details-marker]:hidden">
                <span>
                  Nesta página · <span className="num">{pad(doc.sections.length)}</span> seções
                </span>
                <span
                  aria-hidden="true"
                  className="num text-copy leading-none text-gold transition-transform group-open:rotate-45 motion-reduce:transition-none"
                >
                  +
                </span>
              </summary>
              <nav aria-label="Nesta página" className="pb-4">
                <Contents doc={doc} />
              </nav>
            </details>

            <nav aria-labelledby="sumario" className="hidden lg:block">
              <h2 id="sumario" className="eyebrow mb-3 text-mist">
                Nesta página
              </h2>
              <Contents doc={doc} />
            </nav>
            <nav aria-labelledby="outras" className="mt-10 hidden lg:block">
              <h2 id="outras" className="eyebrow mb-3 text-mist">
                Outras políticas
              </h2>
              <OtherPolicies slug={slug} className="flex flex-col gap-2 text-small" />
            </nav>
          </aside>

          <div className="lg:col-span-8 lg:col-start-5">
            {doc.sections.map((s, i) => (
              <section
                key={s.id}
                id={s.id}
                aria-labelledby={`${s.id}-h`}
                className="scroll-mt-28 border-t border-line pt-5 pb-10 first:border-t-0 first:pt-0 md:grid md:grid-cols-[3.5rem_minmax(0,1fr)] lg:pb-12"
              >
                <span aria-hidden="true" className="num block pt-1.5 text-caption text-gold">
                  {pad(i + 1)}
                </span>
                <div className="min-w-0">
                  <h2 id={`${s.id}-h`} className="mt-2 text-title-sm leading-snug text-ivory sm:text-title md:mt-0">
                    {s.heading}
                  </h2>
                  <div className="prose-cf mt-4 max-w-[var(--container-prose)]">
                    {s.blocks.map((b, j) => (
                      <Block key={j} block={b} />
                    ))}
                  </div>
                </div>
              </section>
            ))}

            <nav aria-label="Outras políticas" className="border-t border-line pt-5 lg:hidden">
              <p className="eyebrow text-mist">Outras políticas</p>
              <OtherPolicies slug={slug} className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-small" />
            </nav>
          </div>
        </div>
      </article>
    </PageTransition>
  );
}
