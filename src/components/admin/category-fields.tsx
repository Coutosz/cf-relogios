import { Checkbox, TextArea, TextField } from "./fields";
import type { categories } from "@/server/db/schema";

export function CategoryFields({ category }: { category?: typeof categories.$inferSelect }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <TextField name="name" label="Nome" required maxLength={60} defaultValue={category?.name} />
      <TextField name="slug" label="Endereço (slug)" required maxLength={120} defaultValue={category?.slug} hint="Ex.: classicos" />
      <TextArea name="description" label="Descrição" rows={2} maxLength={400} defaultValue={category?.description} className="md:col-span-2" />
      <TextField
        name="coverImage"
        label="Imagem de capa (opcional)"
        maxLength={300}
        defaultValue={category?.coverImage}
        hint="Caminho de uma imagem já enviada, ex.: /media/products/arquivo.webp"
      />
      <TextField name="position" label="Ordem" type="number" min={0} max={1000} defaultValue={category?.position ?? 0} />
      <Checkbox name="active" label="Ativa (visível na loja)" defaultChecked={category?.active ?? true} />
    </div>
  );
}
