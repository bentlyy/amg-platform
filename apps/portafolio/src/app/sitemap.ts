import type { MetadataRoute } from "next";
import { SITE, publicPaths } from "@/lib/seo";
export default function sitemap(): MetadataRoute.Sitemap {
  return publicPaths.map(path => ({ url: SITE + path }));
}
