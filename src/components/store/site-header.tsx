"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { HeaderClock } from "@/components/brand/clock";
import { Monogram, Wordmark } from "@/components/brand/logo";
import { SoundToggle } from "@/components/sound/sound-toggle";
import { IconButton } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { ArrowRightIcon, BagIcon, CloseIcon, MenuIcon, SearchIcon } from "@/components/ui/icons";
import { Sheet } from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { selectItemCount, useCart } from "@/lib/cart/store";
import { useMounted } from "./use-mounted";

export const NAV = [
  { href: "/relogios", label: "Relógios" },
  { href: "/colecoes", label: "Coleções" },
  { href: "/sobre", label: "Sobre" },
  { href: "/atendimento", label: "Atendimento" },
] as const;

type Category = { slug: string; name: string };

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

const navText = "text-label font-medium uppercase tracking-[0.08em] stretch-ui";

export function SiteHeader({ categories }: { categories: Category[] }) {
  const pathname = usePathname();
  // Overlays remember the route they were opened on, so they close by themselves on navigation.
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [searchFor, setSearchFor] = useState<string | null>(null);
  const menuOpen = menuFor === pathname;
  const searchOpen = searchFor === pathname;

  const closeSearch = useCallback(() => setSearchFor(null), []);
  const closeMenu = useCallback(() => setMenuFor(null), []);

  return (
    <header
      style={{ viewTransitionName: "site-header", backgroundImage: "var(--grain)", backgroundSize: "180px 180px" }}
      className="sticky top-0 z-50 border-b border-line bg-ink"
    >
      <div className="sheet-frame flex h-14 items-center gap-4 lg:h-16 lg:gap-8">
        <div className="flex min-w-0 items-center">
          <IconButton label="Abrir menu" className="-ml-3 lg:hidden" aria-expanded={menuOpen} onClick={() => setMenuFor(pathname)}>
            <MenuIcon size={22} />
          </IconButton>
          <Link href="/" aria-label="CF Relógios — início" className="group flex items-center gap-2.5 py-2">
            <Monogram decorative cut="small" className="h-7 w-7 shrink-0 text-ivory" />
            <Wordmark decorative className="h-[0.78rem] w-auto text-ivory transition-opacity group-hover:opacity-80 sm:h-[0.85rem]" />
          </Link>
        </div>

        <nav aria-label="Principal" className="hidden lg:block">
          <ul className="flex items-center gap-7">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(pathname, item.href) ? "page" : undefined}
                  className={cn(navText, "link-draw text-ivory/80 transition-colors hover:text-ivory aria-[current=page]:text-ivory")}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ml-auto flex items-center">
          <HeaderClock className="mr-4 hidden border-r border-line pr-5 md:flex lg:hidden xl:flex" />
          <SearchButton open={searchOpen} onToggle={() => setSearchFor(searchOpen ? null : pathname)} />
          <ThemeToggle />
          <CartButton />
        </div>
      </div>

      <SearchPanel open={searchOpen} onClose={closeSearch} categories={categories} />
      <MobileMenu open={menuOpen} onClose={closeMenu} pathname={pathname} categories={categories} />
    </header>
  );
}

function SearchButton({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <Link
      href="/relogios#busca"
      role="button"
      aria-expanded={open}
      aria-controls="painel-busca"
      aria-label={open ? "Fechar busca" : "Buscar relógios"}
      title="Buscar"
      onClick={(e) => {
        e.preventDefault();
        onToggle();
      }}
      className="inline-flex h-11 w-11 items-center justify-center text-ivory transition-colors hover:text-gold"
    >
      {open ? <CloseIcon size={20} /> : <SearchIcon size={20} />}
    </Link>
  );
}

function SearchPanel({ open, onClose, categories }: { open: boolean; onClose: () => void; categories: Category[] }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <div
      id="painel-busca"
      hidden={!open}
      className="absolute inset-x-0 top-full border-b border-line bg-ink"
      style={{ backgroundImage: "var(--grain)", backgroundSize: "180px 180px" }}
    >
      <div className="sheet-frame pt-8 pb-10">
        <form
          action="/relogios"
          method="get"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            const q = inputRef.current?.value.trim() ?? "";
            router.push(q ? `/relogios?q=${encodeURIComponent(q)}` : "/relogios");
          }}
          className="flex items-end gap-4 border-b border-control pb-3 focus-within:border-gold"
        >
          <label htmlFor={inputId} className="sr-only">
            Buscar relógios
          </label>
          <SearchIcon size={22} className="mb-2 shrink-0 text-mist" />
          <input
            ref={inputRef}
            id={inputId}
            name="q"
            type="search"
            autoComplete="off"
            enterKeyHint="search"
            maxLength={80}
            placeholder="Nome ou estilo"
            className="w-full min-w-0 bg-transparent font-display text-title font-medium leading-tight tracking-[-0.02em] text-ivory [font-stretch:var(--heading-stretch)] placeholder:text-mist/70 focus:outline-none sm:text-headline"
          />
          <button type="submit" className="label mb-2 inline-flex items-center gap-2 text-ivory hover:text-gold">
            Buscar <ArrowRightIcon size={16} />
          </button>
        </form>
        {categories.length ? (
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <span className="eyebrow text-mist">Coleções</span>
            {categories.map((c) => (
              <Link key={c.slug} href={`/colecoes/${c.slug}`} className="link-draw text-body text-ivory/85 hover:text-ivory">
                {c.name}
              </Link>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function CartButton() {
  const mounted = useMounted();
  const count = useCart(selectItemCount);
  const lastAddedAt = useCart((s) => s.lastAddedAt);
  const openDrawer = useCart((s) => s.openDrawer);
  const shown = mounted ? count : 0;
  return (
    <Link
      href="/carrinho"
      onClick={(e) => {
        e.preventDefault();
        openDrawer();
      }}
      aria-label={shown ? `Abrir sacola, ${shown} ${shown === 1 ? "item" : "itens"}` : "Abrir sacola"}
      title="Sacola"
      className="relative -mr-3 inline-flex h-11 w-11 items-center justify-center text-ivory transition-colors hover:text-gold"
    >
      <BagIcon size={21} />
      {shown > 0 ? (
        <span
          key={lastAddedAt}
          aria-hidden="true"
          className={cn(
            "num absolute right-0.5 top-1 inline-flex h-[1.05rem] min-w-[1.05rem] items-center justify-center bg-gold px-1 text-2xs font-semibold text-ink",
            lastAddedAt > 0 && "cart-bump",
          )}
        >
          {shown}
        </span>
      ) : null}
    </Link>
  );
}

function MobileMenu({
  open,
  onClose,
  pathname,
  categories,
}: {
  open: boolean;
  onClose: () => void;
  pathname: string;
  categories: Category[];
}) {
  return (
    <Sheet open={open} onClose={onClose} side="left" title="Menu" closeLabel="Fechar menu">
      <nav aria-label="Menu" className="flex h-full flex-col px-6 pt-4 pb-8">
        <ul className="flex flex-col border-t border-line">
          {NAV.map((item, i) => (
            <li key={item.href} className="border-b border-line">
              <Link
                href={item.href}
                aria-current={isActive(pathname, item.href) ? "page" : undefined}
                className="group grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center py-4 text-ivory aria-[current=page]:text-gold"
              >
                <span aria-hidden="true" className="num text-caption text-mist">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="caps-x text-title-md leading-none">{item.label}</span>
                <ArrowRightIcon size={18} className="text-mist transition-transform duration-[280ms] group-hover:translate-x-1 group-hover:text-gold" />
              </Link>
            </li>
          ))}
        </ul>
        {categories.length ? (
          <div className="mt-8">
            <p className="eyebrow text-mist">Coleções</p>
            <ul className="mt-4 grid grid-cols-2 gap-3">
              {categories.map((c) => (
                <li key={c.slug}>
                  <Link href={`/colecoes/${c.slug}`} className="text-body text-ivory/85 hover:text-gold">
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="mt-auto pt-10">
          <HeaderClock className="border-t border-line pt-5" />
          <div className="mt-4 flex items-center justify-between">
            <span className="eyebrow text-mist">Sons da interface</span>
            <SoundToggle />
          </div>
          <Link href="/seus-dados" className="mt-2 block text-small text-mist hover:text-ivory">
            Seus dados (LGPD)
          </Link>
        </div>
      </nav>
    </Sheet>
  );
}
