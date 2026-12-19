import { expect, test } from "./authenticatedFixture";
test("drawer follows hamburger in German and Arabic, releases taps, map markers and list focus", async ({
  page,
}) => {
  await page.goto("/");
  for (const language of ["de", "ar", "de"]) {
    const menu = page.getByRole("button", {
      name: /^(Menü|القائمة)$/,
      includeHidden: true,
    });
    await menu.click();
    await page
      .getByRole("button", {
        name: language === "ar" ? "العربية" : "Deutsch",
        exact: true,
      })
      .click();
    const trigger = await menu.boundingBox();
    const panel = page.getByTestId("drawer-panel");
    await expect
      .poll(async () => Math.round((await panel.boundingBox())!.x))
      .toBe(language === "ar" ? 0 : 55);
    expect(trigger!.x < 195).toBe(language === "ar");
    await page.screenshot({ path: `../docs/release-drawer-${language}.png` });
    await page.mouse.click(language === "ar" ? 385 : 5, 450);
    await expect(panel).toHaveCount(0);
    await expect(menu).toBeFocused();
    await menu.click();
    await page
      .getByRole("button", {
        name: language === "ar" ? "إغلاق" : "Schließen",
        exact: true,
      })
      .click();
    await expect(panel).toHaveCount(0);
  }
  await page.getByRole("tab", { name: "Standorte", exact: true }).click();
  await expect(page.getByTestId("interactive-map")).toBeVisible();
  await page.locator('.leaflet-marker-icon[title="Kreuzberg"]').click();
  await expect(
    page
      .getByTestId("selected-map-location")
      .getByText("Kreuzberg", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", {
      name: "Alexanderplatz · Lieferung nicht verfügbar",
      exact: true,
    })
    .click();
  await page.locator('.leaflet-marker-icon[title="Alexanderplatz"]').click();
  await expect(
    page
      .getByTestId("selected-map-location")
      .getByText("Alexanderplatz", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", {
      name: "Charlottenburg · Abholung nicht verfügbar",
      exact: true,
    })
    .click();
  await expect(
    page
      .getByTestId("selected-map-location")
      .getByText("Ernst-Reuter-Platz · Berlin", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  await page.screenshot({ path: "../docs/release-map.png" });
  await page
    .getByRole("button", { name: "Sortiment ansehen", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Charlottenburg", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("second location selection wins while the first location is still zooming", async ({
  page,
}) => {
  await page.goto("/stores");
  await page.locator('.leaflet-marker-icon[title="Kreuzberg"]').click();
  await expect(
    page
      .getByTestId("selected-map-location")
      .getByText("Kreuzberg", { exact: true }),
  ).toBeVisible();
  const second = page.getByRole("button", {
    name: "Charlottenburg · Abholung nicht verfügbar",
    exact: true,
  });
  // Dispatch the normal list button's click from the animation observer. Waiting
  // for Playwright's actionability here could let the 250 ms transition finish.
  const interrupted = await second.evaluate(
    (button) =>
      new Promise<boolean>((resolve, reject) => {
        const pane = document.querySelector(".leaflet-map-pane")!;
        const timeout = setTimeout(() => {
          observer.disconnect();
          reject(new Error("Expected an active Leaflet zoom transition"));
        }, 3000);
        const observer = new MutationObserver(() => {
          if (!pane.classList.contains("leaflet-zoom-anim")) return;
          observer.disconnect();
          clearTimeout(timeout);
          (button as HTMLElement).click();
          resolve(true);
        });
        observer.observe(pane, {
          attributes: true,
          attributeFilter: ["class"],
        });
        (
          document.querySelector(".leaflet-control-zoom-in") as HTMLElement
        ).click();
      }),
  );
  expect(interrupted).toBe(true);
  await expect(
    page
      .getByTestId("selected-map-location")
      .getByText("Charlottenburg", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".leaflet-zoom-anim")).toHaveCount(0);
  // Check the actual camera/marker, not only the selected list label.
  const marker = page.locator('.leaflet-marker-icon[title="Charlottenburg"]');
  await expect
    .poll(async () => {
      const pin = await marker.boundingBox();
      const map = await page.getByTestId("interactive-map").boundingBox();
      return (
        Math.abs(pin!.x + pin!.width / 2 - map!.x - map!.width / 2) +
        Math.abs(pin!.y + pin!.height / 2 - map!.y - map!.height / 2)
      );
    })
    .toBeLessThan(4);
  await marker.click();
  await expect(
    page
      .getByTestId("selected-map-location")
      .getByText("Ernst-Reuter-Platz · Berlin", { exact: true }),
  ).toBeVisible();
});
