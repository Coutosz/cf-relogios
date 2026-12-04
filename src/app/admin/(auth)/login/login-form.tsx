"use client";

import { AdminForm } from "@/components/admin/form";
import { SubmitButton, TextField } from "@/components/admin/fields";
import { loginAction } from "@/server/admin/auth-actions";

export function LoginForm() {
  return (
    <AdminForm action={loginAction} label="Entrar no painel" className="grid gap-4">
      <TextField name="email" type="email" label="E-mail" autoComplete="username" required maxLength={160} />
      <TextField name="password" type="password" label="Senha" autoComplete="current-password" required maxLength={256} />
      <SubmitButton className="mt-2 w-full">Entrar</SubmitButton>
    </AdminForm>
  );
}
