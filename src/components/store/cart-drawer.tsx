"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Sheet } from "@/components/ui/sheet";
import { selectItemCount, useCart } from "@/lib/cart/store";
import { CartView } from "./cart-view";
import { useMounted } from "./use-mounted";

/** Global cart drawer (mounted once in the store layout; opened by the header and add-to-cart). */
export function CartDrawer() {
  const open = useCart((s) => s.drawerOpen);
  const close = useCart((s) => s.closeDrawer);
  const count = useCart(selectItemCount);
  const mounted = useMounted();
  const pathname = usePathname();
  const lastPath = useRef(pathname);

  // Close when the route changes (e.g. a link inside the drawer was followed).
  useEffect(() => {
    if (lastPath.current !== pathname) {
      lastPath.current = pathname;
      useCart.getState().closeDrawer();
    }
  }, [pathname]);

  return (
    <Sheet
      open={mounted && open}
      onClose={close}
      title="Sacola"
      closeLabel="Fechar sacola"
      headerExtra={
        mounted && count > 0 ? (
          <span className="tabular text-[0.8125rem] text-mist">
            {count} {count === 1 ? "item" : "itens"}
          </span>
        ) : null
      }
    >
      {mounted && open ? <CartView variant="drawer" onNavigate={close} /> : null}
    </Sheet>
  );
}
