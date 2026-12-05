import type { Metadata } from "next";
import Image from "next/image";
import { PageTransition } from "@/components/store/page-transition";
import { PageHeader, SectionHeading } from "@/components/store/section-heading";
import { SupplierDetails } from "@/components/store/site-footer";
import { TrustList } from "@/components/store/trust";
import { ButtonLink } from "@/components/ui/button";
import { ArrowRightIcon } from "@/components/ui/icons";
import { getStorefrontConfig } from "@/server/storefront";

export const metadata: Metadata = {
  title: "Sobre",
  description: "A CF Relógios é uma loja on-line de relógios. Veja como funciona a compra e quem é o fornecedor.",
  alternates: { canonical: "/sobre" },
};

const STEPS = [
  { title: "Escolha", text: "Cada produto mostra o preço no PIX e no cartão e se há unidades em estoque." },
  { title: "Sacola", text: "O frete é calculado pelo CEP. Cupom e desconto do PIX aparecem no total." },
  { title: "Pagamento", text: "Você paga no ambiente do provedor de pagamento. Não recebemos os dados do cartão." },
  { title: "Pedido", text: "O link do pedido mostra o pagamento, a preparação e o envio." },
];

export default async function AboutPage() {
  const config = await getStorefrontConfig();
  return (
    <PageTransition>
      <div className="sheet-frame">
        <div className="grid gap-10 border-b border-line pb-14 lg:grid-cols-12 lg:gap-8 lg:pb-20">
          <PageHeader
            className="lg:col-span-7"
            eyebrow="Sobre"
            title="CF Relógios"
            lede={
              <div className="prose-cf max-w-xl text-lede">
                <p>
                  Uma loja on-line de relógios. Cada modelo vem com o que importa para decidir: preço, estoque e as
                  regras da compra.
                </p>
                <p>Entrega, trocas e privacidade ficam publicadas antes da compra.</p>
              </div>
            }
          >
            <div className="enter-rise mt-9 flex flex-wrap gap-3" style={{ ["--i" as string]: 3 }}>
              <ButtonLink href="/relogios" icon={<ArrowRightIcon size={16} />}>
                Ver relógios
              </ButtonLink>
              <ButtonLink href="/atendimento" variant="secondary">
                Atendimento
              </ButtonLink>
            </div>
          </PageHeader>
          <figure className="lg:col-span-4 lg:col-start-9 lg:pt-14">
            <div className="halo">
              <div className="plate plate-vignette enter-plate aspect-[4/5]">
                <Image src="/products/ambar/3.webp" alt="" fill loading="eager" fetchPriority="high" sizes="(min-width: 1024px) 26rem, 92vw" className="object-cover" />
              </div>
            </div>
            <figcaption className="eyebrow mt-3 flex justify-between gap-3 text-mist">
              <span>Fig. — Âmbar, detalhe</span>
              <span>Imagem ilustrativa</span>
            </figcaption>
          </figure>
        </div>

        <section aria-labelledby="como-h" className="mt-16 lg:mt-24">
          <SectionHeading id="como-h" index="01" eyebrow="Passo a passo" title="Como funciona a compra" />
          <ol className="reveal mt-8 grid border-t border-line sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li
                key={s.title}
                className="border-b border-line py-6 sm:px-6 sm:[&:nth-child(odd)]:pl-0 lg:border-b-0 lg:border-l lg:px-6 lg:py-8 lg:first:border-l-0 lg:first:pl-0"
              >
                <span className="num block text-caption text-gold">{String(i + 1).padStart(2, "0")}</span>
                <p className="caps-x mt-4 text-title-2xs leading-tight text-ivory">{s.title}</p>
                <p className="mt-3 max-w-[30ch] text-meta leading-relaxed text-mist">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="compra-h" className="mt-16 lg:mt-24">
          <SectionHeading id="compra-h" index="02" eyebrow="Regras" title="O que vale em toda compra" />
          <TrustList pixEnabled={config.pixEnabled} pixDiscountBps={config.pixDiscountBps} className="reveal mt-8" />
        </section>

        <section aria-labelledby="fornecedor-h" className="mt-16 lg:mt-24">
          <SectionHeading id="fornecedor-h" index="03" eyebrow="Decreto nº 7.962/2013" title="Quem vende" />
          <SupplierDetails className="mt-8 max-w-3xl text-body" />
        </section>
      </div>
    </PageTransition>
  );
}
