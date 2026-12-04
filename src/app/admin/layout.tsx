import type { Metadata } from "next";

/** Admin area: never indexed, never cached (see also src/proxy.ts and robots.ts). */
export const metadata: Metadata = {
  title: { default: "Administração", template: "%s · Admin CF Relógios" },
  robots: { index: false, follow: false, nocache: true },
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-ink font-sans text-ivory">{children}</div>;
}
