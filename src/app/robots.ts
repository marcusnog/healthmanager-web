import type { MetadataRoute } from "next";
import { commercial } from "@/config/commercial";

// Portal e cadastro usam noindex na própria página, que o buscador precisa poder ler.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/backend/" },
    sitemap: `${commercial.siteUrl}/sitemap.xml`,
  };
}
