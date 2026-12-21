import { afterEach, describe, expect, it, vi } from "vitest";
import { PlatformSubscriptionsService } from "./api";
import type { PlatformSubscriptionItem } from "@/generated";

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.removeItem("healthmanager.auth");
});

describe("API de assinaturas da plataforma", () => {
  it("envia exclusivamente GET autenticado com filtros e paginação", async () => {
    window.localStorage.setItem("healthmanager.auth", JSON.stringify({
      accessToken: "token-ficticio", refreshToken: "refresh-ficticio", expiresAt: "2099-01-01T00:00:00Z",
      userId: "admin-ficticio", session: { role: "PlatformAdmin" },
    }));
    const data = { items: [], totalCount: 0, page: 2, pageSize: 20, summary: { activeCount: 0, pendingRegistrationCount: 0, paymentIssueCount: 0 } };
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(data), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetch);
    expect(await PlatformSubscriptionsService.listPlatformSubscriptions("registered", 2, 20, "Clínica Aurora", "profissional", "past_due", "annual")).toEqual(data);
    const [url, options] = fetch.mock.calls[0];
    const requestUrl = new URL(url, "https://example.test");
    expect(requestUrl.pathname).toBe("/backend/platform/subscriptions");
    expect(Object.fromEntries(requestUrl.searchParams)).toEqual({
      stage: "registered", page: "2", pageSize: "20", search: "Clínica Aurora",
      plan: "profissional", status: "past_due", cycle: "annual",
    });
    expect(options.method).toBe("GET");
    expect(options.body).toBeUndefined();
    expect(new Headers(options.headers).get("Authorization")).toBe("Bearer token-ficticio");
  });

  it("preserva datas novas e respostas antigas sem os campos opcionais", async () => {
    const base: PlatformSubscriptionItem = {
      id: "signup", stage: "pending", recordedAt: "2026-12-20T15:00:00Z", plan: "essencial",
      cycle: "monthly", status: "active", clinicName: null, maskedEmail: "a***@e***.test",
      currentPeriodEnd: null, cancelAtPeriodEnd: false, invitationStatus: "pending",
    };
    const data = { items: [base, { ...base, id: "signup-2", signupCreatedAt: "2026-12-19T14:00:00Z", invitationSentAt: null, invitationExpiresAt: "2026-12-22T15:00:00Z" }], totalCount: 2, page: 1, pageSize: 20 };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(data), { status: 200, headers: { "Content-Type": "application/json" } })));
    expect(await PlatformSubscriptionsService.listPlatformSubscriptions()).toEqual(data);
  });
});
