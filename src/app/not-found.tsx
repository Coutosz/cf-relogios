import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Monogram, Wordmark } from "@/components/brand/logo";
import { NotFoundView } from "@/components/store/not-found-view";

export const metadata: Metadata = { title: "Página não encontrada" };

/** Root 404 (URLs that match no route). Rendered per request so the CSP nonce applies. */
export default async function RootNotFound() {
  await connection();
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b border-line">
        <div className="sheet-frame flex h-16 items-center">
          <Link href="/" aria-label="CF Relógios — início" className="flex items-center gap-2.5 text-ivory">
            <Monogram cut="small" decorative className="h-7 w-7" />
            <Wordmark decorative className="h-[0.92rem] w-auto" />
          </Link>
        </div>
      </header>
      <main className="flex flex-1 items-center">
        <NotFoundView />
      </main>
    </div>
  );
}
