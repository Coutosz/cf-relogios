import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { CouponFields } from "@/components/admin/coupon-fields";
import { AdminForm } from "@/components/admin/form";
import { Checkbox, SubmitButton } from "@/components/admin/fields";
import { Card, Notice, PageHeader } from "@/components/admin/ui";
import { deleteCoupon, updateCoupon } from "@/server/admin/coupon-actions";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { coupons } from "@/server/db/schema";

export const metadata: Metadata = { title: "Editar cupom" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function EditCouponPage({ params, searchParams }: Props) {
  const admin = await requireAdmin();
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();
  const db = await getDb();
  const [coupon] = await db.select().from(coupons).where(eq(coupons.id, id));
  if (!coupon) notFound();
  const created = (await searchParams).ok === "criado";
  return (
    <>
      <PageHeader
        title={`Cupom ${coupon.code}`}
        description={
          <>
            <Link href="/admin/cupons" className="text-gold hover:underline">
              ← Cupons
            </Link>{" "}
            · usado {coupon.usedCount} vez(es)
          </>
        }
      />
      {created ? <Notice>Cupom criado.</Notice> : null}
      <div className="grid gap-6">
        <Card>
          <AdminForm action={updateCoupon.bind(null, coupon.id)} label="Dados do cupom" className="grid gap-4">
            <CouponFields coupon={coupon} />
            <div>
              <SubmitButton>Salvar cupom</SubmitButton>
            </div>
          </AdminForm>
        </Card>
        {admin.role === "owner" ? (
          <Card title="Excluir cupom" description="Pedidos já feitos guardam o código e o desconto aplicado; nada muda neles.">
            <AdminForm action={deleteCoupon.bind(null, coupon.id)} label="Excluir cupom" className="flex flex-wrap items-end gap-4">
              <Checkbox name="confirm" label="Confirmo a exclusão deste cupom." required />
              <SubmitButton variant="danger">Excluir</SubmitButton>
            </AdminForm>
          </Card>
        ) : null}
      </div>
    </>
  );
}
