import Link from "next/link";
import { ViewTransition, type ReactNode } from "react";
import { buttonClasses } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, CloseIcon, FilterIcon, SearchIcon } from "@/components/ui/icons";
import type { ProductCard } from "@/server/catalog/types";
import {
  activeFilterCount,
  catalogHref,
  PRICE_RANGES,
  SORT_OPTIONS,
  type CatalogParams,
} from "./catalog-params";
import { ProductGrid } from "./product-card";

type Category = { slug: string; name: string };

type CatalogViewProps = {
  basePath: string;
  params: CatalogParams;
  result: { items: ProductCard[]; total: number; page: number; pageCount: number };
  categories: Category[];
  /** Set on collection pages: the category is part of the path, not a filter. */
  fixedCategory?: string;
  header: ReactNode;
  /** Page size used by the query (keeps the card numbering continuous across pages). */
  pageSize?: number;
  /** Rendered under "Nenhum relógio encontrado" (the Shopee assistant, when it is on). */
  emptyExtra?: ReactNode;
};

const floating = "border border-line-strong bg-ink-2 shadow-[0_28px_60px_-30px_rgb(0_0_0/0.55)]";
const pad = (n: number) => String(n).padStart(2, "0");

export function CatalogView({
  basePath,
  params,
  result,
  categories,
  fixedCategory,
  header,
  pageSize = 12,
  emptyExtra,
}: CatalogViewProps) {
  const href = (patch: Partial<CatalogParams>) => catalogHref(basePath, params, patch);
  const showCategories = !fixedCategory && categories.length > 0;
  const activeCount = activeFilterCount(params, showCategories);
  const currentSort = SORT_OPTIONS.find((o) => o.value === params.ordem) ?? SORT_OPTIONS[0]!;
  const stateKey = catalogHref(basePath, params, { pagina: params.pagina });

  let group = 0;
  const filters = (
    <div className="flex flex-col gap-9">
      {showCategories ? (
        <FilterGroup index={pad(++group)} title="Coleção">
          <FilterLink href={href({ colecao: "" })} active={!params.colecao}>
            Todas
          </FilterLink>
          {categories.map((c) => (
            <FilterLink key={c.slug} href={href({ colecao: c.slug })} active={params.colecao === c.slug}>
              {c.name}
            </FilterLink>
          ))}
        </FilterGroup>
      ) : null}
      <FilterGroup index={pad(++group)} title="Preço">
        <FilterLink href={href({ preco: "" })} active={!params.preco}>
          Qualquer preço
        </FilterLink>
        {PRICE_RANGES.map((r) => (
          <FilterLink key={r.value} href={href({ preco: r.value })} active={params.preco === r.value}>
            {r.label}
          </FilterLink>
        ))}
      </FilterGroup>
      <FilterGroup index={pad(++group)} title="Disponibilidade">
        <FilterLink href={href({ estoque: !params.estoque })} active={params.estoque} kind="check">
          Somente em estoque
        </FilterLink>
      </FilterGroup>
    </div>
  );

  return (
    <div className="sheet-frame">
      {header}

      <div className="mt-10 flex flex-col gap-2 border-y border-line-strong py-2 md:flex-row md:items-center md:justify-between md:gap-6">
        <form action={basePath} method="get" role="search" className="flex min-w-0 flex-1 items-center gap-3 md:max-w-md">
          <label htmlFor="busca" className="sr-only">
            Buscar relógios
          </label>
          <SearchIcon size={18} className="shrink-0 text-mist" />
          <input
            id="busca"
            name="q"
            type="search"
            defaultValue={params.q}
            key={params.q}
            maxLength={80}
            placeholder="Nome ou estilo"
            enterKeyHint="search"
            className="h-11 min-w-0 flex-1 bg-transparent text-body text-ivory placeholder:text-mist/80 focus:outline-none"
          />
          {params.colecao && !fixedCategory ? <input type="hidden" name="colecao" value={params.colecao} /> : null}
          {params.preco ? <input type="hidden" name="preco" value={params.preco} /> : null}
          {params.estoque ? <input type="hidden" name="estoque" value="1" /> : null}
          {params.ordem !== "relevancia" ? <input type="hidden" name="ordem" value={params.ordem} /> : null}
          <button type="submit" className="label h-11 px-2 text-ivory hover:text-gold">
            Buscar
          </button>
        </form>

        <div className="flex items-center justify-between gap-4 border-t border-line pt-1 md:justify-end md:border-0 md:pt-0">
          <details key={`f-${stateKey}`} className="group/f relative lg:hidden">
            <summary className="label flex h-11 cursor-pointer list-none items-center gap-2 text-ivory [&::-webkit-details-marker]:hidden">
              <FilterIcon size={17} />
              Filtros{activeCount ? ` (${activeCount})` : ""}
              <ChevronDownIcon size={14} className="transition-transform group-open/f:rotate-180" />
            </summary>
            <div className={cn("absolute left-0 top-full z-30 mt-2 w-[min(20rem,calc(100vw-2.5rem))] p-6", floating)}>{filters}</div>
          </details>

          <details key={`s-${stateKey}`} className="group/s relative">
            <summary className="label flex h-11 cursor-pointer list-none items-center gap-2 text-ivory [&::-webkit-details-marker]:hidden">
              <span className="text-mist">Ordenar:</span> {currentSort.label}
              <ChevronDownIcon size={14} className="transition-transform group-open/s:rotate-180" />
            </summary>
            <ul className={cn("absolute right-0 top-full z-30 mt-2 w-60 py-2", floating)}>
              {SORT_OPTIONS.map((o, i) => (
                <li key={o.value}>
                  <Link
                    href={href({ ordem: o.value })}
                    aria-current={o.value === params.ordem ? "true" : undefined}
                    className="flex h-11 items-center gap-3 px-4 text-body text-ivory/85 hover:bg-ink-3 hover:text-ivory aria-[current=true]:text-gold"
                  >
                    <span aria-hidden="true" className="num text-tiny text-mist">
                      {pad(i + 1)}
                    </span>
                    {o.label}
                    {o.value === params.ordem ? <span className="sr-only">(selecionado)</span> : null}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        </div>
      </div>

      <div className="mt-8 grid gap-10 lg:mt-10 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-12">
        <aside aria-label="Filtros" className="hidden lg:block">
          <div className="sticky top-24">{filters}</div>
        </aside>

        <section aria-labelledby="resultado" className="min-w-0">
          <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3">
            <p id="resultado" className="eyebrow text-mist" aria-live="polite">
              {result.total === 0 ? (
                "Nenhum relógio encontrado"
              ) : (
                <>
                  <span className="text-ivory">{pad(result.total)}</span> {result.total === 1 ? "relógio" : "relógios"}
                </>
              )}
              {params.q ? (
                <>
                  {" "}
                  para <span className="text-ivory normal-case">“{params.q}”</span>
                </>
              ) : null}
            </p>
            <ActiveChips basePath={basePath} params={params} categories={showCategories ? categories : []} />
          </div>

          <ViewTransition key={stateKey} enter="grid-swap" exit="grid-swap" default="none">
            <div>
              {result.items.length ? (
                <ProductGrid
                  products={result.items}
                  eagerCount={4}
                  headingLevel="h2"
                  layout="sidebar"
                  startIndex={(result.page - 1) * pageSize}
                />
              ) : (
                <>
                  <EmptyState basePath={basePath} hasFilters={activeCount > 0 || Boolean(params.q)} />
                  {emptyExtra}
                </>
              )}
            </div>
          </ViewTransition>

          {result.pageCount > 1 ? (
            <Pagination href={(n) => href({ pagina: n })} page={result.page} pageCount={result.pageCount} />
          ) : null}
        </section>
      </div>
    </div>
  );
}

function FilterGroup({ index, title, children }: { index: string; title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="eyebrow flex gap-2 border-b border-line pb-3 text-mist">
        <span aria-hidden="true" className="text-gold">
          {index}
        </span>
        {title}
      </h2>
      <ul className="mt-3 flex flex-col">{children}</ul>
    </div>
  );
}

function FilterLink({
  href,
  active,
  children,
  kind = "radio",
}: {
  href: string;
  active: boolean;
  children: ReactNode;
  kind?: "radio" | "check";
}) {
  return (
    <li>
      <Link
        href={href}
        scroll={false}
        aria-current={active ? "true" : undefined}
        className="group/l flex min-h-10 items-center gap-3 text-body text-ivory/80 transition-colors hover:text-ivory aria-[current=true]:text-ivory"
      >
        <span
          aria-hidden="true"
          className={cn(
            "relative inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center border transition-colors",
            kind === "radio" ? "rounded-full" : "",
            active ? "border-gold" : "border-control group-hover/l:border-ivory",
          )}
        >
          <span
            className={cn(
              "bg-gold transition-transform duration-[220ms] ease-luxe",
              kind === "radio" ? "h-1.5 w-1.5 rounded-full" : "h-2 w-2",
              active ? "scale-100" : "scale-0",
            )}
          />
        </span>
        <span className="transition-transform duration-[220ms] ease-precise group-hover/l:translate-x-0.5">{children}</span>
        {active ? <span className="sr-only">(selecionado)</span> : null}
      </Link>
    </li>
  );
}

function ActiveChips({ basePath, params, categories }: { basePath: string; params: CatalogParams; categories: Category[] }) {
  const chips: { label: string; href: string }[] = [];
  const cat = categories.find((c) => c.slug === params.colecao);
  if (cat) chips.push({ label: cat.name, href: catalogHref(basePath, params, { colecao: "" }) });
  const range = PRICE_RANGES.find((r) => r.value === params.preco);
  if (range) chips.push({ label: range.label, href: catalogHref(basePath, params, { preco: "" }) });
  if (params.estoque) chips.push({ label: "Em estoque", href: catalogHref(basePath, params, { estoque: false }) });
  if (params.q) chips.push({ label: `Busca: ${params.q}`, href: catalogHref(basePath, params, { q: "" }) });
  if (!chips.length) return null;
  return (
    <ul className="flex flex-wrap items-center gap-2">
      {chips.map((c) => (
        <li key={c.label}>
          <Link
            href={c.href}
            scroll={false}
            className="inline-flex h-8 items-center gap-2 border border-line-strong px-3 text-meta text-ivory/90 transition-colors hover:border-gold hover:text-ivory"
          >
            {c.label}
            <CloseIcon size={12} aria-hidden="true" />
            <span className="sr-only">(remover filtro)</span>
          </Link>
        </li>
      ))}
      {chips.length > 1 ? (
        <li>
          <Link href={basePath} scroll={false} className="label link-draw ml-1 text-mist hover:text-ivory">
            Limpar tudo
          </Link>
        </li>
      ) : null}
    </ul>
  );
}

function EmptyState({ basePath, hasFilters }: { basePath: string; hasFilters: boolean }) {
  return (
    <div className="flex flex-col items-start border-t border-line-strong py-16">
      <p className="eyebrow text-gold">00 resultados</p>
      <p className="caps-x mt-5 text-display-sm text-ivory">Nenhum relógio encontrado</p>
      <p className="mt-3 max-w-sm text-body text-mist">
        {hasFilters ? "Ajuste os filtros ou veja o catálogo completo." : "Ainda não há relógios publicados nesta seção."}
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        {hasFilters ? (
          <Link href={basePath} className={buttonClasses({ variant: "secondary" })}>
            Limpar filtros
          </Link>
        ) : null}
        <Link href="/relogios" className={buttonClasses({ variant: hasFilters ? "ghost" : "secondary" })}>
          Ver todos os relógios
        </Link>
      </div>
    </div>
  );
}

function Pagination({ href, page, pageCount }: { href: (n: number) => string; page: number; pageCount: number }) {
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1).filter(
    (n) => n === 1 || n === pageCount || Math.abs(n - page) <= 1,
  );
  const withGaps: (number | "gap")[] = [];
  pages.forEach((n, i) => {
    if (i > 0 && n - pages[i - 1]! > 1) withGaps.push("gap");
    withGaps.push(n);
  });
  const cell = "num inline-flex h-11 min-w-11 items-center justify-center px-3 text-small transition-colors";
  return (
    <nav aria-label="Paginação" className="mt-12 flex items-center justify-between gap-1 border-t border-line-strong pt-6">
      {page > 1 ? (
        <Link href={href(page - 1)} className={cn(cell, "text-ivory hover:text-gold")} aria-label="Página anterior">
          <ChevronLeftIcon size={16} />
        </Link>
      ) : (
        <span className={cn(cell, "text-mist/40")} aria-hidden="true">
          <ChevronLeftIcon size={16} />
        </span>
      )}
      <ul className="flex items-center gap-1">
        {withGaps.map((n, i) =>
          n === "gap" ? (
            <li key={`gap-${i}`} className={cn(cell, "text-mist")} aria-hidden="true">
              …
            </li>
          ) : (
            <li key={n}>
              <Link
                href={href(n)}
                aria-current={n === page ? "page" : undefined}
                aria-label={`Página ${n}`}
                className={cn(
                  cell,
                  "text-ivory/80 hover:text-ivory aria-[current=page]:border-t aria-[current=page]:border-gold aria-[current=page]:text-gold",
                )}
              >
                {n}
              </Link>
            </li>
          ),
        )}
      </ul>
      {page < pageCount ? (
        <Link href={href(page + 1)} className={cn(cell, "text-ivory hover:text-gold")} aria-label="Próxima página">
          <ChevronRightIcon size={16} />
        </Link>
      ) : (
        <span className={cn(cell, "text-mist/40")} aria-hidden="true">
          <ChevronRightIcon size={16} />
        </span>
      )}
    </nav>
  );
}
