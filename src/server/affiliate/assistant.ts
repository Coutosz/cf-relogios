import "server-only";
import type { AffiliateOffer, AssistantState } from "./types";

/*
 * "Não achou? A gente procura na Shopee." — a fixed workflow, not an open-ended agent:
 *
 *   1. Claude reads what the shopper typed and returns a marketplace search (terms + budget),
 *      or says it is not a watch request;
 *   2. the server searches Shopee's Affiliate Open API with those terms and applies the budget;
 *   3. Claude keeps only the results that are a watch matching the request (ids only).
 *
 * Everything shown comes from Shopee's data (name, price, photo, shop): the model never writes
 * product text, so it cannot invent features, prices or reviews. The steps are injected so the
 * flow can be tested without network calls.
 */

export const MAX_TEXT = 300;
export const MAX_RESULTS = 6;

export type Interpretation = {
  isWatchRequest: boolean;
  searchTerms: string;
  minPriceCents: number | null;
  maxPriceCents: number | null;
  /** What will be searched, in plain Portuguese, for the shopper to check. */
  summary: string;
};

export type Candidate = { id: string; title: string; priceCents: number };

export type AssistantSteps = {
  interpret: (text: string) => Promise<Interpretation>;
  search: (terms: string) => Promise<AffiliateOffer[]>;
  pick: (request: string, candidates: Candidate[]) => Promise<string[]>;
};

export const ASSISTANT_ERROR = "Não deu para procurar agora. Tente de novo em instantes.";

export function withinBudget(offer: AffiliateOffer, min: number | null, max: number | null): boolean {
  if (min !== null && offer.priceCents < min) return false;
  if (max !== null && offer.priceCents > max) return false;
  return true;
}

/** Collapses whitespace and cuts at MAX_TEXT characters. */
export const normalizeRequest = (raw: string) => raw.replace(/\s+/g, " ").trim().slice(0, MAX_TEXT);
export const TOO_SHORT = "Conte em poucas palavras o relógio que você procura.";

export async function runAssistant(rawText: string, steps: AssistantSteps): Promise<AssistantState> {
  const text = normalizeRequest(rawText);
  if (text.length < 3) return { status: "error", text, message: TOO_SHORT };

  try {
    const plan = await steps.interpret(text);
    if (!plan.isWatchRequest || !plan.searchTerms) {
      return { status: "error", text, message: "Aqui só procuramos relógios. Descreva o modelo que você quer." };
    }

    const found = (await steps.search(plan.searchTerms)).filter((o) =>
      withinBudget(o, plan.minPriceCents, plan.maxPriceCents),
    );
    if (found.length === 0) return { status: "done", text, summary: plan.summary, offers: [] };

    const byId = new Map(found.map((o) => [o.id, o]));
    const picked = await steps.pick(
      text,
      found.map((o) => ({ id: o.id, title: o.name, priceCents: o.priceCents })),
    );
    // Only ids that were offered, once each, in the order chosen.
    const offers = [...new Set(picked)]
      .map((id) => byId.get(id))
      .filter((o): o is AffiliateOffer => Boolean(o))
      .slice(0, MAX_RESULTS);
    return { status: "done", text, summary: plan.summary, offers };
  } catch (error) {
    // Never log what the shopper typed: only which step failed and why.
    console.error("[assistente] falha:", error instanceof Error ? error.name + ": " + error.message : "desconhecida");
    return { status: "error", text, message: ASSISTANT_ERROR };
  }
}
