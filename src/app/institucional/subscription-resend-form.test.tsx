import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SubscriptionResendForm } from "./subscription-resend-form";

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("reenvio de convite", () => {
  it("evita solicitações duplicadas, mantém resposta neutra e permite corrigir o endereço", async () => {
    let acknowledge!: (response: unknown) => void;
    fetchMock.mockReturnValueOnce(new Promise(resolve => { acknowledge = resolve; }))
      .mockResolvedValue({ ok: true, status: 202 });
    render(<SubscriptionResendForm/>);
    const input = screen.getByLabelText("E-mail da assinatura");
    fireEvent.change(input, { target: { value: "admin@example.test" } });
    const form = input.closest("form")!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    expect(screen.getByRole("button", { name: "Solicitando…" })).toBeDisabled();
    await act(async () => acknowledge({ ok: true, status: 202 }));
    expect(await screen.findByRole("status")).toHaveTextContent("Solicitação registrada. Se houver um cadastro elegível");
    expect(screen.getByText(/Aguarde 5 minutos/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Solicitar novo link" })).toBeDisabled();
    fireEvent.change(input, { target: { value: "ADMIN@example.test" } });
    expect(screen.getByRole("button", { name: "Solicitar novo link" })).toBeDisabled();
    fireEvent.change(input, { target: { value: "outro@example.test" } });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Solicitar novo link" })).toBeEnabled();
    fireEvent.submit(form);
    expect(await screen.findByRole("status")).toHaveTextContent("Solicitação registrada. Se houver um cadastro elegível");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ adminEmail: "outro@example.test" });
    fireEvent.change(input, { target: { value: "admin@example.test" } });
    expect(screen.getByRole("button", { name: "Solicitar novo link" })).toBeDisabled();
  });

  it("habilita nova solicitação para o mesmo endereço depois de cinco minutos", async () => {
    vi.useFakeTimers();
    fetchMock.mockResolvedValue({ ok: true, status: 202 });
    render(<SubscriptionResendForm compact/>);
    const input = screen.getByLabelText("E-mail da assinatura");
    await act(async () => {
      fireEvent.change(input, { target: { value: "admin@example.test" } });
      fireEvent.submit(input.closest("form")!);
    });
    expect(screen.getByRole("button", { name: "Solicitar novo link" })).toBeDisabled();
    await act(async () => { vi.advanceTimersByTime(299_999); });
    expect(screen.getByRole("button", { name: "Solicitar novo link" })).toBeDisabled();
    await act(async () => { vi.advanceTimersByTime(1); });
    expect(screen.getByRole("button", { name: "Solicitar novo link" })).toBeEnabled();
  });

  it("não informa envio quando falha e permite corrigir ou repetir", async () => {
    fetchMock.mockRejectedValueOnce(new Error("offline")).mockResolvedValue({ ok: true, status: 202 });
    render(<SubscriptionResendForm/>);
    const input = screen.getByLabelText("E-mail da assinatura");
    fireEvent.change(input, { target: { value: "admin@example.test" } });
    fireEvent.click(screen.getByRole("button", { name: "Solicitar novo link" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível solicitar outro convite");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Solicitar novo link" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Solicitar novo link" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Solicitação registrada");
  });
});
