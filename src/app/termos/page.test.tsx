import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { InstitutionalPage } from "../institucional/institutional-page";
import { privacyController } from "../privacidade/privacy-controller";
import sitemap from "../sitemap";
import TermsPage from "./page";
import { terms } from "./terms";

describe("termos de uso", () => {
  it("identifica a empresa e informa teste, cobrança e reembolso", () => {
    const { container } = render(<TermsPage/>);
    expect(screen.getByRole("heading", { level: 1, name: "Termos de Uso" })).toBeInTheDocument();
    expect(container).toHaveTextContent(privacyController.legalName);
    expect(container).toHaveTextContent(terms.updatedAt);
    expect(container).toHaveTextContent(`${terms.trialDays} dias grátis, com cartão obrigatório`);
    expect(container).toHaveTextContent(`em até ${terms.refundDays} dias após a primeira cobrança`);
  });

  it("leva aos planos e à política de privacidade", () => {
    render(<TermsPage/>);
    expect(screen.getByRole("link", { name: "página de planos" })).toHaveAttribute("href", "/institucional#planos");
    expect(screen.getByRole("link", { name: "Política de Privacidade" })).toHaveAttribute("href", "/privacidade");
  });

  it("está acessível no rodapé da página institucional e no sitemap", () => {
    render(<InstitutionalPage/>);
    expect(screen.getByRole("link", { name: "Termos de Uso" })).toHaveAttribute("href", "/termos");
    expect(sitemap().map((entry) => entry.url)).toContain("https://healthmanager-app.com/termos");
  });
});
