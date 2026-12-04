import type { Metadata } from "next";
import Link from "next/link";
import { Filled } from "@/components/store/filled";
import { PageTransition } from "@/components/store/page-transition";
import { SectionHeading } from "@/components/store/section-heading";
import { SupplierDetails } from "@/components/store/site-footer";
import { ArrowRightIcon, ClockIcon, MailIcon, PhoneIcon } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/reveal";
import { store } from "@/config/store";

export const metadata: Metadata = {
  title: "Atendimento",
  description: "Canais de atendimento, dados do fornecedor e informações sobre pedidos, entrega, trocas e pagamento.",
  alternates: { canonical: "/atendimento" },
};

const TOPICS = [
  { href: "/entrega", title: "Entrega e frete", text: "Como o frete é calculado pelo CEP e as regras de envio." },
  { href: "/pagamento", title: "Pagamento", text: "PIX com desconto, cartão de crédito e o ambiente seguro do provedor." },
  { href: "/trocas-e-devolucoes", title: "Trocas e devoluções", text: "Direito de arrependimento em 7 dias e como solicitar uma troca." },
  { href: "/seus-dados", title: "Seus dados (LGPD)", text: "Acesso, correção, exclusão e revogação de consentimento." },
];

export default function SupportPage() {
  const channels = [
    { icon: <MailIcon size={20} />, label: "E-mail", value: store.contact.email },
    { icon: <PhoneIcon size={20} />, label: "Telefone / WhatsApp", value: store.contact.phone },
    { icon: <ClockIcon size={20} />, label: "Horário", value: store.contact.hours },
  ];
  return (
    <PageTransition>
      <div className="mx-auto max-w-[var(--container-page)] px-5 pt-10 lg:px-8 lg:pt-16">
        <SectionHeading
          as="h1"
          eyebrow="Atendimento"
          title="Como podemos ajudar?"
          lede="Fale com a CF Relógios pelos canais abaixo. Se a dúvida for sobre um pedido, tenha em mãos o número dele (por exemplo, CF-000123)."
        />

        <ul className="mt-14 grid gap-px border border-line bg-line sm:grid-cols-3">
          {channels.map((c) => (
            <li key={c.label} className="flex flex-col gap-4 bg-ink p-6 lg:p-8">
              <span className="text-gold">{c.icon}</span>
              <span className="label text-mist">{c.label}</span>
              <span className="text-[1.0625rem]">
                <Filled value={c.value} />
              </span>
            </li>
          ))}
        </ul>

        <section aria-labelledby="pedido-h" className="mt-20 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-20">
          <Reveal>
            <h2 id="pedido-h" className="text-display-sm">
              Acompanhar um pedido
            </h2>
            <p className="mt-4 max-w-md text-[1rem] leading-relaxed text-mist">
              Ao finalizar a compra, você recebe o link exclusivo do pedido. Por ele você acompanha o pagamento, a preparação
              e o envio, com o código de rastreio quando disponível. Guarde esse link.
            </p>
          </Reveal>
          <Reveal delay={100}>
            <ul className="grid gap-px border border-line bg-line sm:grid-cols-2">
              {TOPICS.map((t) => (
                <li key={t.href} className="bg-ink">
                  <Link href={t.href} className="group flex h-full flex-col gap-2 p-6 transition-colors hover:bg-ink-2">
                    <span className="flex items-center justify-between font-serif text-[1.25rem]">
                      {t.title}
                      <ArrowRightIcon size={16} className="text-mist transition-transform group-hover:translate-x-1 group-hover:text-gold" />
                    </span>
                    <span className="text-[0.875rem] text-mist">{t.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Reveal>
        </section>

        <section aria-labelledby="fornecedor-h" className="mt-20 max-w-3xl">
          <h2 id="fornecedor-h" className="text-display-sm">
            Quem atende você
          </h2>
          <p className="mt-3 text-[0.9375rem] text-mist">Identificação do fornecedor, exigida para o comércio eletrônico (Decreto nº 7.962/2013).</p>
          <SupplierDetails className="mt-6 border-t border-line text-[0.9375rem]" />
        </section>
      </div>
    </PageTransition>
  );
}
