import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createAuthSession, getValidAccessToken, logoutAuthSession, persistAuthSession, readAuthSession } from "./auth-session";

const fetchMock = vi.fn();
const renewed = {
  accessToken: "new-access", refreshToken: "new-refresh",
  expiresAt: "2099-01-01T00:00:00Z",
  user: { name: "Ana", email: "ana@example.com", role: "Doctor" },
};

beforeEach(() => {
  localStorage.setItem("healthmanager.auth", JSON.stringify({
    accessToken: "expired", refreshToken: "old-refresh",
    expiresAt: "2000-01-01T00:00:00Z", session: { name: "Ana" },
  }));
  vi.stubGlobal("fetch", fetchMock.mockReset());
});

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

it("renova uma única vez para chamadas simultâneas após o vencimento", async () => {
  fetchMock.mockResolvedValue(Response.json(renewed));
  expect(await Promise.all([getValidAccessToken(), getValidAccessToken()]))
    .toEqual(["new-access", "new-access"]);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("/auth/refresh"),
    expect.objectContaining({ body: JSON.stringify({ refreshToken: "old-refresh" }) }));
  expect(readAuthSession()?.refreshToken).toBe("new-refresh");
});

it("preserva a sessão após erro temporário e permite nova tentativa", async () => {
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json(renewed));
  await expect(getValidAccessToken()).rejects.toThrow();
  expect(readAuthSession()?.refreshToken).toBe("old-refresh");
  expect(await getValidAccessToken()).toBe("new-access");
});

it("encerra a sessão quando a API rejeita o refresh token", async () => {
  fetchMock.mockResolvedValue(new Response(null, { status: 400 }));
  expect(await getValidAccessToken()).toBeUndefined();
  expect(readAuthSession()).toBeNull();
});

it("preserva um novo login feito antes de o logout anterior responder", async () => {
  let finishLogout!: (response: Response) => void;
  fetchMock.mockReturnValue(new Promise<Response>((resolve) => { finishLogout = resolve; }));

  const logout = logoutAuthSession();
  expect(readAuthSession()).toBeNull();

  persistAuthSession(createAuthSession(renewed)!);
  finishLogout(new Response(null, { status: 204 }));
  await logout;

  expect(readAuthSession()?.refreshToken).toBe("new-refresh");
});
