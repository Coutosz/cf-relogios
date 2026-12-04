import type { Metadata } from "next";
import Image from "next/image";
import { DialArc, HandMark } from "@/components/brand/motifs";
import { Monogram } from "@/components/brand/logo";
import { PageTransition } from "@/components/store/page-transition";
import { SupplierDetails } from "@/components/store/site-footer";
import { TrustList } from "@/components/store/trust";
import { ButtonLink } from "@/components/ui/button";
import { Reveal } from "@/components/ui/reveal";
import { getStorefrontConfig } from "@/server/storefront";

export const metadata: Metadata = {
  title: "Sobre",
  description: "A CF Relógios é uma loja on-line de relógios. Veja como funciona a compra e quem é o fornecedor.",
  alternates: { canonical: "/sobre" },
};

const STEPS = [
  { title: "Escolha", text: "Cada produto mostra o preço no PIX e no cartão e se há unidades em estoque." },
  { title: "Sacola", text: "O frete e o prazo são calculados pelo CEP; cupons e o desconto do PIX aparecem no total." },
  { title: "Pagamento", text: "Você conclui o pagamento no ambiente seguro do provedor. Não recebemos os dados do cartão." },
  { title: "Acompanhamento", text: "O link exclusivo do pedido mostra o pagamento, a preparação e o envio." },
];

export default async function AboutPage() {
  const config = await getStorefrontConfig();
  return (
    <PageTransition>
      <div className="mx-auto max-w-[var(--container-page)] px-5 pt-10 lg:px-8 lg:pt-16">
        <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-20">
          <div>
            <p className="eyebrow enter-rise flex items-center gap-2.5 text-gold">
              <HandMark className="h-3.5 w-3.5" /> Sobre
            </p>
            <h1 className="enter-rise mt-5 text-display-xl" style={{ ["--i" as string]: 1 }}>
              CF Relógios
            </h1>
            <div className="prose-cf enter-rise mt-8 max-w-lg text-[1.0625rem]" style={{ ["--i" as string]: 2 }}>
              <p>
                A CF Relógios é uma loja on-line de relógios. Reunimos modelos de linhas sóbrias, esportivas e minimalistas
                e apresentamos cada um com as informações que importam para decidir: preço, disponibilidade e as regras da
                compra.
              </p>
              <p>
                Preferimos dizer menos e cumprir o que está escrito. Por isso, as políticas de entrega, de trocas e de
                privacidade ficam publicadas antes da compra.
              </p>
            </div>
            <div className="enter-rise mt-10 flex flex-wrap gap-3" style={{ ["--i" as string]: 3 }}>
              <ButtonLink href="/relogios">Ver relógios</ButtonLink>
              <ButtonLink href="/atendimento" variant="secondary">
                Atendimento
              </ButtonLink>
            </div>
          </div>
          <div className="enter-fade relative mx-auto aspect-square w-full max-w-[32rem]">
            <DialArc className="absolute inset-0 h-full w-full text-gold/40" />
            <div className="absolute inset-[9%] overflow-hidden rounded-full bg-ink-2">
              <Image src="/products/ambar/3.webp" alt="" fill priority sizes="(min-width: 1024px) 28rem, 80vw" className="object-cover" />
            </div>
            <Monogram decorative className="absolute -bottom-2 right-4 h-14 w-14 text-gold" />
          </div>
        </div>

        <section aria-labelledby="como-h" className="mt-24 lg:mt-32">
          <Reveal>
            <h2 id="como-h" className="text-display-md">
              Como funciona a compra
            </h2>
          </Reveal>
          <ol className="mt-10 grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="bg-ink p-6 lg:p-8">
                <Reveal delay={i * 90}>
                  <span className="tabular font-sans text-[0.75rem] tracking-[0.2em] text-gold">{String(i + 1).padStart(2, "0")}</span>
                  <p className="mt-4 font-serif text-[1.5rem]">{s.title}</p>
                  <p className="mt-3 text-[0.875rem] leading-relaxed text-mist">{s.text}</p>
                </Reveal>
              </li>
            ))}
          </ol>
        </section>

        <section aria-label="Garantias da compra" className="mt-16">
          <TrustList pixEnabled={config.pixEnabled} pixDiscountBps={config.pixDiscountBps} className="border border-line" />
        </section>

        <section aria-labelledby="fornecedor-h" className="mt-24 max-w-3xl">
          <h2 id="fornecedor-h" className="text-display-sm">
            Quem vende
          </h2>
          <p className="mt-3 text-[0.9375rem] text-mist">Identificação do fornecedor (Decreto nº 7.962/2013).</p>
          <SupplierDetails className="mt-6 border-t border-line text-[0.9375rem]" />
        </section>
      </div>
    </PageTransition>
  );
}
