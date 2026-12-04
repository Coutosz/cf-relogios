"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { AdminFormState } from "@/components/admin/form-state";
import { parseReaisToCents } from "@/lib/money";
import { audit, requireAdmin, requireOwner } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { coupons } from "@/server/db/schema";
import { checkbox, fail, field, fromZod, isUniqueViolation, ok, parseDateTimeLocal, parsePercentToBps, zOptionalInt, zOptionalMoney } from "./forms";

const idSchema = z.coerce.number().int().positive().max(2_147_483_647);

const baseSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{3,40}$/, "Use 3 a 40 letras, números, hífen ou sublinhado."),
  type: z.enum(["percent", "fixed"], { message: "Escolha o tipo." }),
  value: z.string().trim(),
  minSubtotal: zOptionalMoney("Pedido mínimo"),
  maxUses: zOptionalInt("Limite de usos", 1, 1_000_000),
  startsAt: z.string().trim(),
  endsAt: z.string().trim(),
});

type CouponValues = Omit<typeof coupons.$inferInsert, "id" | "usedCount" | "createdAt" | "updatedAt">;

function parseCoupon(fd: FormData): { values: CouponValues } | { error: AdminFormState } {
  const parsed = baseSchema.safeParse({
    code: field(fd, "code"),
    type: field(fd, "type"),
    value: field(fd, "value"),
    minSubtotal: field(fd, "minSubtotal"),
    maxUses: field(fd, "maxUses"),
    startsAt: field(fd, "startsAt"),
    endsAt: field(fd, "endsAt"),
  });
  if (!parsed.success) return { error: fromZod(parsed.error) };
  const d = parsed.data;
  const errors: Record<string, string> = {};

  let value: number | null;
  if (d.type === "percent") {
    value = parsePercentToBps(d.value);
    if (value === null || value <= 0 || value > 9_000) errors.value = "Percentual entre 0,01 e 90.";
  } else {
    value = parseReaisToCents(d.value);
    if (value === null || value <= 0) errors.value = "Valor em reais maior que zero (ex.: 50,00).";
  }
  const startsAt = d.startsAt ? parseDateTimeLocal(d.startsAt) : null;
  const endsAt = d.endsAt ? parseDateTimeLocal(d.endsAt) : null;
  if (d.startsAt && !startsAt) errors.startsAt = "Data inválida.";
  if (d.endsAt && !endsAt) errors.endsAt = "Data inválida.";
  if (startsAt && endsAt && endsAt <= startsAt) errors.endsAt = "O fim deve ser depois do início.";
  if (Object.keys(errors).length) return { error: fail("Revise os campos destacados.", errors) };

  return {
    values: {
      code: d.code,
      type: d.type,
      value: value!,
      minSubtotalCents: d.minSubtotal ?? 0,
      maxUses: d.maxUses,
      startsAt,
      endsAt,
      active: checkbox(fd, "active"),
    },
  };
}

export async function createCoupon(_prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const parsed = parseCoupon(fd);
  if ("error" in parsed) return parsed.error;
  const db = await getDb();
  let id: number;
  try {
    const [row] = await db.insert(coupons).values(parsed.values).returning({ id: coupons.id });
    id = row!.id;
  } catch (error) {
    if (isUniqueViolation(error)) return fail("Revise os campos destacados.", { code: "Já existe um cupom com este código." });
    throw error;
  }
  await audit(admin, "coupon.create", "coupon", id);
  revalidatePath("/admin/cupons");
  redirect(`/admin/cupons/${id}?ok=criado`);
}

export async function updateCoupon(couponId: number, _prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const id = idSchema.parse(couponId);
  const parsed = parseCoupon(fd);
  if ("error" in parsed) return parsed.error;
  const db = await getDb();
  try {
    const rows = await db.update(coupons).set(parsed.values).where(eq(coupons.id, id)).returning({ id: coupons.id });
    if (rows.length === 0) return fail("Cupom não encontrado.");
  } catch (error) {
    if (isUniqueViolation(error)) return fail("Revise os campos destacados.", { code: "Já existe um cupom com este código." });
    throw error;
  }
  await audit(admin, "coupon.update", "coupon", id);
  revalidatePath("/admin/cupons");
  return ok("Cupom salvo.");
}

export async function deleteCoupon(couponId: number, _prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const admin = await requireOwner();
  const id = idSchema.parse(couponId);
  if (!checkbox(fd, "confirm")) return fail("Marque a confirmação para excluir.", { confirm: "Obrigatório." });
  const db = await getDb();
  const rows = await db.delete(coupons).where(eq(coupons.id, id)).returning({ id: coupons.id });
  if (rows.length === 0) return fail("Cupom não encontrado.");
  await audit(admin, "coupon.delete", "coupon", id);
  revalidatePath("/admin/cupons");
  redirect("/admin/cupons?ok=excluido");
}
