"use client";

import { useAdminForm } from "@/components/admin/form";

/** Lists per-state validation errors of the shipping table (inputs are plain, compact cells). */
export function ShippingErrors() {
  const { state } = useAdminForm();
  const errors = Object.entries(state.fieldErrors ?? {});
  if (errors.length === 0) return null;
  return (
    <ul className="border border-danger/60 px-3 py-2 text-sm text-danger">
      {errors.map(([key, message]) => (
        <li key={key}>
          {key.split("_")[1]} — {message}
        </li>
      ))}
    </ul>
  );
}
