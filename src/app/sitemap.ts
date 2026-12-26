import type { MetadataRoute } from "next";
import { commercial } from "@/config/commercial";

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${commercial.siteUrl}/institucional`, changeFrequency: "monthly", priority: 1 }, { url: `${commercial.siteUrl}/privacidade`, changeFrequency: "yearly", priority: 0.3 }, { url: `${commercial.siteUrl}/termos`, changeFrequency: "yearly", priority: 0.3 }];
}
