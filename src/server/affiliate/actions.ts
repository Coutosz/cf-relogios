"use server";

import { rateLimit, rateLimitByIp } from "@/server/security/rate-limit";
import { normalizeRequest, runAssistant, TOO_SHORT } from "./assistant";
import { interpretRequest, pickMatches } from "./claude";
import { assistantConfig } from "./config";
import { searchShopeeOffers } from "./shopee";
import type { AssistantState } from "./types";

/**
 * Field: `pedido` (what the shopper typed, up to 300 characters). Nothing is stored or logged:
 * the text only goes to Claude (to understand it) and the search terms to Shopee.
 */
export async function askAssistant(_prev: AssistantState, formData: FormData): Promise<AssistantState> {
  const raw = formData.get("pedido");
  const text = normalizeRequest(typeof raw === "string" ? raw : "");

  const config = assistantConfig();
  if (!config) return { status: "error", text, message: "A busca fora da loja está desligada no momento." };
  if (text.length < 3) return { status: "error", text, message: TOO_SHORT };

  // Each search costs two model calls: limit per visitor and for the whole store per day.
  const perIp = await rateLimitByIp("assistant", 6, 10 * 60_000);
  if (!perIp.ok) return { status: "error", text, message: "Muitas buscas seguidas. Tente de novo em alguns minutos." };
  if (!rateLimit("assistant:store", config.dailyLimit, 24 * 60 * 60_000).ok) {
    return { status: "error", text, message: "A busca fora da loja atingiu o limite de hoje. Volte amanhã." };
  }

  return runAssistant(text, {
    interpret: (t) => interpretRequest(t),
    search: (terms) => searchShopeeOffers({ ...config.shopee, keyword: terms, limit: 20 }),
    pick: (request, candidates) => pickMatches(request, candidates),
  });
}
