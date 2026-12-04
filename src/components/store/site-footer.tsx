import Link from "next/link";
import { Monogram, Wordmark } from "@/components/brand/logo";
import { MinuteTrack } from "@/components/brand/motifs";
import { CardIcon, LockIcon, PixIcon } from "@/components/ui/icons";
import { store, supplierLabels } from "@/config/store";
import { formatBps } from "@/lib/money";
import { Filled } from "./filled";
import { NewsletterForm } from "./newsletter-form";
import { NotOnHome } from "./not-on-home";

const COLUMNS = [
  {
    title: "Loja",
    links: [
      { href: "/relogios", label: "Relógios" },
      { href: "/colecoes", label: "Coleções" },
      { href: "/sobre", label: "Sobre" },
      { href: "/carrinho", label: "Sacola" },
    ],
  },
  {
    title: "Ajuda",
    links: [
      { href: "/atendimento", label: "Atendimento" },
      { href: "/entrega", label: "Entrega e frete" },
      { href: "/pagamento", label: "Pagamento" },
      { href: "/trocas-e-devolucoes", label: "Trocas e devoluções" },
    ],
  },
  {
    title: "Privacidade",
    links: [
      { href: "/politica-de-privacidade", label: "Política de privacidade" },
      { href: "/termos-de-uso", label: "Termos de uso" },
      { href: "/seus-dados", label: "Seus dados (LGPD)" },
    ],
  },
] as const;

/** Supplier identification (Decreto 7.962/2013, art. 2º) — reused on /atendimento and /sobre. */
export function SupplierDetails({ className, compact = false }: { className?: string; compact?: boolean }) {
  const labels = supplierLabels();
  const a = store.address;
  const rows = [
    { label: labels.name, value: <Filled value={store.supplier.name} /> },
    { label: labels.document, value: <Filled value={store.supplier.document} /> },
    {
      label: "Endereço",
      value: (
        <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1">
          <Filled value={a.street} />
          <span aria-hidden="true">·</span>
          <Filled value={a.district} />
          <span aria-hidden="true">·</span>
          <Filled value={a.city} />/<Filled value={a.uf} />
          <span aria-hidden="true">·</span>
          CEP <Filled value={a.cep} />
        </span>
      ),
    },
    { label: "E-mail", value: <Filled value={store.contact.email} /> },
    { label: "Telefone", value: <Filled value={store.contact.phone} /> },
  ];
  return (
    <dl className={className}>
      {rows.map((r) => (
        <div key={r.label} className={compact ? "flex flex-wrap gap-x-2 gap-y-1 py-1" : "grid gap-1 border-b border-line py-3 sm:grid-cols-[10rem_1fr]"}>
          <dt className={compact ? "text-mist" : "label text-mist"}>{compact ? `${r.label}:` : r.label}</dt>
          <dd className="text-ivory/90">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function SiteFooter({ pixEnabled, pixDiscountBps }: { pixEnabled: boolean; pixDiscountBps: number }) {
  const year = new Date().getFullYear();
  return (
    <footer className="relative mt-24 border-t border-line bg-ink-2 lg:mt-32">
      <div className="mx-auto max-w-[var(--container-page)] px-5 lg:px-8">
        <div className="grid gap-14 py-16 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-24 lg:py-20">
          <div className="min-w-0">
            <Monogram decorative className="h-12 w-12 text-gold" />
            <NotOnHome
              fallback={
                <p className="mt-8 max-w-md font-serif text-display-sm leading-[1.1]">Relógios com presença.</p>
              }
            >
              <h2 className="mt-8 max-w-md font-serif text-display-sm leading-[1.1]">
                Lançamentos e novidades da CF Relógios no seu e-mail.
              </h2>
              <p className="mt-4 max-w-md text-[0.9375rem] text-mist">
                Só enviamos com a sua autorização. Você pode cancelar quando quiser.
              </p>
              <NewsletterForm className="mt-8 max-w-md" />
            </NotOnHome>
          </div>
          <nav aria-label="Rodapé" className="grid grid-cols-2 gap-10 sm:grid-cols-3 lg:pt-2">
            {COLUMNS.map((col) => (
              <div key={col.title}>
                <h3 className="eyebrow text-mist">{col.title}</h3>
                <ul className="mt-5 flex flex-col gap-3">
                  {col.links.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href} className="link-draw text-[0.9375rem] text-ivory/85 transition-colors hover:text-ivory">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <MinuteTrack tone="line" />

        <div className="grid gap-10 py-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-24">
          <section aria-labelledby="rodape-pagamento">
            <h3 id="rodape-pagamento" className="eyebrow text-mist">
              Pagamento
            </h3>
            <ul className="mt-5 flex flex-col gap-3 text-[0.875rem] text-ivory/85">
              {pixEnabled ? (
                <li className="flex items-center gap-3">
                  <PixIcon size={18} className="shrink-0 text-gold" />
                  PIX com {formatBps(pixDiscountBps)} de desconto nos produtos elegíveis
                </li>
              ) : null}
              <li className="flex items-center gap-3">
                <CardIcon size={18} className="shrink-0 text-gold" />
                Cartão de crédito
              </li>
              <li className="flex items-center gap-3">
                <LockIcon size={18} className="shrink-0 text-gold" />
                Pagamento concluído no ambiente seguro do provedor; não armazenamos dados de cartão.
              </li>
            </ul>
          </section>
          <section aria-labelledby="rodape-fornecedor">
            <h3 id="rodape-fornecedor" className="eyebrow text-mist">
              Identificação do fornecedor
            </h3>
            <SupplierDetails compact className="mt-5 text-[0.8125rem]" />
          </section>
        </div>

        <div className="flex flex-col items-start justify-between gap-6 border-t border-line py-8 sm:flex-row sm:items-center">
          <Wordmark decorative tone="mono" className="h-3 w-auto text-ivory/70" />
          <p className="text-[0.75rem] text-mist">
            © {year} {store.brandName}. Todos os direitos reservados.
          </p>
        </div>
      </div>
    </footer>
  );
}
