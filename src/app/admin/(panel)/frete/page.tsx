import type { Metadata } from "next";
import { AdminForm } from "@/components/admin/form";
import { SubmitButton } from "@/components/admin/fields";
import { inputClass } from "@/components/admin/styles";
import { Card, PageHeader } from "@/components/admin/ui";
import { UFS } from "@/lib/br";
import { centsToInput } from "@/server/admin/forms";
import { saveShippingRates } from "@/server/admin/shipping-actions";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { shippingRates } from "@/server/db/schema";
import { ShippingErrors } from "./shipping-errors";

export const metadata: Metadata = { title: "Frete" };

export default async function AdminShippingPage() {
  await requireAdmin();
  const db = await getDb();
  const rates = await db.select().from(shippingRates);
  const byUf = new Map(rates.map((r) => [r.uf, r]));
  return (
    <>
      <PageHeader
        title="Frete por estado"
        description="O frete é calculado pelo estado do CEP de entrega. Deixe o preço vazio para não atender um estado. Informe o prazo só quando ele estiver confirmado com a transportadora — o texto aparece para o cliente."
      />
      <Card>
        <AdminForm action={saveShippingRates} label="Tabela de frete" className="grid gap-4">
          <ShippingErrors />
          <div className="overflow-x-auto border border-line">
            <table className="w-full min-w-[560px] text-sm">
              <caption className="sr-only">Frete por UF</caption>
              <thead className="bg-ink-3 text-xs uppercase tracking-wider text-mist">
                <tr>
                  <th scope="col" className="px-3 py-2 text-left">UF</th>
                  <th scope="col" className="px-3 py-2 text-left">Preço (R$)</th>
                  <th scope="col" className="px-3 py-2 text-left">Prazo exibido (opcional)</th>
                  <th scope="col" className="px-3 py-2 text-left">Ativo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {UFS.map((uf) => {
                  const r = byUf.get(uf);
                  return (
                    <tr key={uf}>
                      <th scope="row" className="px-3 py-1.5 text-left font-medium">{uf}</th>
                      <td className="px-3 py-1.5">
                        <label className="sr-only" htmlFor={`price_${uf}`}>Preço do frete para {uf}</label>
                        <input id={`price_${uf}`} name={`price_${uf}`} inputMode="decimal" defaultValue={r ? centsToInput(r.priceCents) : ""} placeholder="—" className={inputClass} />
                      </td>
                      <td className="px-3 py-1.5">
                        <label className="sr-only" htmlFor={`estimate_${uf}`}>Prazo de entrega para {uf}</label>
                        <input id={`estimate_${uf}`} name={`estimate_${uf}`} maxLength={60} defaultValue={r?.deliveryEstimate ?? ""} placeholder="Ex.: 5 a 8 dias úteis" className={inputClass} />
                      </td>
                      <td className="px-3 py-1.5">
                        <label className="sr-only" htmlFor={`active_${uf}`}>Frete ativo para {uf}</label>
                        <input id={`active_${uf}`} type="checkbox" name={`active_${uf}`} defaultChecked={r?.active ?? true} className="size-4 accent-gold" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div>
            <SubmitButton>Salvar tabela</SubmitButton>
          </div>
        </AdminForm>
      </Card>
    </>
  );
}
