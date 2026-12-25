import type { SubscriptionSignupRequest, SubscriptionSignupResponse, SubscriptionAvailabilityResponse, SubscriptionCompleteRequest, SubscriptionResendRequest } from "@/generated";

import { normalizeTrialDays } from "@/lib/trial-offer";

const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL ?? "/backend";

export type BillingMode = "test" | "live";

/** Ausente ou desconhecido significa cobrança desligada: o modo nunca é inferido. */
export function billingMode(value: unknown): BillingMode | undefined {
  return value === "test" || value === "live" ? value : undefined;
}

function stripeUrl(value: unknown, origin: string, forbiddenSession: RegExp) {
  try {
    if (typeof value !== "string" || value !== value.trim()) throw new Error();
    const url = new URL(value);
    if (forbiddenSession.test(decodeURIComponent(value)) || url.origin !== origin || url.username || url.password || url.pathname === "/") throw new Error();
    return url.href;
  } catch {
    throw new Error("Não foi possível abrir a página segura da Stripe. Tente novamente.");
  }
}

export function validateCheckoutUrl(value: unknown, mode: BillingMode = "test") {
  return stripeUrl(value, "https://checkout.stripe.com", mode === "live" ? /cs_test_/i : /cs_live_/i);
}

export function validatePortalUrl(value: unknown) {
  return stripeUrl(value, "https://billing.stripe.com", /cs_live_/i);
}

export class SubscriptionRequestError extends Error {
  constructor(message: string, readonly code?: "trial_changed", readonly trialDays = 0) { super(message); }
}

async function publicResponse(path: string, options: RequestInit = {}): Promise<Response> {
  const response = await fetch(`${apiBase}${path}`, {
    ...options,
    headers: { ...(options.body ? { "Content-Type": "application/json" } : {}), Accept: "application/json" },
  }).catch(() => { throw new Error("Não foi possível conectar ao serviço de assinatura. Tente novamente."); });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { detail?: unknown; code?: unknown; trialDays?: unknown } | null;
    const message = typeof body?.detail === "string" && body.detail ? body.detail : "Não foi possível concluir a solicitação. Tente novamente.";
    throw response.status === 409 && body?.code === "trial_changed"
      ? new SubscriptionRequestError(message, "trial_changed", normalizeTrialDays(body.trialDays))
      : new SubscriptionRequestError(message);
  }
  return response;
}

async function publicRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await publicResponse(path, options);
  return await response.json().catch(() => { throw new Error("O serviço de assinatura retornou uma resposta inválida."); }) as T;
}

export type SubscriptionAvailability = { enabled: boolean; registrationByEmail: boolean; mode?: BillingMode; trialDays?: number };

export async function subscriptionAvailability(signal?: AbortSignal): Promise<SubscriptionAvailability> {
  const response = await publicRequest<SubscriptionAvailabilityResponse>("/subscriptions/availability", { signal });
  const mode = billingMode(response.mode);
  const enabled = mode !== undefined && response.enabled === true;
  const trialDays = enabled ? normalizeTrialDays(response.trialDays) : 0;
  return { enabled, registrationByEmail: response.registrationByEmail === true, ...(mode && { mode }), ...(trialDays && { trialDays }) };
}

export async function startSubscriptionSignup(request: SubscriptionSignupRequest, mode: BillingMode): Promise<string> {
  const response = await publicRequest<SubscriptionSignupResponse>("/subscriptions/signups", { method: "POST", body: JSON.stringify(request) });
  return validateCheckoutUrl(response.checkoutUrl, mode);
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
