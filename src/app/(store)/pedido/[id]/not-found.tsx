import { PageTransition } from "@/components/store/page-transition";
import { ButtonLink } from "@/components/ui/button";

/** Order link with a wrong id or token: HTTP 404, same private headers as the order page. */
export default function OrderNotFound() {
  return (
    <PageTransition>
      <div className="sheet-frame">
        <div className="max-w-2xl pt-8 lg:pt-14">
          <p className="eyebrow flex gap-2 text-mist">
            <span className="text-gold">Pedido</span>
            <span aria-hidden="true">—</span>
            <span>Link inválido</span>
          </p>
          <h1 className="caps-x mt-5 text-display-md text-ivory">
            <span className="enter-mask">
              <span className="enter-type">Pedido não encontrado</span>
            </span>
          </h1>
          <p className="enter-fade mt-5 text-lede leading-relaxed text-mist">
            Confira se o link está completo, igual ao que você recebeu ao finalizar a compra. Se continuar sem abrir, fale
            com o atendimento e informe o número do pedido.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <ButtonLink href="/atendimento" variant="secondary">
              Falar com o atendimento
            </ButtonLink>
            <ButtonLink href="/relogios" variant="ghost">
              Ver relógios
            </ButtonLink>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
