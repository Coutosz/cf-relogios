import type { Metadata } from "next";

/** Admin area: never indexed, never cached (see also src/proxy.ts and robots.ts). */
export const metadata: Metadata = {
  title: { default: "Administração", template: "%s · Admin CF Relógios" },
  robots: { index: false, follow: false, nocache: true },
};

/**
 * The panel keeps the dark theme whatever the storefront preference (`cf_theme`) is: its
 * screens were designed and contrast-checked on dark only. `data-theme="dark"` re-resolves the
 * colour tokens for this subtree (see globals.css).
 */
export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-theme="dark" className="min-h-screen bg-ink font-sans text-ivory">
      {children}
    </div>
  );
}
