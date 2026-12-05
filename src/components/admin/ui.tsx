import Link from "next/link";
import type { ReactNode } from "react";
import { buttonClass } from "./styles";

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
      <div>
        <h1 className="font-serif text-2xl text-ivory">{title}</h1>
        {description ? <p className="mt-1 max-w-3xl text-sm text-mist">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}

export function Card({
  id,
  title,
  description,
  children,
  className = "",
}: {
  id?: string;
  title?: string;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    // min-w-0: as a grid item, a card must not grow to fit a wide table (the table scrolls inside).
    <section id={id} className={`min-w-0 border border-line bg-ink-2 p-5 ${className}`} aria-label={title}>
      {title ? <h2 className="mb-1 text-sm font-semibold uppercase tracking-wider text-ivory">{title}</h2> : null}
      {description ? <p className="mb-4 text-xs text-mist">{description}</p> : title ? <div className="mb-4" /> : null}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="border border-line bg-ink-2 p-4">
      <p className="text-xs uppercase tracking-wider text-mist">{label}</p>
      <p className="mt-2 font-serif text-2xl text-ivory">{value}</p>
      {hint ? <p className="mt-1 text-xs text-mist">{hint}</p> : null}
    </div>
  );
}

const tones = {
  neutral: "border-line text-mist",
  gold: "border-gold/60 text-gold",
  success: "border-success/60 text-success",
  danger: "border-danger/60 text-danger",
} as const;

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: keyof typeof tones }) {
  return <span className={`inline-block border px-2 py-0.5 text-[11px] uppercase tracking-wider ${tones[tone]}`}>{children}</span>;
}

export const ORDER_STATUS_LABEL: Record<string, string> = {
  pending_payment: "Aguardando pagamento",
  paid: "Pago",
  preparing: "Em preparação",
  shipped: "Enviado",
  delivered: "Entregue",
  cancelled: "Cancelado",
  expired: "Expirado",
  refunded: "Estornado",
};

export function OrderStatusBadge({ status }: { status: string }) {
  const tone =
    status === "paid" || status === "preparing" || status === "shipped" || status === "delivered"
      ? "success"
      : status === "pending_payment"
        ? "gold"
        : status === "refunded"
          ? "danger"
          : "neutral";
  return <Badge tone={tone}>{ORDER_STATUS_LABEL[status] ?? status}</Badge>;
}

/** Flash message driven by a query string flag (works without JavaScript). */
export function Notice({ tone = "success", children }: { tone?: "success" | "danger" | "gold"; children: ReactNode }) {
  const cls = tone === "danger" ? "border-danger/60 text-danger" : tone === "gold" ? "border-gold/60 text-gold" : "border-success/60 text-success";
  return (
    <p role="status" className={`mb-4 border px-3 py-2 text-sm ${cls}`}>
      {children}
    </p>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="border border-dashed border-line px-4 py-8 text-center text-sm text-mist">{children}</p>;
}

export function Table({ caption, head, children }: { caption: string; head: ReactNode; children: ReactNode }) {
  return (
    // relative: absolutely positioned content (sr-only labels) must be clipped by this scroller too.
    <div className="relative overflow-x-auto border border-line">
      <table className="w-full min-w-[640px] border-collapse text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-ink-3 text-xs uppercase tracking-wider text-mist">{head}</thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

export function Th({ children, className = "" }: { children?: ReactNode; className?: string }) {
  return (
    <th scope="col" className={`px-3 py-2 font-medium ${className}`}>
      {children}
    </th>
  );
}

export function Td({ children, className = "" }: { children?: ReactNode; className?: string }) {
  return <td className={`px-3 py-2 align-top ${className}`}>{children}</td>;
}

export function ButtonLink({ href, children, variant = "secondary" }: { href: string; children: ReactNode; variant?: "primary" | "secondary" }) {
  return (
    <Link href={href} className={buttonClass(variant)}>
      {children}
    </Link>
  );
}

export function Pagination({ page, pageCount, makeHref }: { page: number; pageCount: number; makeHref: (page: number) => string }) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Paginação" className="mt-4 flex items-center justify-between text-sm text-mist">
      {page > 1 ? (
        <Link href={makeHref(page - 1)} className="text-gold hover:underline">
          ← Anterior
        </Link>
      ) : (
        <span />
      )}
      <span>
        Página {page} de {pageCount}
      </span>
      {page < pageCount ? (
        <Link href={makeHref(page + 1)} className="text-gold hover:underline">
          Próxima →
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

export function DescriptionList({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[minmax(8rem,auto)_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">
      {items.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-mist">{k}</dt>
          <dd className="break-words text-ivory">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
