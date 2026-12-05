import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { z } from "@/lib/zod";
import { cartEntriesSchema } from "@/lib/cart/types";

describe("Zod in browser code runs without eval (QA D8: CSP violation on every page)", () => {
  it("is configured jitless before the shared schemas are created", () => {
    expect(z.config().jitless).toBe(true);
    expect(cartEntriesSchema.safeParse([{ variantId: 1, quantity: 1 }]).success).toBe(true);
  });

  it("is imported from @/lib/zod by the shared schemas", () => {
    for (const file of ["src/lib/cart/types.ts", "src/lib/checkout/schema.ts"]) {
      expect(readFileSync(file, "utf8")).not.toMatch(/from "zod"/);
    }
  });
});
