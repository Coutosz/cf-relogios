import { describe, expect, it, vi } from "vitest";
import {
  cleanKeyword,
  decimalToCents,
  searchShopeeOffers,
  shopeeAuthorization,
  ShopeeError,
  toOffer,
} from "@/server/affiliate/shopee";

const node = (patch: Record<string, unknown> = {}) => ({
  itemId: 123,
  productName: "Relógio Digital Preto",
  priceMin: "129.9",
  priceMax: "149.9",
  imageUrl: "https://down-br.img.susercontent.com/file/abc",
  shopName: "Loja X",
  offerLink: "https://s.shopee.com.br/abc123",
  ...patch,
});

function fakeFetch(body: unknown, status = 200) {
  return vi.fn<typeof fetch>(
    async () => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }),
  );
}

describe("Shopee Affiliate Open API client", () => {
  it("signs SHA256(appId + timestamp + payload + secret) in the documented header", () => {
    expect(shopeeAuthorization("12345", "s3cr3t", '{"query":"x"}', 1_700_000_000)).toBe(
      "SHA256 Credential=12345, Timestamp=1700000000, " +
        "Signature=c090a7362df1b67e8269345d33b41cab5ffe9cef49a933e316ba062b57c9df5a",
    );
  });

  it("reduces the keyword to letters, digits, spaces and hyphens (nothing can escape the GraphQL string)", () => {
    expect(cleanKeyword('relógio "preto") { __schema }')).toBe("relógio preto schema");
    expect(cleanKeyword('a"\\b')).toBe("a b");
    expect(cleanKeyword("x".repeat(100))).toHaveLength(60);
  });

  it("converts prices to integer cents without floating-point drift", () => {
    expect(decimalToCents("129.9")).toBe(12990);
    expect(decimalToCents("0.29")).toBe(29);
    expect(decimalToCents(19.99)).toBe(1999);
    expect(decimalToCents("1.234")).toBeNull();
    expect(decimalToCents("-5")).toBeNull();
    expect(decimalToCents("0")).toBeNull();
    expect(decimalToCents(null)).toBeNull();
  });

  it("keeps only offers with an HTTPS Shopee link and a valid price", () => {
    expect(toOffer(node())).toEqual({
      source: "shopee",
      id: "123",
      name: "Relógio Digital Preto",
      priceCents: 12990,
      maxPriceCents: 14990,
      imageUrl: "https://down-br.img.susercontent.com/file/abc",
      shopName: "Loja X",
      link: "https://s.shopee.com.br/abc123",
    });
    expect(toOffer(node({ offerLink: "http://s.shopee.com.br/abc" }))).toBeNull();
    expect(toOffer(node({ offerLink: "https://shopee.com.br.evil.example/abc" }))).toBeNull();
    expect(toOffer(node({ offerLink: "javascript:alert(1)" }))).toBeNull();
    expect(toOffer(node({ priceMin: "grátis" }))).toBeNull();
    expect(toOffer(node({ productName: "" }))).toBeNull();
  });

  it("drops images from other hosts and a max price that is not higher", () => {
    const offer = toOffer(node({ imageUrl: "https://tracker.example/pixel.gif", priceMax: "129.9" }));
    expect(offer?.imageUrl).toBeNull();
    expect(offer?.maxPriceCents).toBeNull();
  });

  it("posts a signed request and returns the valid offers once each", async () => {
    const fetchImpl = fakeFetch({
      data: { productOfferV2: { nodes: [node(), node(), node({ itemId: 7, offerLink: "https://evil.example" }), { junk: true }] } },
    });
    const offers = await searchShopeeOffers({
      appId: "12345",
      secret: "s3cr3t",
      keyword: "relógio digital",
      fetchImpl,
      now: () => 1_700_000_000_000,
    });
    expect(offers.map((o) => o.id)).toEqual(["123"]);

    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(String(url)).toBe("https://open-api.affiliate.shopee.com.br/graphql");
    const body = String(init?.body);
    expect(JSON.parse(body).query).toContain('productOfferV2(keyword: "relógio digital"');
    expect(new Headers(init?.headers).get("Authorization")).toBe(shopeeAuthorization("12345", "s3cr3t", body, 1_700_000_000));
  });

  it("fails closed on HTTP errors, GraphQL errors and unexpected bodies", async () => {
    const base = { appId: "1", secret: "s", keyword: "relogio" };
    await expect(searchShopeeOffers({ ...base, fetchImpl: fakeFetch({}, 500) })).rejects.toBeInstanceOf(ShopeeError);
    await expect(
      searchShopeeOffers({ ...base, fetchImpl: fakeFetch({ errors: [{ message: "Invalid Signature" }] }) }),
    ).rejects.toBeInstanceOf(ShopeeError);
    await expect(searchShopeeOffers({ ...base, fetchImpl: fakeFetch("nope") })).rejects.toBeInstanceOf(ShopeeError);
  });

  it("does not call the API for an empty keyword", async () => {
    const fetchImpl = fakeFetch({});
    expect(await searchShopeeOffers({ appId: "1", secret: "s", keyword: '"{}"', fetchImpl })).toEqual([]);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
