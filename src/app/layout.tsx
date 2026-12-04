import type { Metadata, Viewport } from "next";
import { Bodoni_Moda, Instrument_Sans } from "next/font/google";
import "./globals.css";

/*
 * Typography (self-hosted by next/font — no runtime requests to Google):
 *  - Bodoni Moda: high-contrast display serif with an optical-size axis, so headlines get
 *    hairline contrast while small serif text stays sturdy.
 *  - Instrument Sans: precise, contemporary sans for navigation, commerce and body copy.
 */
const display = Bodoni_Moda({
  subsets: ["latin"],
  axes: ["opsz"],
  style: ["normal", "italic"],
  variable: "--font-display",
  display: "swap",
});

const text = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-text",
  display: "swap",
});

const siteUrl = process.env.SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "CF Relógios — Relógios com presença",
    template: "%s · CF Relógios",
  },
  description:
    "Relógios selecionados pela CF Relógios. Compra online com pagamento no ambiente seguro do provedor e desconto no PIX.",
  applicationName: "CF Relógios",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "CF Relógios",
  },
  twitter: { card: "summary_large_image" },
  formatDetection: { telephone: false, address: false, email: false },
};

export const viewport: Viewport = {
  themeColor: "#0b0b0b",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${display.variable} ${text.variable} h-full antialiased`}>
      <body className="min-h-full bg-ink text-ivory">{children}</body>
    </html>
  );
}
