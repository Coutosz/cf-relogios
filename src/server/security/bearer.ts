import "server-only";
import { timingSafeEqual } from "node:crypto";
import { sha256 } from "./crypto";

/**
 * Timing-safe check of `Authorization: Bearer <secret>`. Both sides are hashed first so
 * the comparison takes the same time whatever the length of the presented value.
 */
export function hasBearerSecret(request: Request, secret: string | undefined): boolean {
  if (!secret) return false;
  const header = request.headers.get("authorization") ?? "";
  const presented = header.startsWith("Bearer ") ? header.slice(7) : "";
  const a = Buffer.from(sha256(presented), "hex");
  const b = Buffer.from(sha256(secret), "hex");
  return timingSafeEqual(a, b) && presented.length > 0;
}
