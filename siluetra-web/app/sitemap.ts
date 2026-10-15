import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site-url";

export default function sitemap(): MetadataRoute.Sitemap {
  const url = siteUrl();
  if (!url || process.env.VERCEL_ENV !== "production") return [];
  return [{ url, changeFrequency: "monthly", priority: 1 }, { url: `${url}/privasi`, changeFrequency: "monthly", priority: .3 }];
}
