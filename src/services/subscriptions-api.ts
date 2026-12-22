import type { SubscriptionSignupRequest, SubscriptionSignupResponse, SubscriptionAvailabilityResponse, SubscriptionCompleteRequest, SubscriptionResendRequest } from "@/generated";

const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL ?? "/backend";

function stripeUrl(value: unknown, origin: string) {
  try {
    if (typeof value !== "string" || value !== value.trim()) throw new Error();
    const url = new URL(value);
    if (!url.pathname.startsWith("/c/pay/cs_test_") || url.origin !== origin || url.username || url.password || url.pathname === "/") throw new Error();
    return url.href;
  } catch {
    throw new Error("Não foi possível abrir a página segura da Stripe. Tente novamente.");
  }
}

export function validateCheckoutUrl(value: unknown) {
  return stripeUrl(value, "https://checkout.stripe.com");
}

async function publicResponse(path: string, options: RequestInit = {}): Promise<Response> {
  const response = await fetch(`${apiBase}${path}`, {
    ...options,
    headers: { ...(options.body ? { "Content-Type": "application/json" } : {}), Accept: "application/json" },
  }).catch(() => { throw new Error("Não foi possível conectar ao serviço de assinatura. Tente novamente."); });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { detail?: unknown } | null;
    throw new Error(typeof body?.detail === "string" && body.detail ? body.detail : "Não foi possível concluir a solicitação. Tente novamente.");
  }
  return response;
}

async function publicRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await publicResponse(path, options);
  return await response.json().catch(() => { throw new Error("O serviço de assinatura retornou uma resposta inválida."); }) as T;
}

export type SubscriptionAvailability = { enabled: boolean; registrationByEmail: boolean };

export async function subscriptionAvailability(signal?: AbortSignal): Promise<SubscriptionAvailability> {
  const response = await publicRequest<SubscriptionAvailabilityResponse>("/subscriptions/availability", { signal });
  return { enabled: response.enabled === true, registrationByEmail: response.registrationByEmail === true };
}

export async function startSubscriptionSignup(request: SubscriptionSignupRequest): Promise<string> {
  const response = await publicRequest<SubscriptionSignupResponse>("/subscriptions/signups", { method: "POST", body: JSON.stringify(request) });
  return validateCheckoutUrl(response.checkoutUrl);
}

export async function completeSubscriptionSignup(request: SubscriptionCompleteRequest): Promise<void> {
  const response = await publicResponse("/subscriptions/complete", { method: "POST", body: JSON.stringify(request) });
  if (response.status !== 204) throw new Error("O serviço de assinatura não confirmou o cadastro.");
}

export async function resendSubscriptionInvite(request: SubscriptionResendRequest): Promise<void> {
  const response = await publicResponse("/subscriptions/resend", { method: "POST", body: JSON.stringify(request) });
  if (response.status !== 202) throw new Error("Não foi possível solicitar outro convite.");
}

export function navigateToStripe(url: string) {
  window.location.assign(url);
}
