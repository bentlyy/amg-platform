import type { MetadataRoute } from "next";
import { SITE } from "@/lib/seo";
export default function robots(): MetadataRoute.Robots {
  // Private routes require auth and emit X-Robots-Tag; allow crawling so search
  // engines can see that directive. robots.txt is not a security boundary.
  return { rules: { userAgent: "*", allow: "/" }, sitemap: SITE + "/sitemap.xml" };
}
