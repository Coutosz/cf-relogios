import type { Metadata } from "next";
import Link from "next/link";
import { Monogram, Wordmark } from "@/components/brand/logo";
import { buttonClasses } from "@/components/ui/button";

/**
 * Newsletter unsubscribe confirmation (SEC-11). Opening the link from an e-mail lands here and
 * changes nothing; only the button below (POST /api/newsletter/unsubscribe) cancels. Works
 * without JavaScript. The page never says whether the token exists.
 */
export const metadata: Metadata = {
  title: "Cancelar inscrição na newsletter",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const TOKEN_RE = /^[A-Za-z0-9_-]{16,64}$/;

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function CancelNewsletterPage({ searchParams }: Props) {
  const params = await searchParams;
  const done = params.concluido === "1";
  const token = typeof params.token === "string" && TOKEN_RE.test(params.token) ? params.token : null;

  const [title, text] = done
    ? [
        "Inscrição cancelada",
        "Se o link corresponde a uma inscrição ativa, ela foi cancelada e você não receberá mais nossos e-mails de novidades.",
      ]
    : token
      ? ["Cancelar inscrição", "Confirme abaixo para deixar de receber os e-mails de novidades e ofertas da CF Relógios."]
      : ["Link inválido", "Use o link de cancelamento enviado no e-mail ou peça o cancelamento pela página “Seus dados”."];

  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b border-line">
        <div className="sheet-frame flex h-16 items-center">
          <Link href="/" aria-label="CF Relógios — início" className="flex items-center gap-2.5 text-ivory">
            <Monogram cut="small" decorative className="h-7 w-7" />
            <Wordmark decorative className="h-[0.85rem] w-auto" />
          </Link>
        </div>
      </header>
      <main className="sheet-frame flex flex-1 items-center">
        <div className="max-w-xl py-16">
          <p className="eyebrow flex gap-2 text-mist">
            <span className="text-gold">Newsletter</span>
            <span aria-hidden="true">—</span>
            <span>Cancelamento</span>
          </p>
          <h1 className="caps-x mt-5 text-display-md text-ivory">{title}</h1>
          <p className="mt-5 text-[1.0625rem] leading-relaxed text-mist">{text}</p>
          {!done && token ? (
            <form method="post" action="/api/newsletter/unsubscribe" className="mt-9">
              <input type="hidden" name="token" value={token} />
              <button type="submit" className={buttonClasses({ variant: "primary" })}>
                Cancelar inscrição
              </button>
            </form>
          ) : null}
          <p className="mt-9 border-t border-line pt-5 text-[0.875rem]">
            <Link href="/" className="link-underline text-ivory hover:text-gold">
              Voltar para a loja
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
