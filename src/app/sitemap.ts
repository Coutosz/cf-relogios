import type { MetadataRoute } from "next";
import { buildSitemap } from "@/server/seo/sitemap";

// Built per request from the live catalog (no database access at build time).
export const dynamic = "force-dynamic";

export default function sitemap(): Promise<MetadataRoute.Sitemap> {
  return buildSitemap();
}
