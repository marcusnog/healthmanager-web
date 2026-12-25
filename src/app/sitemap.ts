import type { MetadataRoute } from "next";
import { commercial } from "@/config/commercial";

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${commercial.siteUrl}/institucional`, changeFrequency: "monthly", priority: 1 }];
}
