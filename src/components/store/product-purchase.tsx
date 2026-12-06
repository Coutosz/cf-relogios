"use client";

import { useEffect, useId, useState } from "react";
import { playSound } from "@/components/sound/store";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { BagIcon, CheckIcon } from "@/components/ui/icons";
import { PriceBlock } from "@/components/ui/price";
import { toast } from "@/components/ui/toast";
import { useCart } from "@/lib/cart/store";
import { MAX_QTY_PER_ITEM } from "@/lib/cart/types";
import type { ProductVariantDTO } from "@/server/catalog/types";
import { useMounted } from "./use-mounted";

type Props = {
  name: string;
  variants: ProductVariantDTO[];
  pixEligible: boolean;
  pixDiscountBps: number;
  maxInstallments: number | null;
  /** One-line PIX rule from the store settings. */
  pixRule?: string | null;
};

/** Price, variant selector, stock state and the add-to-cart action of the product page. */
export function ProductPurchase({ name, variants, pixEligible, pixDiscountBps, maxInstallments, pixRule }: Props) {
  const firstAvailable = variants.find((v) => v.stock > 0) ?? variants[0];
  const [selectedId, setSelectedId] = useState(firstAvailable?.id ?? 0);
  const [added, setAdded] = useState(0);
  const mounted = useMounted();
  const add = useCart((s) => s.add);
  const openDrawer = useCart((s) => s.openDrawer);
  const inCart = useCart((s) => s.entries.find((e) => e.variantId === selectedId)?.quantity ?? 0);
  const groupId = useId();

  const variant = variants.find((v) => v.id === selectedId) ?? firstAvailable;

  useEffect(() => {
    if (!added) return;
    const t = setTimeout(() => setAdded(0), 2200);
    return () => clearTimeout(t);
  }, [added]);

  if (!variant) {
    return <p className="text-mist">Este produto está indisponível no momento.</p>;
  }

  const limit = Math.min(variant.stock, MAX_QTY_PER_ITEM);
  const out = variant.stock <= 0;
  const reachedLimit = mounted && !out && inCart >= limit;
  const showSelector = variants.length > 1;

  const onAdd = () => {
    if (out || reachedLimit) return;
    add(variant.id, 1);
    setAdded(Date.now());
    playSound("add");
    toast("Adicionado à sacola", { description: showSelector ? `${name} · ${variant.name}` : name, tone: "success" });
    openDrawer();
  };

  return (
    <div className="flex flex-col gap-8">
      <PriceBlock
        priceCents={variant.priceCents}
        pixPriceCents={variant.pixPriceCents}
        pixEligible={pixEligible}
        pixDiscountBps={pixDiscountBps}
        maxInstallments={maxInstallments}
        pixRule={pixRule}
        size="page"
      />

      {showSelector ? (
        <fieldset>
          <legend id={groupId} className="label text-mist">
            Opção <span className="ml-2 font-body normal-case tracking-normal text-ivory">{variant.name}</span>
          </legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {variants.map((v) => {
              const vOut = v.stock <= 0;
              const checked = v.id === variant.id;
              return (
                <label
                  key={v.id}
                  className={cn(
                    "relative inline-flex min-h-11 cursor-pointer items-center border px-4 py-2 text-small transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-gold",
                    checked ? "border-ivory bg-ivory text-ink" : "border-line-strong text-ivory/85 hover:border-ivory",
                    vOut && "text-mist line-through decoration-mist/60",
                  )}
                >
                  <input
                    type="radio"
                    name={`variante-${groupId}`}
                    value={v.id}
                    checked={checked}
                    onChange={() => setSelectedId(v.id)}
                    className="sr-only"
                  />
                  {v.name}
                  {vOut ? <span className="sr-only"> (esgotado)</span> : null}
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      <div className="flex flex-col gap-3">
        <StockLine stock={variant.stock} />
        <Button
          type="button"
          size="lg"
          variant={out ? "secondary" : "primary"}
          block
          onClick={onAdd}
          disabled={out || reachedLimit}
          aria-describedby={reachedLimit ? `${groupId}-limit` : undefined}
          icon={added ? <CheckIcon size={18} /> : <BagIcon size={18} />}
          className="h-14"
        >
          {out ? "Esgotado" : added ? "Adicionado à sacola" : "Adicionar à sacola"}
        </Button>
        {reachedLimit ? (
          <p id={`${groupId}-limit`} className="text-meta text-mist">
            Você já tem na sacola a quantidade máxima disponível desta opção.
          </p>
        ) : null}
      </div>
    </div>
  );
}

/** Stock as a plain fact (the real count, no urgency wording). */
function StockLine({ stock }: { stock: number }) {
  if (stock <= 0) {
    return (
      <p className="label flex items-center gap-2 text-mist">
        <span aria-hidden="true" className="h-1.5 w-1.5 bg-mist" /> Esgotado no momento
      </p>
    );
  }
  return (
    <p className="label flex items-center gap-2 text-ivory/90">
      <span aria-hidden="true" className="h-1.5 w-1.5 bg-success" />
      <span>
        Em estoque · <span className="num">{String(stock).padStart(2, "0")}</span> {stock === 1 ? "unidade" : "unidades"}
      </span>
    </p>
  );
}
