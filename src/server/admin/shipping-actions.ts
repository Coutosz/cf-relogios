"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import type { AdminFormState } from "@/components/admin/form-state";
import { UFS } from "@/lib/br";
import { parseReaisToCents } from "@/lib/money";
import { audit, requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { shippingRates } from "@/server/db/schema";
import { checkbox, fail, field, ok } from "./forms";

/** Saves the shipping table: one price (and optional delivery text) per state. Blank price = no delivery. */
export async function saveShippingRates(_prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const errors: Record<string, string> = {};
  const rows: { uf: string; priceCents: number | null; deliveryEstimate: string | null; active: boolean }[] = [];
  for (const uf of UFS) {
    const priceRaw = field(fd, `price_${uf}`).trim();
    const estimate = field(fd, `estimate_${uf}`).trim();
    const price = priceRaw ? parseReaisToCents(priceRaw) : null;
    if (priceRaw && (price === null || price > 10_000_00)) errors[`price_${uf}`] = "Valor inválido.";
    if (estimate.length > 60) errors[`estimate_${uf}`] = "Máximo de 60 caracteres.";
    rows.push({ uf, priceCents: price, deliveryEstimate: estimate || null, active: checkbox(fd, `active_${uf}`) });
  }
  if (Object.keys(errors).length) return fail("Revise os valores destacados.", errors);

  const db = await getDb();
  await db.transaction(async (tx) => {
    for (const r of rows) {
      if (r.priceCents === null) {
        await tx.delete(shippingRates).where(eq(shippingRates.uf, r.uf));
        continue;
      }
      await tx
        .insert(shippingRates)
        .values({ uf: r.uf, priceCents: r.priceCents, deliveryEstimate: r.deliveryEstimate, active: r.active })
        .onConflictDoUpdate({
          target: shippingRates.uf,
          set: { priceCents: r.priceCents, deliveryEstimate: r.deliveryEstimate, active: r.active },
        });
    }
  });
  await audit(admin, "shipping.update", "shipping_rates");
  revalidatePath("/", "layout");
  return ok("Tabela de frete salva.");
}
