import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdmin } from "@/server/auth/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function AdminLoginPage() {
  if (await getAdmin()) redirect("/admin");
  return (
    <main className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-sm border border-line bg-ink-2 p-8">
        <p className="text-xs uppercase tracking-[0.3em] text-gold">CF Relógios</p>
        <h1 className="mt-2 font-serif text-2xl">Painel administrativo</h1>
        <p className="mb-6 mt-1 text-sm text-mist">Acesso restrito à equipe da loja.</p>
        <LoginForm />
      </div>
    </main>
  );
}
