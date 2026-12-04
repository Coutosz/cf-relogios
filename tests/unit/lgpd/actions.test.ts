import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { resetTestDb, setupTestDb } from "../../helpers/db";
import { mockRequest } from "../../helpers/next-headers";
import { GET as unsubscribeGet } from "@/app/api/newsletter/unsubscribe/route";
import { NEWSLETTER_CONSENT_VERSION } from "@/content/consent";
import { getDb } from "@/server/db/client";
import { dataSubjectRequests, newsletterSubscribers } from "@/server/db/schema";
import { submitDataRequest, subscribeNewsletter, type FormState } from "@/server/lgpd/actions";
import { __resetRateLimits } from "@/server/security/rate-limit";

vi.mock("next/headers", () => import("../../helpers/next-headers"));

const idle: FormState = { status: "idle", message: "" };
const form = (values: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
};

beforeAll(setupTestDb);
beforeEach(async () => {
  await resetTestDb();
  __resetRateLimits();
  mockRequest.reset();
});

describe("newsletter", () => {
  it("requires explicit consent", async () => {
    const res = await subscribeNewsletter(idle, form({ email: "a@example.com" }));
    expect(res).toMatchObject({ status: "error", fieldErrors: { consent: expect.any(String) } });
    expect(await (await getDb()).select().from(newsletterSubscribers)).toHaveLength(0);
  });

  it("stores minimal data with the consent version and answers the same for repeated e-mails", async () => {
    const first = await subscribeNewsletter(idle, form({ email: " Pessoa@Example.com ", consent: "on" }));
    const second = await subscribeNewsletter(idle, form({ email: "pessoa@example.com", consent: "on" }));
    expect(first).toEqual(second);
    expect(first.status).toBe("success");
    const rows = await (await getDb()).select().from(newsletterSubscribers);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ email: "pessoa@example.com", consentVersion: NEWSLETTER_CONSENT_VERSION, unsubscribedAt: null });
    expect(rows[0]!.unsubscribeToken).toMatch(/^[A-Za-z0-9_-]{32}$/);
  });

  it("unsubscribes with the token and renews on a new opt-in", async () => {
    await subscribeNewsletter(idle, form({ email: "p@example.com", consent: "on" }));
    const db = await getDb();
    const [row] = await db.select().from(newsletterSubscribers);

    const res = await unsubscribeGet(new Request(`https://loja.example.com/api/newsletter/unsubscribe?token=${row!.unsubscribeToken}`));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-security-policy")).toContain("default-src 'none'");
    const [after] = await db.select().from(newsletterSubscribers);
    expect(after!.unsubscribedAt).not.toBeNull();

    // Unknown token: identical answer.
    const unknown = await unsubscribeGet(new Request("https://loja.example.com/api/newsletter/unsubscribe?token=naoexiste1234567890"));
    expect(await unknown.text()).toBe(await (await unsubscribeGet(new Request(`https://loja.example.com/api/newsletter/unsubscribe?token=${row!.unsubscribeToken}`))).text());

    await subscribeNewsletter(idle, form({ email: "p@example.com", consent: "on" }));
    const [renewed] = await db.select().from(newsletterSubscribers);
    expect(renewed!.unsubscribedAt).toBeNull();
    expect(renewed!.unsubscribeToken).not.toBe(row!.unsubscribeToken);
  });

  it("is rate limited per IP", async () => {
    for (let i = 0; i < 5; i++) await subscribeNewsletter(idle, form({ email: `p${i}@example.com`, consent: "on" }));
    const blocked = await subscribeNewsletter(idle, form({ email: "x@example.com", consent: "on" }));
    expect(blocked.status).toBe("error");
    mockRequest.reset("198.51.100.7");
    expect((await subscribeNewsletter(idle, form({ email: "x@example.com", consent: "on" }))).status).toBe("success");
  });
});

describe("data-subject requests", () => {
  it("validates and stores the request", async () => {
    const bad = await submitDataRequest(idle, form({ type: "hack", name: "A", email: "x", message: "curta" }));
    expect(bad).toMatchObject({
      status: "error",
      fieldErrors: { type: expect.any(String), name: expect.any(String), email: expect.any(String), message: expect.any(String) },
    });

    const ok = await submitDataRequest(
      idle,
      form({ type: "deletion", name: "Pessoa Teste", email: "pessoa@example.com", message: "Quero excluir meus dados cadastrais." }),
    );
    expect(ok.status).toBe("success");
    expect(ok.message).toMatch(/LGPD-000001/);
    const rows = await (await getDb()).select().from(dataSubjectRequests);
    expect(rows).toMatchObject([{ type: "deletion", status: "open", email: "pessoa@example.com" }]);
  });
});
