import Link from "next/link";
import { Monogram, Wordmark } from "@/components/brand/logo";
import { SoundToggle } from "@/components/sound/sound-toggle";
import { store, supplierLabels } from "@/config/store";
import { formatBps } from "@/lib/money";
import { Filled } from "./filled";
import { NewsletterForm } from "./newsletter-form";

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

const factRow = "grid grid-cols-[minmax(var(--label-col),max-content)_minmax(0,1fr)] items-baseline gap-x-3 border-b border-line py-2 first:border-t";

/**
 * Supplier identification (Decreto 7.962/2013, art. 2º) — reused on /atendimento and /sobre.
 * Set as a spec table: mono labels on the left, values on the right, hairlines between rows.
 */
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
        <div
          key={r.label}
          className={
            compact ? factRow : "grid gap-1 border-b border-line py-3 first:border-t sm:grid-cols-[minmax(10rem,max-content)_minmax(0,1fr)] sm:gap-4"
          }
        >
          <dt className="label text-mist">{r.label}</dt>
          <dd className="min-w-0 text-ivory/90">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function SiteFooter({
  pixEnabled,
  pixDiscountBps,
  demoMode,
}: {
  pixEnabled: boolean;
  pixDiscountBps: number;
  demoMode: boolean;
}) {
  const year = new Date().getFullYear();
  return (
    <footer
      className="relative mt-24 border-t border-line bg-ink-2 lg:mt-32"
      style={{ backgroundImage: "var(--grain)", backgroundSize: "180px 180px" }}
    >
      <div className="sheet-frame">
        {/* Row 1 — newsletter + site map */}
        <div className="grid gap-14 py-14 lg:grid-cols-12 lg:gap-8 lg:py-20">
          <div className="min-w-0 lg:col-span-5">
            <Monogram decorative className="h-11 w-11 text-ivory" />
            <h2 className="caps-x mt-8 max-w-sm text-title leading-[1.05] sm:text-title-lg">Novidades por e-mail</h2>
            <p className="mt-3 max-w-sm text-body text-mist">Só com a sua autorização. Cancele quando quiser.</p>
            <NewsletterForm className="mt-8 max-w-sm" />
          </div>
          <nav
            aria-label="Rodapé"
            className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-3 lg:col-span-6 lg:col-start-7 lg:pt-1"
          >
            {COLUMNS.map((col, i) => (
              <div key={col.title}>
                <h3 className="eyebrow flex gap-2 text-mist">
                  <span className="text-gold" aria-hidden="true">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {col.title}
                </h3>
                <ul className="mt-5 flex flex-col gap-3 border-t border-line pt-5">
                  {col.links.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href} className="link-draw text-body text-ivory/85 transition-colors hover:text-ivory">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        {/* Row 2 — commercial facts + supplier identification */}
        <div className="grid gap-12 border-t border-line py-12 lg:grid-cols-12 lg:gap-8">
          <section aria-labelledby="rodape-pagamento" className="lg:col-span-5">
            <h3 id="rodape-pagamento" className="eyebrow text-mist">
              Pagamento
            </h3>
            <dl className="mt-5 text-meta">
              {pixEnabled ? (
                <div className={factRow}>
                  <dt className="label text-gold">PIX</dt>
                  <dd className="text-ivory/90">−{formatBps(pixDiscountBps)} nos produtos elegíveis</dd>
                </div>
              ) : null}
              <div className={factRow}>
                <dt className="label text-mist">Cartão</dt>
                <dd className="text-ivory/90">Crédito, no ambiente do provedor</dd>
              </div>
              <div className={factRow}>
                <dt className="label text-mist">Dados</dt>
                <dd className="text-ivory/90">Não guardamos dados de cartão</dd>
              </div>
            </dl>
            <div className="mt-8 flex items-center justify-between gap-4 border-y border-line">
              <span className="eyebrow text-mist">Sons da interface · desligados por padrão</span>
              <SoundToggle className="-mr-3" />
            </div>
          </section>
          <section aria-labelledby="rodape-fornecedor" className="lg:col-span-6 lg:col-start-7">
            <h3 id="rodape-fornecedor" className="eyebrow text-mist">
              Fornecedor
            </h3>
            <SupplierDetails compact className="mt-5 text-meta" />
          </section>
        </div>

        {/* Row 3 — signature */}
        <div className="flex flex-col gap-5 border-t border-line py-8 sm:flex-row sm:items-center sm:justify-between">
          <Wordmark decorative className="h-[0.8rem] w-auto text-ivory/80" />
          <p className="eyebrow flex flex-wrap gap-x-5 gap-y-1 text-mist">
            <span>
              © {year} {store.brandName}
            </span>
            {demoMode ? <span>Fotos: renders 3D ilustrativos</span> : null}
          </p>
        </div>
      </div>
    </footer>
  );
}
