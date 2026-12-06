import type { Metadata } from "next";
import Link from "next/link";
import { DataRequestForm } from "@/components/store/data-request-form";
import { Filled } from "@/components/store/filled";
import { PageTransition } from "@/components/store/page-transition";
import { PageHeader } from "@/components/store/section-heading";
import { store } from "@/config/store";

export const metadata: Metadata = {
  title: "Seus dados (LGPD)",
  description: "Exerça seus direitos de titular de dados pessoais junto à CF Relógios.",
  alternates: { canonical: "/seus-dados" },
};

const RIGHTS = [
  "Confirmar se tratamos seus dados e acessá-los",
  "Corrigir dados incompletos, errados ou desatualizados",
  "Pedir anonimização, bloqueio ou eliminação de dados desnecessários ou excessivos",
  "Pedir a portabilidade dos dados",
  "Pedir a eliminação de dados tratados com o seu consentimento",
  "Saber com quem compartilhamos seus dados",
  "Revogar o consentimento (por exemplo, da newsletter)",
];

function Label({ index, children }: { index: string; children: string }) {
  return (
    <span className="eyebrow flex gap-2 text-mist">
      <span className="text-gold">{index}</span>
      <span aria-hidden="true">—</span>
      {children}
    </span>
  );
}

export default function DataRightsPage() {
  return (
    <PageTransition>
      <div className="sheet-frame">
        <PageHeader
          eyebrow={
            <>
              <span className="text-gold">LGPD</span>
              <span aria-hidden="true">—</span>
              <span>Lei nº 13.709/2018, art. 18</span>
            </>
          }
          title="Seus dados"
          lede="Você pode fazer pedidos sobre os seus dados pessoais a qualquer momento. Use o formulário abaixo."
        />

        <div className="mt-12 grid gap-14 border-t border-line pt-10 lg:mt-16 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-5">
            <h2>
              <Label index="01">Seus direitos</Label>
            </h2>
            <ol className="mt-5 border-t border-line">
              {RIGHTS.map((r, i) => (
                <li key={r} className="grid grid-cols-[2.25rem_minmax(0,1fr)] border-b border-line py-3 text-body leading-snug">
                  <span className="num pt-px text-caption text-mist">{String(i + 1).padStart(2, "0")}</span>
                  {r}
                </li>
              ))}
            </ol>

            <h2 className="mt-12">
              <Label index="02">Encarregado pelos dados</Label>
            </h2>
            <dl className="mt-5 border-t border-line text-body">
              <div className="grid grid-cols-[minmax(var(--label-col),max-content)_minmax(0,1fr)] gap-3 border-b border-line py-3">
                <dt className="label pt-0.5 text-mist">Nome</dt>
                <dd>
                  <Filled value={store.dpo.name} />
                </dd>
              </div>
              <div className="grid grid-cols-[minmax(var(--label-col),max-content)_minmax(0,1fr)] gap-3 border-b border-line py-3">
                <dt className="label pt-0.5 text-mist">E-mail</dt>
                <dd>
                  <Filled value={store.dpo.email} />
                </dd>
              </div>
            </dl>
            <p className="mt-6 text-small text-mist">
              Quais dados usamos e por quê:{" "}
              <Link href="/politica-de-privacidade" className="link-underline text-ivory hover:text-gold">
                Política de Privacidade
              </Link>
              .
            </p>
          </div>

          <section aria-labelledby="form-lgpd" className="lg:col-span-6 lg:col-start-7">
            <Label index="03">Formulário</Label>
            <h2 id="form-lgpd" className="caps-x mt-4 mb-8 text-title leading-tight text-ivory sm:text-title-lg">
              Fazer uma solicitação
            </h2>
            <DataRequestForm />
          </section>
        </div>
      </div>
    </PageTransition>
  );
}
