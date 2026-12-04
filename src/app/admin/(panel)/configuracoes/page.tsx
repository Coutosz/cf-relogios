import type { Metadata } from "next";
import { AdminForm } from "@/components/admin/form";
import { Checkbox, SubmitButton, TextField } from "@/components/admin/fields";
import { Card, PageHeader } from "@/components/admin/ui";
import { bpsToInput, centsToInput } from "@/server/admin/forms";
import { saveSettings } from "@/server/admin/settings-actions";
import { requireOwner } from "@/server/auth/session";
import { paymentAvailability } from "@/server/payments";
import { getStoreSettings } from "@/server/settings";

export const metadata: Metadata = { title: "Configurações" };

export default async function AdminSettingsPage() {
  await requireOwner();
  const s = await getStoreSettings();
  const payment = paymentAvailability();
  return (
    <>
      <PageHeader title="Configurações comerciais" description="Valem imediatamente para carrinhos, checkout e novos pedidos. Pedidos já criados mantêm as regras com que foram feitos." />
      <div className="grid gap-6">
        <Card title="Pagamento online">
          <p className="text-sm text-mist">
            Provedor: <strong className="text-ivory">{payment.provider === "mercadopago" ? "Mercado Pago" : payment.provider === "fake" ? "Dublê de testes (sem cobrança)" : "nenhum"}</strong>
            {" · "}
            {payment.available ? (payment.sandbox ? "ativo em modo de teste (sandbox)" : "ativo") : "indisponível — o checkout informa que o pagamento online não está ativo"}.
            {" "}A configuração fica nas variáveis de ambiente do servidor (veja docs/pagamentos.md).
          </p>
        </Card>
        <Card>
          <AdminForm action={saveSettings} label="Configurações comerciais" className="grid gap-6">
            <fieldset className="grid gap-4 md:grid-cols-2">
              <legend className="mb-2 text-sm font-semibold uppercase tracking-wider">Desconto PIX</legend>
              <Checkbox name="pixEnabled" label="Oferecer desconto no PIX" defaultChecked={s.pixEnabled} className="md:col-span-2" />
              <TextField name="pixDiscount" label="Desconto PIX (%)" required inputMode="decimal" defaultValue={bpsToInput(s.pixDiscountBps)} hint="Aplicado uma vez sobre os produtos elegíveis. Ex.: 10" />
              <div className="grid content-start gap-3">
                <Checkbox name="pixStacksWithCoupon" label="Somar com cupons" defaultChecked={s.pixStacksWithCoupon} hint="Desligado: o cliente recebe o maior desconto (PIX ou cupom)." />
                <Checkbox name="pixAppliesToShipping" label="Aplicar também sobre o frete" defaultChecked={s.pixAppliesToShipping} hint="Desligado: o desconto vale só para os produtos." />
              </div>
            </fieldset>
            <fieldset className="grid gap-4 md:grid-cols-2">
              <legend className="mb-2 text-sm font-semibold uppercase tracking-wider">Frete, vitrine e pedidos</legend>
              <TextField name="freeShippingThreshold" label="Frete grátis a partir de (R$)" inputMode="decimal" defaultValue={centsToInput(s.freeShippingThresholdCents)} hint="Subtotal dos produtos. Vazio = sem frete grátis." />
              <TextField name="bestsellerMinUnits" label="Mínimo de unidades pagas para “Mais vendidos”" type="number" min={1} required defaultValue={s.bestsellerMinUnits} hint="A seção só aparece com vendas reais acima deste mínimo." />
              <TextField name="orderExpirationMinutes" label="Expiração de pedidos não pagos (minutos)" type="number" min={15} max={4320} required defaultValue={s.orderExpirationMinutes} hint="Depois disso o pedido expira e o estoque volta. 15 a 4320." />
              <TextField name="maxInstallments" label="Máximo de parcelas no cartão" type="number" min={1} max={24} defaultValue={s.maxInstallments} hint="Vazio = não anunciar parcelamento (checkout em 1x). Juros e condições seguem o Mercado Pago." />
            </fieldset>
            <div>
              <SubmitButton>Salvar configurações</SubmitButton>
            </div>
          </AdminForm>
        </Card>
      </div>
    </>
  );
}
