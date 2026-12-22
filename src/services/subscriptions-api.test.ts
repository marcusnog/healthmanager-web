import { afterEach, describe, expect, it, vi } from "vitest";
import { SubscriptionSignupRequest } from "@/generated";
import { completeSubscriptionSignup, resendSubscriptionInvite, startSubscriptionSignup, subscriptionAvailability, validateCheckoutUrl } from "./subscriptions-api";

afterEach(() => vi.unstubAllGlobals());

describe("API pública de assinaturas", () => {
  it("consulta disponibilidade sem credenciais", async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ enabled: true, registrationByEmail: true }) });
    vi.stubGlobal("fetch", fetch);
    expect(await subscriptionAvailability()).toEqual({ enabled: true, registrationByEmail: true });
    expect(fetch).toHaveBeenCalledWith("/backend/subscriptions/availability", expect.objectContaining({ headers: { Accept: "application/json" } }));
  });

  it("recusa redirecionamento retornado fora do checkout Stripe", async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ checkoutUrl: "https://evil.example/checkout" }) });
    vi.stubGlobal("fetch", fetch);
    await expect(startSubscriptionSignup({
      adminEmail: "admin@example.test",
      plan: SubscriptionSignupRequest.plan.ESSENCIAL, cycle: SubscriptionSignupRequest.cycle.MONTHLY,
    })).rejects.toThrow("página segura da Stripe");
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

});
