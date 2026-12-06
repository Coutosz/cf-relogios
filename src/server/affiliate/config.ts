import "server-only";
import { env } from "@/server/env";

export type AssistantConfig = {
  shopee: { appId: string; secret: string; endpoint?: string };
  dailyLimit: number;
};

/** Null while the assistant is switched off or any credential is missing: nothing is shown then. */
export function assistantConfig(): AssistantConfig | null {
  const e = env();
  if (!e.AFFILIATE_ASSISTANT) return null;
  if (!e.ANTHROPIC_API_KEY || !e.SHOPEE_AFFILIATE_APP_ID || !e.SHOPEE_AFFILIATE_SECRET) return null;
  return {
    shopee: {
      appId: e.SHOPEE_AFFILIATE_APP_ID,
      secret: e.SHOPEE_AFFILIATE_SECRET,
      endpoint: e.SHOPEE_AFFILIATE_ENDPOINT || undefined,
    },
    dailyLimit: e.AFFILIATE_ASSISTANT_DAILY_LIMIT,
  };
}

export const isAssistantEnabled = () => assistantConfig() !== null;
