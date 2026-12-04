import type { MetadataRoute } from "next";
import { buildRobots } from "@/server/seo/sitemap";

// SITE_URL is read at runtime, so the same build works in any environment.
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  return buildRobots();
}
