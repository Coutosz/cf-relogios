import { expect, type Page } from "@playwright/test";
import { fieldLabel } from "./controls";

/** Every page of the admin panel (all must require a session). */
export const ADMIN_ROUTES = [
  "/admin",
  "/admin/pedidos",
  "/admin/pedidos/00000000-0000-4000-8000-000000000000",
  "/admin/produtos",
  "/admin/produtos/novo",
  "/admin/produtos/1",
  "/admin/categorias",
  "/admin/categorias/1",
  "/admin/cupons",
  "/admin/cupons/novo",
  "/admin/cupons/1",
  "/admin/frete",
  "/admin/configuracoes",
  "/admin/lgpd",
  "/admin/newsletter",
  "/admin/auditoria",
];

/** Admin order status labels (src/components/admin/ui.tsx). */
export const ADMIN_STATUS = {
  pending_payment: "Aguardando pagamento",
  paid: "Pago",
  preparing: "Em preparação",
  shipped: "Enviado",
  delivered: "Entregue",
  cancelled: "Cancelado",
} as const;

export function adminLogin(page: Page) {
  return {
    goto: () => page.goto("/admin/login"),
    email: page.getByLabel("E-mail"),
    password: page.getByLabel("Senha"),
    submit: page.getByRole("button", { name: "Entrar" }),
    form: page.getByRole("form", { name: "Entrar no painel" }),
  };
}

export async function signIn(page: Page, email: string, password: string) {
  const login = adminLogin(page);
  await login.goto();
  await login.email.fill(email);
  await login.password.fill(password);
  await login.submit.click();
}

export function adminShell(page: Page) {
  return {
    nav: page.getByRole("navigation", { name: "Administração" }),
    navLink: (name: string) => page.getByRole("navigation", { name: "Administração" }).getByRole("link", { name, exact: true }),
    logout: page.getByRole("button", { name: "Sair" }),
    main: page.getByRole("main"),
  };
}

/** A form of the admin panel, by its accessible name (AdminForm `label`). */
export function adminForm(page: Page, name: string | RegExp) {
  const form = page.getByRole("form", { name });
  return {
    form,
    field: (label: string) => form.getByLabel(fieldLabel(label)),
    checkbox: (label: string | RegExp) => form.getByRole("checkbox", { name: label }),
    submit: (name: string | RegExp) => form.getByRole("button", { name }),
    /** Result message of the last submit (role status / alert). */
    message: form.getByRole("status").or(form.getByRole("alert")).first(),
  };
}

/** Opens the admin edit page of a product by its name (through the product list). */
export async function openAdminProduct(page: Page, productName: string) {
  await page.goto(`/admin/produtos?q=${encodeURIComponent(productName)}`);
  await page.getByRole("main").getByRole("link", { name: productName, exact: true }).click();
  await expect(adminForm(page, "Dados do produto").form).toBeVisible();
}

/** Stock of a product variant, read from its admin form. */
export async function adminVariantStock(page: Page, productName: string, variantName: string) {
  await openAdminProduct(page, productName);
  return Number(await adminForm(page, `Variante ${variantName}`).field("Estoque").inputValue());
}

export function adminOrderPage(page: Page) {
  const main = page.getByRole("main");
  return {
    goto: (orderId: string) => page.goto(`/admin/pedidos/${orderId}`),
    title: main.getByRole("heading", { level: 1 }),
    status: (label: string) => main.getByText(label, { exact: true }).first(),
    transition: (name: string) => adminForm(page, name),
    /** Body rows of the payment notifications table (one per applied provider event). */
    paymentEvents: main.getByRole("table", { name: "Eventos de pagamento" }).locator("tbody").getByRole("row"),
  };
}
