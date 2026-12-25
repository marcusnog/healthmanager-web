import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { InstitutionalPage } from "../institucional/institutional-page";
import PrivacyPage from "./page";
import { privacyController } from "./privacy-controller";

describe("política de privacidade", () => {
  it("identifica o controlador e explica como pedir a exclusão", () => {
    const { container } = render(<PrivacyPage/>);
    expect(screen.getByRole("heading", { level: 1, name: "Política de Privacidade" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /como pedir a exclusão/ })).toBeInTheDocument();
    for (const value of Object.values(privacyController)) expect(container).toHaveTextContent(value);
    for (const link of screen.getAllByRole("link", { name: privacyController.email })) expect(link).toHaveAttribute("href", `mailto:${privacyController.email}`);
  });

  it("volta para a página institucional", () => {
    render(<PrivacyPage/>);
    expect(screen.getByRole("link", { name: "Voltar ao site" })).toHaveAttribute("href", "/institucional");
  });

  it("está acessível no rodapé da página institucional", () => {
    render(<InstitutionalPage/>);
    expect(screen.getByRole("link", { name: "Política de Privacidade" })).toHaveAttribute("href", "/privacidade");
  });
});
