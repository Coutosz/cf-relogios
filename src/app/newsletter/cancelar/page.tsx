import type { Metadata } from "next";
import Link from "next/link";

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

  return (
    <main className="grid min-h-screen place-items-center px-4 py-16 font-sans">
      <div className="w-full max-w-md border border-line bg-ink-2 p-8 text-center">
        <p className="text-xs uppercase tracking-[0.3em] text-gold">CF Relógios</p>
        {done ? (
          <>
            <h1 className="mt-4 font-serif text-3xl">Inscrição cancelada</h1>
            <p className="mt-4 text-sm leading-relaxed text-mist">
              Se o link corresponde a uma inscrição ativa, ela foi cancelada e você não receberá mais nossos e-mails de novidades.
            </p>
          </>
        ) : token ? (
          <>
            <h1 className="mt-4 font-serif text-3xl">Cancelar inscrição</h1>
            <p className="mt-4 text-sm leading-relaxed text-mist">
              Confirme abaixo para deixar de receber os e-mails de novidades e ofertas da CF Relógios.
            </p>
            <form method="post" action="/api/newsletter/unsubscribe" className="mt-8">
              <input type="hidden" name="token" value={token} />
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center bg-gold px-4 py-3 text-xs font-semibold uppercase tracking-widest text-ink transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
              >
                Cancelar inscrição
              </button>
            </form>
          </>
        ) : (
          <>
            <h1 className="mt-4 font-serif text-3xl">Link inválido</h1>
            <p className="mt-4 text-sm leading-relaxed text-mist">
              Use o link de cancelamento enviado no e-mail ou peça o cancelamento pela página “Seus dados”.
            </p>
          </>
        )}
        <p className="mt-8 text-sm">
          <Link href="/" className="text-gold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-gold">
            Voltar para a loja
          </Link>
        </p>
      </div>
    </main>
  );
}
