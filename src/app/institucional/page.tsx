import type { Metadata } from "next";
import { commercial } from "@/config/commercial";
import { InstitutionalPage } from "./institutional-page";

const title = "HealthManager | Sistema de Gestão para Clínicas e Consultórios";
const description = "Organize sua clínica com agenda digital, prontuário eletrônico e gestão financeira em uma única plataforma. Conheça o HealthManager.";
const url = `${commercial.siteUrl}/institucional`;
const image = { url: "/institucional/compartilhamento.jpg", width: 1200, height: 630, alt: "Agenda semanal do HealthManager" };

export const metadata: Metadata = {
  metadataBase: new URL(commercial.siteUrl),
  title,
  description,
  alternates: { canonical: url },
  robots: { index: true, follow: true },
  openGraph: { type: "website", locale: "pt_BR", siteName: "HealthManager", title, description, url, images: [image] },
  twitter: { card: "summary_large_image", title, description, images: [image] },
};

// Sem preço: os valores ainda são ilustrativos e não devem aparecer como oferta nos buscadores.
const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": `${commercial.siteUrl}/#organization`, name: "HealthManager", url },
    {
      "@type": "SoftwareApplication",
      name: "HealthManager",
      url,
      description,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      inLanguage: "pt-BR",
      publisher: { "@id": `${commercial.siteUrl}/#organization` },
    },
  ],
};

export default function Page() {
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}/>
    <InstitutionalPage/>
  </>;
}
