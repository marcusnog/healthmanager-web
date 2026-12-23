import { expect, test } from "@playwright/test";

test.use({ timezoneId: "America/Sao_Paulo" });

for (const width of [1280, 390]) {
  test(`keeps simultaneous commitments and appointments side by side at ${width}px`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => localStorage.setItem("healthmanager.auth", JSON.stringify({
      accessToken: "mock-token", refreshToken: "mock-refresh", expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      clinicId: "clinic-1", userId: "user-1", email: "test@example.test",
      session: { name: "Admin Teste", role: "Admin", clinicName: "Clínica Teste", permissions: [] },
    })));
    const appointments = [
      { id: "appointment-1", patientId: "patient-1", doctorId: "doctor-1", startAt: "2026-10-03T12:30:00Z", endAt: "2026-10-03T13:30:00Z", status: "Scheduled" },
      { id: "appointment-2", patientId: "patient-2", doctorId: "doctor-1", startAt: "2026-10-03T14:00:00Z", endAt: "2026-10-03T15:00:00Z", status: "Confirmed" },
      { id: "appointment-3", patientId: "patient-3", doctorId: "doctor-1", startAt: "2026-10-03T15:00:00Z", endAt: "2026-10-03T15:30:00Z", status: "Scheduled" },
    ];
    const block = { id: "block-1", doctorId: "doctor-1", doctorName: "Dra. Luciana Costa", startAt: "2026-10-03T13:00:00Z", endAt: "2026-10-03T15:00:00Z", reason: "Compromisso pessoal" };
    await page.route("**/backend/**", async route => {
      const path = new URL(route.request().url()).pathname.replace("/backend", "");
      if (path === "/auth/clinic-access") {
        return route.fulfill({ json: { blocked: false, checkedAt: "2026-10-03T15:00:00Z", trialEndsAt: null } });
      }
      if (path === "/tenant-settings") {
        return route.fulfill({ json: { timezone: "America/Sao_Paulo" } });
      }
      const items = path === "/patients" ? [{ id: "patient-1", name: "Marina Souza" }, { id: "patient-2", name: "Ana Nova" }, { id: "patient-3", name: "João Dias" }]
        : path === "/doctors" ? [{ id: "doctor-1", name: "Dra. Luciana Costa" }]
        : path === "/appointment-types" ? [{ id: "type-1", name: "Consulta" }]
        : path === "/appointments" ? appointments
        : path === "/doctor-schedule-blocks" ? [block] : [];
      await route.fulfill({ contentType: "application/json", body: JSON.stringify({ items, page: 1, pageSize: 20, total: items.length }) });
    });
    await page.goto("/");
    await page.getByLabel("Data da agenda").fill("2026-10-03");
    await page.getByRole("button", { name: "Dia", exact: true }).click();
    const daily = page.getByLabel("Regua de horarios do dia");
    const weekly = page.getByLabel("Agenda semanal");
    for (const view of [daily, weekly]) {
      if (view === weekly) await page.getByRole("button", { name: "Semana", exact: true }).click();
      const commitment = view.locator('[data-commitment-id="block-1"]');
      const partial = view.locator('[data-appointment-id="appointment-1"]');
      const next = view.locator('[data-appointment-id="appointment-2"]');
      const adjacent = view.locator('[data-appointment-id="appointment-3"]');
      await expect(commitment).toBeVisible();
      await expect(partial).toBeVisible();
      await expect(next).toBeVisible();
      await expect(adjacent).toBeVisible();
      const commitmentBox = (await commitment.boundingBox())!;
      for (const appointment of [partial, next]) {
        const box = (await appointment.boundingBox())!;
        expect(box.width).toBeCloseTo(commitmentBox.width, 0);
        expect(box.x + box.width <= commitmentBox.x || commitmentBox.x + commitmentBox.width <= box.x).toBe(true);
        expect(Math.min(box.y + box.height, commitmentBox.y + commitmentBox.height)).toBeGreaterThan(Math.max(box.y, commitmentBox.y));
      }
      expect((await adjacent.boundingBox())!.width).toBeGreaterThan(commitmentBox.width);
      expect(await view.evaluate(element => element.scrollWidth <= element.clientWidth + 1 && element.scrollHeight <= element.clientHeight + 1)).toBe(true);
      await view.screenshot({ path: `${test.info().outputDir}/${view === daily ? "day" : "week"}-${width}.png` });
      await commitment.click();
      await expect(page.getByRole("heading", { name: "Compromisso", exact: true })).toBeVisible();
      await page.getByRole("dialog").getByRole("button", { name: "Fechar", exact: true }).first().click();
      if (view === daily) await partial.click();
      else await partial.getByRole("button", { name: "Editar consulta de Marina Souza" }).click();
      await expect(page.getByRole("heading", { name: "Editar consulta" })).toBeVisible();
      await page.getByRole("button", { name: "Cancelar", exact: true }).click();
    }
  });
}
