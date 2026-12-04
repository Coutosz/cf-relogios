"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { AdminFormState } from "@/components/admin/form-state";
import { audit, requireOwner } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { storeSettings } from "@/server/db/schema";
import { checkbox, fail, field, fromZod, ok, parsePercentToBps, zInt, zOptionalInt, zOptionalMoney } from "./forms";

const schema = z.object({
  pixDiscount: z.string().trim(),
  freeShippingThreshold: zOptionalMoney("Frete grátis a partir de"),
  bestsellerMinUnits: zInt("Mínimo para “Mais vendidos”", 1, 10_000),
  orderExpirationMinutes: zInt("Expiração do pedido", 15, 4320),
  maxInstallments: zOptionalInt("Parcelas", 1, 24),
});

/** Commercial rules (owner only). Prices are recomputed from these on every quote and order. */
export async function saveSettings(_prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const admin = await requireOwner();
  const parsed = schema.safeParse({
    pixDiscount: field(fd, "pixDiscount"),
    freeShippingThreshold: field(fd, "freeShippingThreshold"),
    bestsellerMinUnits: field(fd, "bestsellerMinUnits"),
    orderExpirationMinutes: field(fd, "orderExpirationMinutes"),
    maxInstallments: field(fd, "maxInstallments"),
  });
  if (!parsed.success) return fromZod(parsed.error);
  const bps = parsePercentToBps(parsed.data.pixDiscount);
  if (bps === null || bps > 5_000) return fail("Revise os campos destacados.", { pixDiscount: "Percentual entre 0 e 50 (ex.: 10 ou 12,5)." });

  const values = {
    pixEnabled: checkbox(fd, "pixEnabled"),
    pixDiscountBps: bps,
    pixStacksWithCoupon: checkbox(fd, "pixStacksWithCoupon"),
    pixAppliesToShipping: checkbox(fd, "pixAppliesToShipping"),
    freeShippingThresholdCents: parsed.data.freeShippingThreshold,
    bestsellerMinUnits: parsed.data.bestsellerMinUnits,
    orderExpirationMinutes: parsed.data.orderExpirationMinutes,
    maxInstallments: parsed.data.maxInstallments,
  };
  const db = await getDb();
  await db.insert(storeSettings).values({ id: 1, ...values }).onConflictDoUpdate({ target: storeSettings.id, set: values });
  await audit(admin, "settings.update", "store_settings", 1);
  revalidatePath("/", "layout");
  return ok("Configurações salvas. Os novos valores já valem para carrinhos e pedidos.");
}
