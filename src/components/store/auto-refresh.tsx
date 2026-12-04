"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * While a payment is pending, re-fetches the server view periodically so the page reflects the
 * provider's confirmation (webhook) without a manual reload. Stops after `maxTries`.
 */
export function AutoRefresh({ everyMs = 8000, maxTries = 15 }: { everyMs?: number; maxTries?: number }) {
  const router = useRouter();
  useEffect(() => {
    let tries = 0;
    const id = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      tries += 1;
      router.refresh();
      if (tries >= maxTries) clearInterval(id);
    }, everyMs);
    return () => clearInterval(id);
  }, [router, everyMs, maxTries]);
  return null;
}
