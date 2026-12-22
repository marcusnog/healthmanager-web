import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SubscriptionInviteRegistration } from "./subscription-invite-registration";
import { getSignupAttemptId, clearSignupAttemptId } from "../signup-attempt";

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  clearSignupAttemptId();
});
afterEach(() => {
  vi.unstubAllGlobals();
  clearSignupAttemptId();
  window.history.replaceState(null, "", "/");
});

describe("cadastro por convite", () => {
  async function fillRegistration() {
    fireEvent.change(await screen.findByLabelText("Nome da clínica"), { target: { value: "Clinica Teste" } });
    fireEvent.change(screen.getByLabelText("Nome do administrador"), { target: { value: "Pessoa Teste" } });
    fireEvent.change(screen.getByLabelText("Senha de acesso"), { target: { value: "SenhaTeste123" } });
    fireEvent.change(screen.getByLabelText("Confirmar senha"), { target: { value: "SenhaTeste123" } });
  }

  it("remove o fragmento, conserva o token em memória no StrictMode e confirma somente após o 204", async () => {
    window.history.replaceState(null, "", "/institucional/cadastro#token=invite-test");
    getSignupAttemptId();
    let acknowledge!: (response: unknown) => void;
    fetchMock.mockReturnValue(new Promise(resolve => { acknowledge = resolve; }));
    const { unmount } = render(<StrictMode><SubscriptionInviteRegistration/></StrictMode>);
    await fillRegistration();
    expect(window.location.hash).toBe("");
    const form = screen.getByRole("button", { name: "Concluir cadastro" }).closest("form")!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    expect(screen.queryByRole("heading", { name: "Clínica cadastrada" })).not.toBeInTheDocument();
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body).toEqual({ token: "invite-test", clinicName: "Clinica Teste", adminName: "Pessoa Teste", adminPassword: "SenhaTeste123" });
    await act(async () => acknowledge({ ok: true, status: 204 }));
    const title = await screen.findByRole("heading", { name: "Clínica cadastrada" });
    expect(title).toHaveFocus();
    expect(screen.getByRole("link", { name: "Entrar no sistema" })).toHaveAttribute("href", "/");
    expect(screen.getByText(/Use o e-mail da assinatura e a senha/)).toBeVisible();
    expect(screen.queryByLabelText("Senha de acesso")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Solicitar novo link" })).not.toBeInTheDocument();
    expect(screen.queryByText("Clinica Teste")).not.toBeInTheDocument();
    expect(window.sessionStorage.getItem("healthmanager.subscription-signup.attempt")).toBeNull();
    expect(window.location.pathname).toBe("/institucional/cadastro");
    expect(window.location.search).toBe("");
    unmount();
    render(<SubscriptionInviteRegistration/>);
    expect(await screen.findByRole("heading", { name: "Recupere seu convite" })).toBeVisible();
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("permite reenvio de convite quando o fragmento não contém token", async () => {
    window.history.replaceState(null, "", "/institucional/cadastro");
    fetchMock.mockResolvedValue({ ok: true, status: 202 });
    render(<SubscriptionInviteRegistration/>);
    expect(await screen.findByRole("heading", { name: "Recupere seu convite" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Entrar no sistema" })).toHaveAttribute("href", "/");
    fireEvent.change(await screen.findByLabelText("E-mail da assinatura"), { target: { value: "admin@example.test" } });
    fireEvent.click(screen.getByRole("button", { name: "Solicitar novo link" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/backend/subscriptions/resend", expect.objectContaining({ body: JSON.stringify({ adminEmail: "admin@example.test" }) })));
  });

  it("remove o formulário inválido e oferece novo convite e entrada quando o link expirou ou foi usado", async () => {
    window.history.replaceState(null, "", "/institucional/cadastro#token=expired-test");
    fetchMock.mockResolvedValue({ ok: false, status: 400, json: async () => ({ detail: "O convite é inválido, expirou ou já foi utilizado. Solicite um novo convite se necessário." }) });
    render(<SubscriptionInviteRegistration/>);
    await fillRegistration();
    fireEvent.click(screen.getByRole("button", { name: "Concluir cadastro" }));
    expect(await screen.findByRole("heading", { name: "Convite indisponível" })).toBeVisible();
    expect(screen.getByText(/Reabra seu e-mail/)).toBeVisible();
    expect(screen.queryByLabelText("Senha de acesso")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Solicitar novo link" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Entrar no sistema" })).toHaveAttribute("href", "/");
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("permite tentar novamente depois de falha temporária sem exibir sucesso", async () => {
    window.history.replaceState(null, "", "/institucional/cadastro#token=retry-test");
    fetchMock.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ ok: true, status: 204 });
    render(<SubscriptionInviteRegistration/>);
    await fillRegistration();
    fireEvent.click(screen.getByRole("button", { name: "Concluir cadastro" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível conectar");
    expect(screen.queryByRole("heading", { name: "Clínica cadastrada" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Solicitar novo link" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Concluir cadastro" }));
    expect(await screen.findByRole("heading", { name: "Clínica cadastrada" })).toBeVisible();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("reutiliza apenas o identificador de retomada e permite limpar o mesmo", () => {
    const attemptId = getSignupAttemptId();
    expect(getSignupAttemptId()).toBe(attemptId);
    clearSignupAttemptId();
    expect(getSignupAttemptId()).not.toBe(attemptId);
  });
});
