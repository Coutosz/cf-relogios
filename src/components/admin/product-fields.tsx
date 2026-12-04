import { Checkbox, SelectField, TextArea, TextField } from "./fields";
import { centsToInput } from "@/server/admin/forms";
import type { products } from "@/server/db/schema";

type Product = typeof products.$inferSelect;

/** Product form fields shared by "novo" and "editar" (rendered inside an AdminForm). */
export function ProductFields({ product, categories }: { product?: Product; categories: { id: number; name: string }[] }) {
  const specsText = (product?.extraSpecs ?? []).map((s) => `${s.label}: ${s.value}`).join("\n");
  return (
    <div className="grid gap-6">
      <fieldset className="grid gap-4 md:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold uppercase tracking-wider text-ivory">Dados principais</legend>
        <TextField name="name" label="Nome" required maxLength={120} defaultValue={product?.name} />
        <TextField
          name="slug"
          label="Endereço (slug)"
          required
          maxLength={120}
          defaultValue={product?.slug}
          hint="Parte final do link do produto. Ex.: relogio-ebano. Mudar o endereço quebra links já compartilhados."
        />
        <SelectField
          name="categoryId"
          label="Categoria"
          defaultValue={product?.categoryId ? String(product.categoryId) : ""}
          options={[{ value: "", label: "Sem categoria" }, ...categories.map((c) => ({ value: String(c.id), label: c.name }))]}
        />
        <TextField
          name="price"
          label="Preço (R$)"
          required
          inputMode="decimal"
          placeholder="1.290,00"
          defaultValue={centsToInput(product?.priceCents)}
          hint="Preço cheio (cartão). O preço no PIX é calculado pelo desconto configurado."
        />
        <TextArea name="shortDescription" label="Resumo" rows={2} maxLength={300} defaultValue={product?.shortDescription} className="md:col-span-2" />
        <TextArea name="description" label="Descrição" rows={6} maxLength={5000} defaultValue={product?.description} className="md:col-span-2" />
        <div className="grid gap-3 md:col-span-2 md:grid-cols-3">
          <Checkbox name="active" label="Ativo (visível na loja)" defaultChecked={product?.active ?? true} />
          <Checkbox name="pixEligible" label="Elegível ao desconto PIX" defaultChecked={product?.pixEligible ?? true} />
          <Checkbox name="featured" label="Destaque na página inicial" defaultChecked={product?.featured ?? false} />
        </div>
      </fieldset>

      <fieldset className="grid gap-4 md:grid-cols-3">
        <legend className="mb-1 text-sm font-semibold uppercase tracking-wider text-ivory">Ficha técnica</legend>
        <p className="text-xs text-gold md:col-span-3">
          Preencha apenas com dados confirmados pelo fornecedor. Campos vazios não aparecem na loja — nunca estime
          medidas, mecanismo, resistência à água ou garantia.
        </p>
        <TextField name="movement" label="Mecanismo" maxLength={120} defaultValue={product?.movement} />
        <TextField name="caseMaterial" label="Material da caixa" maxLength={120} defaultValue={product?.caseMaterial} />
        <TextField name="strapMaterial" label="Pulseira" maxLength={120} defaultValue={product?.strapMaterial} />
        <TextField name="caseDiameterMm" label="Diâmetro (mm)" type="number" min={1} max={200} defaultValue={product?.caseDiameterMm} />
        <TextField name="caseThicknessMm" label="Espessura (mm)" type="number" min={1} max={100} defaultValue={product?.caseThicknessMm} />
        <TextField name="weightGrams" label="Peso (g)" type="number" min={1} max={5000} defaultValue={product?.weightGrams} />
        <TextField name="waterResistance" label="Resistência à água" maxLength={120} defaultValue={product?.waterResistance} />
        <TextField name="crystal" label="Vidro" maxLength={120} defaultValue={product?.crystal} />
        <TextField name="warranty" label="Garantia" maxLength={200} defaultValue={product?.warranty} />
        <TextArea
          name="extraSpecs"
          label="Outras especificações"
          rows={3}
          defaultValue={specsText}
          className="md:col-span-3"
          hint="Uma por linha, no formato “Rótulo: valor”. Máximo de 15."
        />
      </fieldset>

      <fieldset className="grid gap-4 md:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold uppercase tracking-wider text-ivory">SEO</legend>
        <TextField name="seoTitle" label="Título para buscadores" maxLength={120} defaultValue={product?.seoTitle} hint="Opcional. Até ~60 caracteres aparecem no Google." />
        <TextArea name="seoDescription" label="Descrição para buscadores" rows={2} maxLength={300} defaultValue={product?.seoDescription} hint="Opcional. Até ~155 caracteres." />
      </fieldset>
    </div>
  );
}
