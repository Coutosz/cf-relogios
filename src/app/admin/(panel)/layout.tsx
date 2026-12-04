import Link from "next/link";
import { AdminNav } from "@/components/admin/nav";
import { buttonClass } from "@/components/admin/styles";
import { logoutAction } from "@/server/admin/auth-actions";
import { requireAdmin } from "@/server/auth/session";

/** Authenticated admin shell. Each page and action still calls requireAdmin() itself. */
export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  return (
    <div className="md:grid md:min-h-screen md:grid-cols-[14rem_1fr]">
      <aside className="border-b border-line bg-ink-2 p-4 md:border-b-0 md:border-r">
        <div className="mb-4 flex items-center justify-between md:block">
          <Link href="/admin" className="block font-serif text-lg text-ivory">
            CF Relógios <span className="block text-[10px] font-sans uppercase tracking-[0.3em] text-gold">Admin</span>
          </Link>
        </div>
        <AdminNav isOwner={admin.role === "owner"} />
        <div className="mt-6 border-t border-line pt-4 text-xs text-mist">
          <p className="truncate" title={admin.email}>
            {admin.name}
          </p>
          <p className="mb-3">{admin.role === "owner" ? "Proprietário" : "Equipe"}</p>
          <form action={logoutAction}>
            <button type="submit" className={buttonClass("secondary")}>
              Sair
            </button>
          </form>
        </div>
      </aside>
      <main id="conteudo" className="min-w-0 p-4 md:p-8">
        {children}
      </main>
    </div>
  );
}
