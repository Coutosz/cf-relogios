import { Checkbox, SelectField, TextField } from "./fields";
import { bpsToInput, centsToInput, toDateTimeLocal } from "@/server/admin/forms";
import type { coupons } from "@/server/db/schema";

export function CouponFields({ coupon }: { coupon?: typeof coupons.$inferSelect }) {
  const value = coupon ? (coupon.type === "percent" ? bpsToInput(coupon.value) : centsToInput(coupon.value)) : "";
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <TextField name="code" label="Código" required maxLength={40} defaultValue={coupon?.code} hint="Será salvo em maiúsculas. Ex.: BEMVINDO10" />
      <SelectField
        name="type"
        label="Tipo"
        required
        defaultValue={coupon?.type ?? "percent"}
        options={[
          { value: "percent", label: "Percentual (%) sobre os produtos" },
          { value: "fixed", label: "Valor fixo (R$)" },
        ]}
      />
      <TextField name="value" label="Valor" required inputMode="decimal" defaultValue={value} hint="Percentual: 10 ou 12,5 · Valor fixo: 50,00" />
      <TextField name="minSubtotal" label="Pedido mínimo (R$)" inputMode="decimal" defaultValue={coupon?.minSubtotalCents ? centsToInput(coupon.minSubtotalCents) : ""} hint="Subtotal dos produtos. Vazio = sem mínimo." />
      <TextField name="maxUses" label="Limite de usos" type="number" min={1} defaultValue={coupon?.maxUses} hint="Vazio = ilimitado. Pedidos expirados ou cancelados devolvem o uso." />
      <div />
      <TextField name="startsAt" label="Início (horário de Brasília)" type="datetime-local" defaultValue={toDateTimeLocal(coupon?.startsAt)} />
      <TextField name="endsAt" label="Fim (horário de Brasília)" type="datetime-local" defaultValue={toDateTimeLocal(coupon?.endsAt)} />
      <Checkbox name="active" label="Ativo" defaultChecked={coupon?.active ?? true} className="md:col-span-2" />
      <p className="text-xs text-mist md:col-span-2">
        Por padrão o cupom não se soma ao desconto PIX: o cliente recebe o maior dos dois (ajustável em Configurações).
      </p>
    </div>
  );
}
