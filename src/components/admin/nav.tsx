"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS: { href: string; label: string; ownerOnly?: boolean }[] = [
  { href: "/admin", label: "Painel" },
  { href: "/admin/pedidos", label: "Pedidos" },
  { href: "/admin/produtos", label: "Produtos" },
  { href: "/admin/categorias", label: "Categorias" },
  { href: "/admin/cupons", label: "Cupons" },
  { href: "/admin/frete", label: "Frete" },
  { href: "/admin/configuracoes", label: "Configurações", ownerOnly: true },
  { href: "/admin/lgpd", label: "Solicitações LGPD" },
  { href: "/admin/newsletter", label: "Newsletter" },
  { href: "/admin/auditoria", label: "Auditoria", ownerOnly: true },
];

export function AdminNav({ isOwner }: { isOwner: boolean }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Administração">
      <ul className="flex flex-row gap-1 overflow-x-auto md:flex-col">
        {ITEMS.filter((i) => isOwner || !i.ownerOnly).map((item) => {
          const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`block whitespace-nowrap px-3 py-2 text-sm transition focus-visible:outline-2 focus-visible:outline-gold ${
                  active ? "bg-ink-3 text-gold" : "text-mist hover:bg-ink-3 hover:text-ivory"
                }`}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
