import type { NextConfig } from "next";

/**
 * Static security headers. The Content-Security-Policy is set per request in
 * `src/proxy.ts`, because it carries a fresh nonce for every page render.
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Permissions-Policy",
    // No "interest-cohort": FLoC was retired and Chrome warns about the unknown feature on every page.
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(process.env.NODE_ENV === "production"
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]
    : []),
];

const nextConfig: NextConfig = {
  // Lets two dev servers run side by side during development (e.g. NEXT_DIST_DIR=.next-fs).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  reactStrictMode: true,
  // Native / WASM packages that must be loaded from node_modules at runtime.
  serverExternalPackages: ["@electric-sql/pglite", "@node-rs/argon2", "sharp"],
  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1280, 1600, 1920],
    imageSizes: [96, 160, 256, 384, 512],
    // Next 16 serves only listed qualities (others are coerced to the nearest): the home hero uses 82
    // and the zoomed product photo 90. Keep in sync with every `quality` prop (tests/unit/config).
    qualities: [75, 82, 90],
    localPatterns: [{ pathname: "/products/**" }, { pathname: "/brand/**" }, { pathname: "/media/**" }],
    // Shopee product photos in the "procura na Shopee" assistant, served through our own origin
    // (no CSP change, and the shopper's browser never calls Shopee's CDN). Keep in sync with
    // isShopeeImageHost() in src/server/affiliate/shopee.ts.
    remotePatterns: [
      { protocol: "https", hostname: "**.susercontent.com" },
      { protocol: "https", hostname: "cf.shopee.com.br" },
    ],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
