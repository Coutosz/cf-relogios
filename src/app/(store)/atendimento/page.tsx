import type { Metadata } from "next";
import Link from "next/link";
import { Filled } from "@/components/store/filled";
import { PageTransition } from "@/components/store/page-transition";
import { PageHeader, SectionHeading } from "@/components/store/section-heading";
import { SupplierDetails } from "@/components/store/site-footer";
import { ArrowRightIcon } from "@/components/ui/icons";
import { store } from "@/config/store";

export const metadata: Metadata = {
  title: "Atendimento",
  description: "Canais de atendimento, dados do fornecedor e informações sobre pedidos, entrega, trocas e pagamento.",
  alternates: { canonical: "/atendimento" },
};

const TOPICS = [
  { href: "/entrega", title: "Entrega e frete", text: "Como o frete é calculado pelo CEP e como o pedido é enviado." },
  { href: "/pagamento", title: "Pagamento", text: "PIX com desconto ou cartão, no ambiente do provedor de pagamento." },
  { href: "/trocas-e-devolucoes", title: "Trocas e devoluções", text: "Desistência em 7 dias e garantia legal de 90 dias." },
  { href: "/seus-dados", title: "Seus dados", text: "Acesso, correção, exclusão e revogação de consentimento (LGPD)." },
];

export default function SupportPage() {
  const channels = [
    { label: "E-mail", value: store.contact.email },
    { label: "Telefone / WhatsApp", value: store.contact.phone },
    { label: "Horário", value: store.contact.hours },
  ];
  return (
    <PageTransition>
      <div className="sheet-frame">
        <PageHeader
          eyebrow="Atendimento"
          title="Fale com a loja"
          lede="Escolha um dos canais abaixo. Se for sobre um pedido, tenha o número em mãos (por exemplo, CF-000123)."
        />

        <ul className="enter-fade mt-12 grid border-t border-line sm:grid-cols-3">
          {channels.map((c, i) => (
            <li
              key={c.label}
              className="flex flex-col gap-3 border-b border-line py-6 sm:border-b-0 sm:border-l sm:px-6 sm:first:border-l-0 sm:first:pl-0 lg:py-8"
            >
              <span className="eyebrow flex gap-2 text-mist">
                <span className="text-gold">{String(i + 1).padStart(2, "0")}</span>
                {c.label}
              </span>
              <span className="text-lede text-ivory">
                <Filled value={c.value} />
              </span>
            </li>
          ))}
        </ul>

        <section aria-labelledby="pedido-h" className="mt-16 lg:mt-24">
          <SectionHeading id="pedido-h" index="01" eyebrow="Pedido" title="Acompanhar um pedido" />
          <p className="reveal mt-6 max-w-2xl text-copy leading-relaxed text-mist">
            Ao finalizar a compra, você recebe o link do pedido. Nele aparecem o pagamento, a preparação e o envio, com o
            código de rastreio quando houver. Guarde esse link: ele tem um código secreto e é o único acesso ao pedido.
          </p>
        </section>

        <section aria-labelledby="regras-h" className="mt-16 lg:mt-24">
          <SectionHeading id="regras-h" index="02" eyebrow="Regras da loja" title="Antes de perguntar" />
          <ul className="reveal mt-8 border-t border-line">
            {TOPICS.map((t, i) => (
              <li key={t.href} className="border-b border-line">
                <Link
                  href={t.href}
                  className="group grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-baseline gap-x-3 py-5 sm:grid-cols-[3.5rem_minmax(0,16rem)_minmax(0,1fr)_auto] sm:gap-x-6"
                >
                  <span aria-hidden="true" className="num text-caption text-gold">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="title-x text-title-2xs text-ivory transition-colors group-hover:text-gold sm:text-title-sm">
                    {t.title}
                  </span>
                  <span className="col-start-2 row-start-2 mt-1 text-small text-mist sm:col-start-3 sm:row-start-1 sm:mt-0">
                    {t.text}
                  </span>
                  <ArrowRightIcon
                    size={16}
                    className="col-start-3 row-start-1 self-center text-mist transition-transform group-hover:translate-x-1 group-hover:text-gold motion-reduce:transition-none sm:col-start-4"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="fornecedor-h" className="mt-16 lg:mt-24">
          <SectionHeading
            id="fornecedor-h"
            index="03"
            eyebrow="Decreto nº 7.962/2013"
            title="Quem atende você"
            lede="Identificação do fornecedor, exigida no comércio eletrônico."
          />
          <SupplierDetails className="mt-8 max-w-3xl text-body" />
        </section>
      </div>
    </PageTransition>
  );
}
