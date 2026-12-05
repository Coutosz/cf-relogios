import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { resetTestDb, setupTestDb } from "../../helpers/db";
import { listProducts } from "@/server/catalog/queries";
import { __FOLD_ALPHABETS, foldText } from "@/server/catalog/text-search";
import { getDb } from "@/server/db/client";
import { products, storeSettings } from "@/server/db/schema";

beforeAll(setupTestDb);
beforeEach(async () => {
  await resetTestDb();
  const db = await getDb();
  await db.insert(storeSettings).values({ id: 1 }).onConflictDoNothing();
  await db.insert(products).values(
    [
      ["ebano", "Ébano", "Mostrador negro e pulseira de couro preta."],
      ["atlantico", "Atlântico", "Mostrador azul e luneta graduada."],
      ["ambar", "Âmbar", "Caixa em tom dourado."],
      ["basalto", "Basalto", "Pulseira de borracha."],
      ["meia-noite", "Meia-Noite", "Caixa em tom rosé."],
      ["zeta", "Zeta 100%", "Nome com caractere curinga."],
    ].map(([slug, name, shortDescription]) => ({ slug: slug!, name: name!, shortDescription: shortDescription!, priceCents: 100_000 })),
  );
});

const names = async (q: string) => (await listProducts({ q, pageSize: 48 })).items.map((p) => p.name);

describe("catalog search and A–Z sort ignore accents (QA: busca 'ebano' não achava 'Ébano')", () => {
  it("finds products typed without accents, in any case, and without the hyphen", async () => {
    expect(await names("ebano")).toEqual(["Ébano"]);
    expect(await names("ATLANTICO")).toEqual(["Atlântico"]);
    expect(await names("âmbar")).toEqual(["Âmbar"]);
    expect(await names("meia noite")).toEqual(["Meia-Noite"]);
    expect(await names("Meia-Noite")).toEqual(["Meia-Noite"]);
    expect(await names("tom rose")).toEqual(["Meia-Noite"]); // short description too
  });

  it("keeps LIKE wildcards literal", async () => {
    expect(await names("%")).toEqual(["Zeta 100%"]);
    expect(await names("_")).toEqual([]);
    expect(await names("\\")).toEqual([]);
  });

  it("sorts by name in Portuguese alphabetical order (accented initials are not pushed to the end)", async () => {
    const { items } = await listProducts({ sort: "name", pageSize: 48 });
    expect(items.map((p) => p.name)).toEqual(["Âmbar", "Atlântico", "Basalto", "Ébano", "Meia-Noite", "Zeta 100%"]);
  });

  it("folds the same way in SQL and in JavaScript", () => {
    const { ACCENTED, PLAIN } = __FOLD_ALPHABETS;
    expect(PLAIN).toHaveLength(ACCENTED.length);
    expect(foldText(ACCENTED)).toBe(PLAIN);
  });
});
