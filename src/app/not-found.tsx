import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Wordmark } from "@/components/brand/logo";
import { NotFoundView } from "@/components/store/not-found-view";

export const metadata: Metadata = { title: "Página não encontrada" };

/** Root 404 (URLs that match no route). Rendered per request so the CSP nonce applies. */
export default async function RootNotFound() {
  await connection();
  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex h-16 items-center justify-center border-b border-line">
        <Link href="/" aria-label="CF Relógios — início">
          <Wordmark decorative className="h-[0.9rem] w-auto text-ivory" />
        </Link>
      </header>
      <main className="flex flex-1 items-center">
        <NotFoundView />
      </main>
    </div>
  );
}
