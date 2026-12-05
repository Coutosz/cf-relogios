import type { Metadata, Viewport } from "next";
import { Archivo, JetBrains_Mono } from "next/font/google";
import { cookies } from "next/headers";
import { parseTheme, THEME_COOKIE } from "@/components/ui/theme";
import "./globals.css";

/*
 * Typography (self-hosted by next/font — no runtime requests to Google, CSP `font-src 'self'`):
 *  - Archivo (variable: weight + width axis "wdth" 62–125). Expanded widths (112–125) for the
 *    wordmark, display and headings; normal width (100) for reading text and interface.
 *  - JetBrains Mono for technical data: prices, references, specs, labels, the clock.
 * Both fonts: SIL Open Font License 1.1.
 */
const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  style: ["normal"],
  variable: "--font-archivo",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: "variable",
  style: ["normal"],
  variable: "--font-jetbrains",
  display: "swap",
});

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
      className={`${archivo.variable} ${mono.variable} h-full antialiased`}
      // The theme toggle updates data-theme on the client without a server round trip.
      suppressHydrationWarning
    >
      <body className="min-h-full">{children}</body>
    </html>
  );
}
