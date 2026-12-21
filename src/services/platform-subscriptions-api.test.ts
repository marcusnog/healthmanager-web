import { afterEach, describe, expect, it, vi } from "vitest";
import { PlatformSubscriptionsService } from "./api";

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
    const data = { items: [], totalCount: 0, page: 2, pageSize: 20 };
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(data), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetch);
    expect(await PlatformSubscriptionsService.listPlatformSubscriptions("pending", 2, 20)).toEqual(data);
    const [url, options] = fetch.mock.calls[0];
    expect(url).toBe("/backend/platform/subscriptions?stage=pending&page=2&pageSize=20");
    expect(options.method).toBe("GET");
    expect(options.body).toBeUndefined();
    expect(new Headers(options.headers).get("Authorization")).toBe("Bearer token-ficticio");
  });
});
