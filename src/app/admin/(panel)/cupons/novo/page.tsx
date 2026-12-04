import type { Metadata } from "next";
import { CouponFields } from "@/components/admin/coupon-fields";
import { AdminForm } from "@/components/admin/form";
import { SubmitButton } from "@/components/admin/fields";
import { Card, PageHeader } from "@/components/admin/ui";
import { createCoupon } from "@/server/admin/coupon-actions";
import { requireAdmin } from "@/server/auth/session";

export const metadata: Metadata = { title: "Novo cupom" };

export default async function NewCouponPage() {
  await requireAdmin();
  return (
    <>
      <PageHeader title="Novo cupom" />
      <Card>
        <AdminForm action={createCoupon} label="Novo cupom" className="grid gap-4">
          <CouponFields />
          <div>
            <SubmitButton>Criar cupom</SubmitButton>
          </div>
        </AdminForm>
      </Card>
    </>
  );
}
