import "server-only";
import { z } from "zod";

/**
 * Server-side environment, validated once at first use.
 * Never import this file from client components — `server-only` enforces it.
 */
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  /** Public origin of the store, e.g. https://www.cfrelogios.com.br (no trailing slash). */
  SITE_URL: z.url().default("http://localhost:3000"),
  /** postgres://… in production. Empty = embedded PGlite in PGLITE_DIR (local only). */
  DATABASE_URL: z.string().optional(),
  PGLITE_DIR: z.string().default(".data/pglite"),
  /** Shows the "demonstração" notice while catalog, prices and shipping are placeholders. */
  DEMO_MODE: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
  /** "mercadopago" in production; "fake" is a test double allowed only outside production. */
  PAYMENT_PROVIDER: z.enum(["mercadopago", "fake", "none"]).default("none"),
  MERCADOPAGO_ACCESS_TOKEN: z.string().optional(),
  MERCADOPAGO_WEBHOOK_SECRET: z.string().optional(),
  /**
   * Forces sandbox mode (sandbox_init_point + "teste" labels). Sandbox is also inferred
   * when the access token starts with "TEST-" (legacy test credentials).
   */
  MERCADOPAGO_SANDBOX: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  /** Protects the cron endpoint that expires unpaid orders. */
  CRON_SECRET: z.string().min(24).optional(),
  UPLOAD_DIR: z.string().default(".data/uploads"),
  /**
   * How many reverse proxies you control sit in front of the app (they APPEND to
   * X-Forwarded-For). The client IP used for rate limiting is the entry this many positions
   * from the right; everything to its left can be forged by the client. 1 = platform edge or
   * a single reverse proxy (Vercel, Render, nginx); 2 = e.g. Cloudflare in front of one of those.
   */
  TRUSTED_PROXY_HOPS: z.coerce.number().int().min(1).max(5).default(1),
  /**
   * "Não achou? A gente procura na Shopee." Off unless "true" AND the keys below are set
   * (docs/afiliados.md). ANTHROPIC_API_KEY is read by the Anthropic SDK itself.
   */
  AFFILIATE_ASSISTANT: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  ANTHROPIC_API_KEY: z.string().optional(),
  SHOPEE_AFFILIATE_APP_ID: z.string().optional(),
  SHOPEE_AFFILIATE_SECRET: z.string().optional(),
  /** Only if Shopee gives you another GraphQL address (default: the Brazilian endpoint). */
  SHOPEE_AFFILIATE_ENDPOINT: z.union([z.url(), z.literal("")]).optional(),
  /** Searches per day for the whole store (protects the AI bill). */
  AFFILIATE_ASSISTANT_DAILY_LIMIT: z.coerce.number().int().min(1).max(10_000).default(200),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

export function env(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    // Print only the variable names, never their values.
    const names = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Variáveis de ambiente inválidas: ${names}`);
  }
  const value = parsed.data;
  if (value.NODE_ENV === "production") {
    if (!value.DATABASE_URL) throw new Error("DATABASE_URL é obrigatória em produção.");
    if (value.PAYMENT_PROVIDER === "fake") {
      throw new Error("PAYMENT_PROVIDER=fake não é permitido em produção.");
    }
    // Mercado Pago only notifies and redirects to a public HTTPS origin: without it, paid
    // orders would never be confirmed and customers would be sent back to localhost.
    if (value.PAYMENT_PROVIDER === "mercadopago" && !isPublicHttpsOrigin(value.SITE_URL)) {
      throw new Error("SITE_URL precisa ser a origem HTTPS pública da loja em produção.");
    }
  }
  cached = value;
  return value;
}

export const isProduction = () => env().NODE_ENV === "production";

function isPublicHttpsOrigin(siteUrl: string): boolean {
  try {
    const url = new URL(siteUrl);
    const host = url.hostname;
    return (
      url.protocol === "https:" &&
      host !== "localhost" &&
      !host.endsWith(".localhost") &&
      host !== "127.0.0.1" &&
      host !== "[::1]"
    );
  } catch {
    return false;
  }
}

/** Test helper: forget the cached environment so the next `env()` call re-reads process.env. */
export function __resetEnvCache() {
  cached = undefined;
}
