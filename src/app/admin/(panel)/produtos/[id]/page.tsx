import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, count, eq } from "drizzle-orm";
import { AdminForm } from "@/components/admin/form";
import { Checkbox, FileField, SubmitButton, TextField } from "@/components/admin/fields";
import { ProductFields } from "@/components/admin/product-fields";
import { Badge, Card, Notice, PageHeader } from "@/components/admin/ui";
import { formatBRL } from "@/lib/money";
import { centsToInput } from "@/server/admin/forms";
import {
  createVariant,
  deleteProduct,
  updateProduct,
  updateProductImage,
  updateVariant,
} from "@/server/admin/product-actions";
import { imageUploadNotice } from "@/server/admin/product-images";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { categories, orderItems, productImages, products, productVariants } from "@/server/db/schema";

export const metadata: Metadata = { title: "Editar produto" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function EditProductPage({ params, searchParams }: Props) {
  const admin = await requireAdmin();
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();

  const db = await getDb();
  const [product] = await db.select().from(products).where(eq(products.id, id));
  if (!product) notFound();
  const [variants, images, cats, orderRows] = await Promise.all([
    db.select().from(productVariants).where(eq(productVariants.productId, id)).orderBy(asc(productVariants.position), asc(productVariants.id)),
    db.select().from(productImages).where(eq(productImages.productId, id)).orderBy(asc(productImages.position), asc(productImages.id)),
    db.select({ id: categories.id, name: categories.name }).from(categories).orderBy(asc(categories.position)),
    db.select({ orderCount: count() }).from(orderItems).where(eq(orderItems.productId, id)),
  ]);
  const orderCount = orderRows[0]?.orderCount ?? 0;
  const isOwner = admin.role === "owner";
  const illustrativeLeft = images.filter((i) => !i.url.startsWith("/media/")).length;
  const query = await searchParams;
  const created = query.ok === "criado";
  const uploadNotice = imageUploadNotice(query.imagem);

  return (
    <>
      <PageHeader
        title={product.name}
        description={
          <>
            <Link href="/admin/produtos" className="text-gold hover:underline">
              ← Produtos
            </Link>{" "}
            · {formatBRL(product.priceCents)} · {product.active ? "ativo" : "inativo"}
            {orderCount > 0 ? ` · presente em ${orderCount} item(ns) de pedido` : ""}
          </>
        }
      />
      {created ? <Notice>Produto criado. Agora envie as fotos e revise as variantes.</Notice> : null}

      <div className="grid gap-6">
        <Card title="Produto">
          <AdminForm action={updateProduct.bind(null, product.id)} label="Dados do produto" className="grid gap-6">
            <ProductFields product={product} categories={cats} />
            <div>
              <SubmitButton>Salvar produto</SubmitButton>
            </div>
          </AdminForm>
        </Card>

        <Card
          title="Variantes e estoque"
          description="O estoque fica na variante. Pedidos aguardando pagamento já descontaram suas unidades; elas voltam se o pedido expirar ou for cancelado."
        >
          <div className="grid gap-3">
            {variants.map((v) => (
              <AdminForm key={v.id} action={updateVariant.bind(null, v.id)} label={`Variante ${v.name}`} className="border border-line p-3">
                <div className="grid gap-3 md:grid-cols-[1.2fr_1fr_1fr_0.7fr_0.5fr_auto] md:items-end">
                  <TextField name="name" label="Nome" required maxLength={60} defaultValue={v.name} />
                  <TextField name="sku" label="SKU" required maxLength={40} defaultValue={v.sku} />
                  <TextField name="price" label="Preço próprio (R$)" inputMode="decimal" defaultValue={centsToInput(v.priceCents)} hint="Vazio = preço do produto" />
                  <TextField name="stock" label="Estoque" type="number" min={0} required defaultValue={v.stock} />
                  <TextField name="position" label="Ordem" type="number" min={0} defaultValue={v.position} />
                  <Checkbox name="active" label="Ativa" defaultChecked={v.active} />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <SubmitButton variant="secondary" name="intent" value="save">
                    Salvar variante
                  </SubmitButton>
                  {isOwner && variants.length > 1 ? (
                    <SubmitButton variant="danger" name="intent" value="delete">
                      Excluir variante
                    </SubmitButton>
                  ) : null}
                </div>
              </AdminForm>
            ))}
          </div>
          <details className="mt-4">
            <summary className="cursor-pointer text-sm text-gold">Adicionar variante</summary>
            <AdminForm action={createVariant.bind(null, product.id)} label="Nova variante" className="mt-3 grid gap-3 border border-line p-3 md:grid-cols-5 md:items-end">
              <TextField name="name" label="Nome" required maxLength={60} placeholder="Ex.: Pulseira de aço" />
              <TextField name="sku" label="SKU" required maxLength={40} />
              <TextField name="price" label="Preço próprio (R$)" inputMode="decimal" hint="Vazio = preço do produto" />
              <TextField name="stock" label="Estoque" type="number" min={0} required defaultValue={0} />
              <div>
                <SubmitButton variant="secondary">Adicionar</SubmitButton>
              </div>
            </AdminForm>
          </details>
        </Card>

        <Card
          id="imagens"
          title="Imagens"
          description="JPEG, PNG ou WebP de até 5 MB. As imagens são verificadas, convertidas para WebP (máx. 2000 px) e têm os metadados (EXIF/GPS) removidos."
        >
          {product.illustrativeImages ? (
            <p className="mb-3 text-xs text-gold">Este produto está marcado com fotos ilustrativas. Envie fotos reais para remover a marcação.</p>
          ) : illustrativeLeft > 0 ? (
            <p className="mb-3 text-xs text-gold">
              Ainda há {illustrativeLeft} imagem(ns) ilustrativa(s) neste produto. Exclua-as para que a loja mostre só fotos reais.
            </p>
          ) : null}
          {uploadNotice ? <Notice tone={uploadNotice.ok ? "success" : "danger"}>{uploadNotice.message}</Notice> : null}
          <ul className="grid gap-3">
            {images.map((img, index) => (
              <li key={img.id} className="border border-line p-3">
                <AdminForm action={updateProductImage.bind(null, img.id)} label={`Imagem ${index + 1}`} className="flex flex-wrap items-end gap-3">
                  <Image src={img.url} alt={img.alt} width={64} height={80} sizes="64px" className="h-20 w-16 object-cover" />
                  <div className="min-w-56 grow">
                    <TextField name="alt" label={`Texto alternativo da imagem ${index + 1}`} maxLength={200} defaultValue={img.alt} />
                    <p className="mt-1 text-xs text-mist">
                      {img.width}×{img.height}px · {img.url.startsWith("/media/") ? <Badge tone="success">Foto enviada</Badge> : <Badge>Ilustrativa</Badge>}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <SubmitButton variant="secondary" name="intent" value="save">
                      Salvar
                    </SubmitButton>
                    <SubmitButton variant="secondary" name="intent" value="up">
                      <span aria-hidden="true">↑</span>
                      <span className="sr-only">Mover para cima</span>
                    </SubmitButton>
                    <SubmitButton variant="secondary" name="intent" value="down">
                      <span aria-hidden="true">↓</span>
                      <span className="sr-only">Mover para baixo</span>
                    </SubmitButton>
                    {isOwner ? (
                      <SubmitButton variant="danger" name="intent" value="delete">
                        Excluir
                      </SubmitButton>
                    ) : null}
                  </div>
                </AdminForm>
              </li>
            ))}
          </ul>
          {/* Plain form to the upload route (SEC-14): works without JavaScript; the route answers
              with a 303 back here carrying ?imagem=<resultado>. */}
          <form
            method="post"
            action={`/api/admin/products/${product.id}/images`}
            encType="multipart/form-data"
            aria-label="Enviar imagem"
            className="mt-4 grid gap-3 border border-dashed border-line p-3 md:grid-cols-[1fr_1fr_auto] md:items-end"
          >
            <FileField name="file" label="Arquivo" accept="image/jpeg,image/png,image/webp" required />
            <TextField name="alt" label="Texto alternativo" required maxLength={200} placeholder="Ex.: Relógio Ébano visto de frente" />
            <div>
              <SubmitButton>Enviar</SubmitButton>
            </div>
          </form>
        </Card>

        {isOwner ? (
          <Card title="Excluir produto" description="Só é possível excluir produtos que nunca foram vendidos. Para tirar da loja, desmarque “Ativo” acima.">
            <AdminForm action={deleteProduct.bind(null, product.id)} label="Excluir produto" className="flex flex-wrap items-end gap-4">
              <Checkbox name="confirm" label="Confirmo a exclusão definitiva deste produto, variantes e imagens." required />
              <SubmitButton variant="danger">Excluir produto</SubmitButton>
            </AdminForm>
          </Card>
        ) : null}
      </div>
    </>
  );
}
