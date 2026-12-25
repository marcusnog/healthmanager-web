import { afterEach, describe, expect, it, vi } from "vitest";
import { SubscriptionSignupRequest } from "@/generated";
import { completeSubscriptionSignup, resendSubscriptionInvite, startSubscriptionSignup, subscriptionAvailability, validateCheckoutUrl, validatePortalUrl } from "./subscriptions-api";

afterEach(() => vi.unstubAllGlobals());

describe("API pública de assinaturas", () => {
  it("consulta disponibilidade sem credenciais", async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ enabled: true, registrationByEmail: true, mode: "test" }) });
    vi.stubGlobal("fetch", fetch);
    expect(await subscriptionAvailability()).toEqual({ enabled: true, registrationByEmail: true, mode: "test" });
    expect(fetch).toHaveBeenCalledWith("/backend/subscriptions/availability", expect.objectContaining({ headers: { Accept: "application/json" } }));
  });

  it.each([undefined, null, "", "off", "Live", "production", true])("não habilita contratação sem um modo válido (%s)", async mode => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ enabled: true, registrationByEmail: true, mode }) }));
    expect(await subscriptionAvailability()).toEqual({ enabled: false, registrationByEmail: true });
  });

  it("mantém o modo quando as vendas estão pausadas", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ enabled: false, registrationByEmail: true, mode: "live" }) }));
    expect(await subscriptionAvailability()).toEqual({ enabled: false, registrationByEmail: true, mode: "live" });
  });

  it("separa o endereço do checkout por modo", () => {
    const live = "https://checkout.stripe.com/c/pay/cs_live_opaque";
    const testing = "https://checkout.stripe.com/c/pay/cs_test_opaque";
    expect(validateCheckoutUrl(live, "live")).toBe(live);
    expect(validateCheckoutUrl(testing, "test")).toBe(testing);
    expect(() => validateCheckoutUrl(testing, "live")).toThrow("página segura da Stripe");
    expect(() => validateCheckoutUrl("https://checkout.stripe.com/c/pay/cs%5Ftest_x", "live")).toThrow();
    expect(() => validateCheckoutUrl(live, "test")).toThrow();
    for (const value of ["https://checkout.stripe.com.evil.example/c/pay/cs_live_x", "https://pay.checkout.stripe.com/c/pay/cs_live_x", "https://checkout.stripe.com:8443/c/pay/cs_live_x"]) {
      expect(() => validateCheckoutUrl(value, "live")).toThrow();
    }
  });

  it("envia o valor exibido e aceita o checkout live somente no modo live", async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ checkoutUrl: "https://checkout.stripe.com/c/pay/cs_live_opaque" }) });
    vi.stubGlobal("fetch", fetch);
    const request = { adminEmail: "admin@example.test", plan: SubscriptionSignupRequest.plan.ESSENCIAL, cycle: SubscriptionSignupRequest.cycle.MONTHLY, expectedAmountCents: 9900 };
    await expect(startSubscriptionSignup(request, "live")).resolves.toContain("cs_live_");
    expect(JSON.parse(fetch.mock.calls[0][1].body).expectedAmountCents).toBe(9900);
    await expect(startSubscriptionSignup(request, "test")).rejects.toThrow("página segura da Stripe");
  });

  it("recusa redirecionamento retornado fora do checkout Stripe", async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ checkoutUrl: "https://evil.example/checkout" }) });
    vi.stubGlobal("fetch", fetch);
    await expect(startSubscriptionSignup({
      adminEmail: "admin@example.test",
      plan: SubscriptionSignupRequest.plan.ESSENCIAL, cycle: SubscriptionSignupRequest.cycle.MONTHLY,
    }, "test")).rejects.toThrow("página segura da Stripe");
  });

  it("aceita respostas sem conteúdo no cadastro e reenvio", async () => {
    const fetch = vi.fn().mockResolvedValueOnce({ ok: true, status: 204 }).mockResolvedValueOnce({ ok: true, status: 202 });
    vi.stubGlobal("fetch", fetch);
    await completeSubscriptionSignup({ token: "invite-test", clinicName: "Clínica", adminName: "Pessoa", adminPassword: "12345678" });
    await resendSubscriptionInvite({ adminEmail: "admin@example.test" });
    expect(fetch.mock.calls.map(call => call[0])).toEqual(["/backend/subscriptions/complete", "/backend/subscriptions/resend"]);
  });

  it("aceita o endereço opaco do checkout de teste retornado pela API", () => {
    const hosted = "https://checkout.stripe.com/c/pay/opaque-token#checkout";
    expect(validateCheckoutUrl(hosted)).toBe(hosted);
  });

  it.each([
    "https://checkout.stripe.com/c/pay/cs%5Flive_fixture",
    "https://checkout.stripe.com/",
    "https://checkout.stripe.com/c/pay/cs_live_mock",
    "http://checkout.stripe.com/c/pay/cs_test_mock",
    "https://checkout.stripe.com.evil.example/c/pay/cs_test_mock",
    "https://checkout.stripe.com@evil.example/c/pay",
    "https://evil.example@checkout.stripe.com/c/pay",
    "https://billing.stripe.com/p/session/test_fake",
    "javascript:alert(1)",
  ])("rejeita checkout inválido", value => {
    expect(() => validateCheckoutUrl(value)).toThrow();
  });

  it("aceita somente o endereço do portal de cobrança da Stripe", () => {
    const hosted = "https://billing.stripe.com/p/session/test_opaque";
    expect(validatePortalUrl(hosted)).toBe(hosted);
  });

  it.each([
    "http://billing.stripe.com/p/session/test_fake",
    "https://billing.stripe.com.evil.example/p/session/test_fake",
    "https://evil-billing.stripe.com/p/session/test_fake",
    "https://billing.stripe.com@evil.example/p/session",
    "https://evil.example@billing.stripe.com/p/session",
    "https://user:secret@billing.stripe.com/p/session",
    "https://checkout.stripe.com/c/pay/cs_test_mock",
    "https://billing.stripe.com/",
    undefined,
  ])("rejeita portal inválido %s", value => {
    expect(() => validatePortalUrl(value)).toThrow("página segura da Stripe");
  });

});
