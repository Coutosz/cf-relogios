import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { parseTheme, THEME_COOKIE } from "@/components/ui/theme";
import { fontVariables } from "./fonts";
import "./globals.css";

const siteUrl = process.env.SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "CF Relógios — Relógios on-line",
    template: "%s · CF Relógios",
  },
  description:
    "Loja on-line de relógios. Preço no PIX e no cartão lado a lado, frete calculado pelo CEP e pagamento no ambiente do provedor.",
  applicationName: "CF Relógios",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "CF Relógios",
  },
  twitter: { card: "summary_large_image" },
  formatDetection: { telephone: false, address: false, email: false },
};

/** The browser chrome follows the visitor's choice (cookie) or, without one, the system theme. */
export async function generateViewport(): Promise<Viewport> {
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  if (theme) {
    return { themeColor: theme === "light" ? "#f3f0e9" : "#0b0b0b", colorScheme: theme };
  }
  return {
    themeColor: [
      { media: "(prefers-color-scheme: light)", color: "#f3f0e9" },
      { media: "(prefers-color-scheme: dark)", color: "#0b0b0b" },
    ],
    colorScheme: "dark light",
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // No cookie → no data-theme: the CSS follows prefers-color-scheme. No inline script, no flash.
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <html
      lang="pt-BR"
      data-theme={theme ?? undefined}
      className={`${fontVariables} h-full antialiased`}
      // The theme toggle updates data-theme on the client without a server round trip.
      suppressHydrationWarning
    >
      <body className="min-h-full">{children}</body>
    </html>
  );
}
