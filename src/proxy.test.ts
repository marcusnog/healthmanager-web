import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "./proxy";

describe("login URL protection", () => {
  it("removes repeated and mixed-case credentials while preserving other parameters", () => {
    const response = proxy(new NextRequest("https://example.test/?email=test&password=secret&password=again&Password=secret&view=day"));
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("https://example.test/?view=day");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  });

  it("removes invite tokens incorrectly provided in the query instead of the browser fragment", () => {
    const response = proxy(new NextRequest("https://example.test/institucional/cadastro?token=mock-token"));
    expect(response.headers.get("location")).toBe("https://example.test/institucional/cadastro");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  });

  it("removes patient portal credentials", () => {
    const response = proxy(new NextRequest("https://example.test/portal?cpf=test&accessToken=secret&refreshToken=secret"));
    expect(response.headers.get("location")).toBe("https://example.test/portal");
  });

  it("keeps clean URLs unchanged", () => {
    const response = proxy(new NextRequest("https://example.test/?view=day"));
    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  });

  it("preserves HTTPS behind the production proxy", () => {
    const response = proxy(new NextRequest("http://example.test/?password=secret", {
      headers: { "x-forwarded-proto": "https" },
    }));
    expect(response.headers.get("location")).toBe("https://example.test/");
  });
});

describe("public backend proxy", () => {
  it.each([
    ["GET", "/backend/health"],
    ["POST", "/backend/internal/clinics"],
    ["GET", "/backend/internal/subscriptions"],
    ["POST", "/backend/platform/subscriptions"],
    ["POST", "/backend/platform/subscriptions/trial-history"],
    ["POST", "/backend/platform/subscriptions/expired-trials"],
    ["POST", "/backend/platform/subscriptions/expiring-trials"],
    ["PUT", "/backend/platform/subscriptions"],
    ["DELETE", "/backend/platform/subscriptions"],
    ["PATCH", "/backend/platform/subscriptions"],
    ["HEAD", "/backend/platform/subscriptions"],
    ["GET", "/backend/platform/subscriptions/extra"],
    ["POST", "/backend/platform/subscriptions/id/reminders"],
    ["GET", "/backend/platform/subscriptions/id/reminders/delivery/resend"],
    ["POST", "/backend/platform/subscriptions/id/reminders/resend"],
    ["PUT", "/backend/platform/subscriptions/id/reminders/delivery/resend"],
    ["GET", "/backend/platform/subscriptions/id/trial"],
    ["PUT", "/backend/platform/subscriptions/id/trial"],
    ["POST", "/backend/platform/subscriptions/id/activate"],
    ["GET", "/backend/platform/other"],
    ["POST", "/backend/subscriptions/availability"],
    ["POST", "/backend/subscriptions/current"],
    ["HEAD", "/backend/subscriptions/current"],
    ["PUT", "/backend/subscriptions/current"],
    ["GET", "/backend/subscriptions/sync"],
    ["GET", "/backend/subscriptions/portal"],
    ["GET", "/backend/subscriptions/signups"],
    ["GET", "/backend/subscriptions/complete"],
    ["GET", "/backend/subscriptions/resend"],
    ["GET", "/backend/subscriptions/checkout"],
    ["GET", "/backend/webhooks/stripe/subscriptions"],
    ["PUT", "/backend/webhooks/stripe/subscriptions"],
    ["POST", "/backend/webhooks/stripe/subscriptions/"],
    ["POST", "/backend/webhooks/stripe/subscriptions/extra"],
    ["POST", "/backend/webhooks/stripe/Subscriptions"],
    ["POST", "/backend/webhooks/stripe"],
    ["GET", "/backend/swagger/index.html"],
    ["GET", "/backend/metrics"],
    ["PUT", "/backend/patients"],
    ["GET", "/backend/patients/id/applications/injectable-sales"],
    ["GET", "/backend/patients/id%2Fdocuments"],
    ["GET", "/backend/whatsapp/conversations/id%252Fmessages"],
    ["GET", "/backend/webhooks/payments/Stripe"],
    ["POST", "/backend/webhooks/payments/unknown"],
  ])("blocks %s %s before forwarding", (method, path) => {
    const response = proxy(new NextRequest("https://example.test" + path, { method }));
    expect(response.status).toBe(404);
    expect(response.headers.get("x-middleware-rewrite")).toBeNull();
  });

  it.each([
    ["POST", "/auth/login"],
    ["GET", "/auth/clinic-access"],
    ["GET", "/subscriptions/availability"],
    ["GET", "/subscriptions/current"],
    ["POST", "/subscriptions/signups"],
    ["POST", "/subscriptions/complete"],
    ["POST", "/subscriptions/resend"],
    ["POST", "/subscriptions/sync"],
    ["POST", "/subscriptions/portal"],
    ["POST", "/subscriptions/checkout"],
    ["GET", "/platform/subscriptions?stage=pending&page=2&pageSize=20"],
    ["GET", "/platform/subscriptions/expiring-trials?days=7&search=Aurora"],
    ["GET", "/platform/subscriptions/expired-trials?days=7&search=Aurora"],
    ["GET", "/platform/subscriptions/trial-history?action=extend&search=Aurora&page=2"],
    ["GET", "/platform/subscriptions/id/reminders?page=2"],
    ["POST", "/platform/subscriptions/id/reminders/delivery/resend"],
    ["POST", "/platform/subscriptions/00000000-0000-4000-8000-000000000002/trial"],
    ["GET", "/doctor-schedule-blocks?pageSize=200"],
    ["POST", "/doctor-schedule-blocks"],
    ["DELETE", "/doctor-schedule-blocks/id"],
    ["GET", "/patients?page=2"],
    ["POST", "/patients/id/documents/upload"],
    ["POST", "/patients/id/applications/injectable-sales"],
    ["GET", "/whatsapp/conversations/%2B5511999998888/messages"],
    ["GET", "/whatsapp/webhook?hub.mode=subscribe&hub.challenge=123"],
    ["POST", "/whatsapp/webhook"],
    ["POST", "/webhooks/stripe/subscriptions"],
    ["POST", "/webhooks/payments/stripe"],
    ["POST", "/webhooks/payments/Asaas"],
    ["POST", "/webhooks/payments/MercadoPago"],
  ])("forwards %s %s with its original path and query", (method, path) => {
    const response = proxy(new NextRequest("https://example.test/backend" + path, { method }));
    const target = process.env.API_PROXY_TARGET ?? "http://127.0.0.1:8080";
    expect(response.headers.get("x-middleware-rewrite")).toBe(new URL(path, target).href);
  });
});
