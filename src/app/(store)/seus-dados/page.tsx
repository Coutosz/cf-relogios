import type { Metadata } from "next";
import Link from "next/link";
import { DataRequestForm } from "@/components/store/data-request-form";
import { Filled } from "@/components/store/filled";
import { PageTransition } from "@/components/store/page-transition";
import { SectionHeading } from "@/components/store/section-heading";
import { store } from "@/config/store";

export const metadata: Metadata = {
  title: "Seus dados (LGPD)",
  description: "Exerça seus direitos de titular de dados pessoais junto à CF Relógios.",
  alternates: { canonical: "/seus-dados" },
};

const RIGHTS = [
  "Confirmar se tratamos seus dados e acessá-los",
  "Corrigir dados incompletos, inexatos ou desatualizados",
  "Pedir anonimização, bloqueio ou eliminação de dados desnecessários ou excessivos",
  "Pedir a portabilidade dos dados",
  "Pedir a eliminação de dados tratados com base no seu consentimento",
  "Saber com quem compartilhamos seus dados",
  "Revogar o consentimento (por exemplo, da newsletter)",
];

export default function DataRightsPage() {
  return (
    <PageTransition>
      <div className="mx-auto max-w-[var(--container-page)] px-5 pt-10 lg:px-8 lg:pt-16">
        <SectionHeading
          as="h1"
          eyebrow="Privacidade"
          title="Seus dados"
          lede="Pela Lei Geral de Proteção de Dados (Lei nº 13.709/2018, art. 18), você pode fazer solicitações sobre os seus dados pessoais. Use o formulário abaixo."
        />
        <div className="mt-14 grid gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-20">
          <div>
            <h2 className="font-serif text-[1.5rem]">Seus direitos</h2>
            <ul className="prose-cf mt-5">
              {RIGHTS.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
            <div className="mt-10 border-t border-line pt-6 text-[0.9375rem]">
              <h2 className="label text-mist">Encarregado pelo tratamento de dados</h2>
              <p className="mt-3">
                <Filled value={store.dpo.name} />
              </p>
              <p className="mt-1.5">
                <Filled value={store.dpo.email} />
              </p>
            </div>
            <p className="mt-8 text-[0.875rem] text-mist">
              Detalhes sobre quais dados usamos e por quê estão na{" "}
              <Link href="/politica-de-privacidade" className="link-underline text-ivory hover:text-gold">
                Política de Privacidade
              </Link>
              .
            </p>
          </div>
          <section aria-labelledby="form-lgpd" className="border border-line bg-ink-2 p-6 sm:p-8">
            <h2 id="form-lgpd" className="mb-6 font-serif text-[1.5rem]">
              Fazer uma solicitação
            </h2>
            <DataRequestForm />
          </section>
        </div>
      </div>
    </PageTransition>
  );
}
