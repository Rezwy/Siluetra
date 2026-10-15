import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  const url = siteUrl();
  const publicSite = process.env.VERCEL_ENV === "production" && Boolean(url);
  return { rules: publicSite ? { userAgent: "*", allow: "/", disallow: "/api/" } : { userAgent: "*", disallow: "/" }, ...(publicSite ? { sitemap: `${url}/sitemap.xml` } : {}) };
}
