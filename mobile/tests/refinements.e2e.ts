import { Page } from "@playwright/test";
import { expect, test } from "./authenticatedFixture";
import { detailSettings, fillCard } from "./helpers";
const readState = (page: Page) =>
  page.evaluate(() =>
    JSON.parse(
      localStorage.getItem(
        "bon-bondoq:state:" + localStorage.getItem("bb-account-id"),
      ) || "{}",
    ),
  );
async function cardCheckout(page: Page) {
  await page.goto("/catalog");
  await page.getByTestId("catalog-search").fill("White mocha");
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await page.getByRole("tab", { name: "Warenkorb (1)", exact: true }).click();
  await page.getByRole("radio", { name: /Drohnenlieferung/ }).click();
  await page
    .getByRole("radio", { name: "Alexanderplatz · 10178", exact: true })
    .click();
  await page.getByRole("radio", { name: "Bankkarte", exact: true }).click();
}
test("invalid card inputs focus the field, preserve cart, and never create an order", async ({
  page,
}) => {
  await cardCheckout(page);
  const confirm = page.getByRole("button", {
    name: "Bestellung bestätigen",
    exact: true,
  });
  await confirm.click();
  await expect(page.getByTestId("card-holder")).toBeFocused();
  for (const [field, value] of [
    ["number", "424242424242"],
    ["number", "4242424242424241"],
    ["expiry", "13/40"],
    ["expiry", "01/20"],
    ["code", "12"],
    ["code", "12x"],
  ] as const) {
    await fillCard(page, { [field]: value });
    await confirm.click();
    await expect(page.getByTestId(`card-${field}`)).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(page.getByTestId(`card-${field}`)).toBeFocused();
    expect((await readState(page)).cart).toHaveLength(1);
    expect((await readState(page)).orders).toHaveLength(0);
  }
  await page.screenshot({ path: "../docs/card-validation.png" });
});
test("manual card is transient, valid double submit saves only masked details and History survives reload", async ({
  page,
}) => {
  const traffic: string[] = [],
    logs: string[] = [];
  page.on("request", (request) =>
    traffic.push(request.url() + (request.postData() ?? "")),
  );
  page.on("console", (message) => logs.push(message.text()));
  await cardCheckout(page);
  await fillCard(page);
  await expect(page.getByTestId("card-number")).toHaveValue(
    "4242 4242 4242 4242",
  );
  expect(JSON.stringify(await readState(page))).not.toContain(
    "4242424242424242",
  );
  await page.getByRole("tab", { name: "Startseite", exact: true }).click();
  await page.getByRole("tab", { name: "Warenkorb (1)", exact: true }).click();
  await page.getByRole("radio", { name: /Drohnenlieferung/ }).click();
  await page
    .getByRole("radio", { name: "Alexanderplatz · 10178", exact: true })
    .click();
  await page.getByRole("radio", { name: "Bankkarte", exact: true }).click();
  for (const key of ["holder", "number", "expiry", "code"])
    await expect(page.getByTestId(`card-${key}`)).toHaveValue("");
  await fillCard(page);
  await page
    .getByRole("button", { name: "Bestellung bestätigen", exact: true })
    .evaluate((el) => {
      (el as HTMLElement).click();
      (el as HTMLElement).click();
    });
  {
    await expect(page.getByTestId("order-tracking")).toBeVisible();
    await page
      .getByRole("button", { name: "Beleg ansehen", exact: true })
      .click();
  }
  await expect(
    page
      .getByTestId("order-receipt")
      .getByText("Visa •••• 4242", { exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId("card-form")).toHaveCount(0);
  const saved = await readState(page);
  expect(saved.orders).toHaveLength(1);
  expect(saved.orders[0].total).toBe(939);
  for (const secret of [
    "Alex Example",
    "4242424242424242",
    "4242 4242 4242 4242",
    "12/40",
    '"code"',
    '"holder"',
    '"expiry"',
  ])
    expect(JSON.stringify(saved)).not.toContain(secret);
  await page.getByRole("button", { name: "Menü", exact: true }).click();
  await page
    .getByRole("button", { name: "Bestellverlauf", exact: true })
    .click();
  await page.reload();
  await page
    .getByRole("button", {
      name: `Bestellnummer: ${saved.orders[0].reference}`,
      exact: true,
    })
    .click();
  await expect(page.getByText("Visa •••• 4242", { exact: true })).toBeVisible();
  expect((await readState(page)).orders).toHaveLength(1);
  // Check a populated receipt, not only the empty History screen, in all languages.
  for (const language of ["ar", "en", "de"] as const) {
    await detailSettings(page, language);
    const receipt = page.getByTestId("order-receipt");
    await expect(
      receipt.getByText("Visa •••• 4242", { exact: true }),
    ).toBeVisible();
    await expect(
      receipt.getByText(
        {
          ar: "الاستلام والتوصيل غير متاحين حاليًا",
          en: "Pickup and delivery are currently unavailable",
          de: "Abholung und Lieferung derzeit nicht verfügbar",
        }[language],
        { exact: true },
      ),
    ).toBeVisible();
    expect(await receipt.innerText()).not.toMatch(
      /\bdemo\b|prototype|local storage|تجريب|محاكاة/i,
    );
  }
  for (const secret of [
    "Alex Example",
    "4242424242424242",
    "4242 4242 4242 4242",
    "12/40",
  ]) {
    expect(traffic.join("\n")).not.toContain(secret);
    expect(logs.join("\n")).not.toContain(secret);
    expect(await page.locator("body").innerText()).not.toContain(secret);
  }
});
test("settings live only in the drawer, preserve blend choices, and card numbers stay LTR in Arabic dark mode", async ({
  page,
}) => {
  await page.goto("/catalog");
  await expect(
    page.getByRole("button", { name: "Deutsch", exact: true }),
  ).toHaveCount(0);
  await page.getByTestId("catalog-search").fill("بندق");
  await page
    .getByRole("button", {
      name: "Produktdetails · Haselnuss-Kaffeemischung",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("button", { name: "Deutsch", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Darstellung:/ })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "500 g", exact: true }).click();
  await page.getByRole("button", { name: "Fein", exact: true }).click();
  await page
    .getByRole("button", { name: "Wenig Kardamom", exact: true })
    .click();
  await detailSettings(page, "ar", true);
  await expect(
    page.getByRole("button", { name: "ناعمة", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByTestId("detail-action").getByText(/500 g/),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "العربية", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "أضف للسلة", exact: true }).click();
  expect((await readState(page)).cart[0].quotedCents).toBe(1800);
  await page.getByRole("tab", { name: "السلة (1)", exact: true }).click();
  await page.getByRole("radio", { name: /توصيل بالدرون/ }).click();
  await page.getByRole("radio", { name: "بطاقة بنكية", exact: true }).click();
  await fillCard(page);
  await expect(page.getByTestId("card-number")).toHaveCSS("text-align", "left");
  await expect(page.getByTestId("card-number")).toHaveCSS("direction", "ltr");
  await page.getByTestId("card-number").scrollIntoViewIfNeeded();
  await page.screenshot({ path: "../docs/manual-card-ar-dark.png" });
});
test("distinct destination icons, customer copy and navy pins survive location changes", async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.goto("/stores");
  for (const point of ["Kreuzberg", "Charlottenburg"]) {
    await page
      .getByRole("button", {
        name: `${point} · Abholung nicht verfügbar`,
        exact: true,
      })
      .click();
    await page.locator(`.leaflet-marker-icon[title="${point}"]`).click();
    await expect(
      page
        .getByTestId("selected-map-location")
        .getByText(point, { exact: true }),
    ).toBeVisible();
    const colors = await page
      .locator(".bb-map-pin span")
      .evaluateAll((pins) => pins.map((pin) => getComputedStyle(pin).color));
    expect(colors).toHaveLength(5);
    expect(colors.every((color) => color === "rgb(23, 20, 63)")).toBe(true);
  }
  await page.screenshot({ path: "../docs/map-navy-pins.png" });
  await page.getByRole("button", { name: "Menü", exact: true }).click();
  await expect(
    page
      .getByRole("button", { name: "Angebote & Rabatte", exact: true })
      .getByTestId("icon-pricetag-outline"),
  ).toBeVisible();
  await expect(
    page
      .getByRole("button", { name: "Bestellverlauf", exact: true })
      .getByTestId("icon-receipt-outline"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Schließen", exact: true }).click();
  const technical =
    /\bdemo\b|prototype|mock data|local storage|placeholder|Referenzkatalog|تجريب|محاكاة|بيانات المرجع|تخزين محلي/i;
  for (const language of ["de", "ar", "en"] as const) {
    await detailSettings(page, language);
    for (const route of [
      "/catalog",
      "/stores",
      "/cart",
      "/history",
      "/rewards",
      "/offers",
    ]) {
      await page.goto(route);
      // Every direct load restarts Metro's font/asset bootstrap before the menu can mount.
      await expect(
        page.getByRole("button", { name: /^(Menü|القائمة|Menu)$/ }),
      ).toBeVisible({ timeout: 15000 });
      expect(await page.locator("body").innerText()).not.toMatch(technical);
    }
  }
});

for (const language of ["ar", "de", "en"] as const)
  for (const reduce of [false, true]) {
    test(`opening translated overlay ${language} on ${reduce ? "poster" : "video"}`, async ({
      page,
      backend,
    }) => {
      backend.save(backend.customerId, {
        ...backend.read(backend.customerId),
        language,
      });
      await page.emulateMedia({
        reducedMotion: reduce ? "reduce" : "no-preference",
      });
      await page.addInitScript(
        ({ language }) => {
          // Opening uses saved device preferences before online /me completes.
          localStorage.setItem(
            "bon-bondoq:state",
            JSON.stringify({ language, theme: "system" }),
          );
          // Record the short native-style overlay as it is rendered; do not extend launch timing.
          const observer = new MutationObserver(() => {
            const label = document.querySelector(
              '[data-testid="opening-message"]',
            );
            if (!label || !(label as HTMLElement).offsetHeight) return;
            const rect = label.getBoundingClientRect();
            (
              window as unknown as { openingEvidence: unknown }
            ).openingEvidence = {
              text: label.textContent,
              top: rect.top,
              bottom: rect.bottom,
              width: rect.width,
              viewport: innerHeight,
              color: getComputedStyle(label).color,
              background: getComputedStyle(label.parentElement!)
                .backgroundColor,
              poster: !!document.querySelector(
                '[data-testid="opening-scene"] [data-testid="local-video-cover"]',
              ),
              video: !!document.querySelector(
                '[data-testid="opening-scene"] video',
              ),
            };
            observer.disconnect();
          });
          observer.observe(document, { childList: true, subtree: true });
        },
        { language },
      );
      await page.goto("/");
      await expect
        .poll(
          () =>
            page.evaluate(
              () =>
                (window as unknown as { openingEvidence: unknown })
                  .openingEvidence,
            ),
          { timeout: 12000 },
        )
        .toBeTruthy();
      const evidence = await page.evaluate(
        () =>
          (
            window as unknown as {
              openingEvidence: {
                text: string;
                top: number;
                bottom: number;
                width: number;
                viewport: number;
                color: string;
                background: string;
                poster: boolean;
                video: boolean;
              };
            }
          ).openingEvidence,
      );
      expect(evidence.text).toBe(
        {
          ar: "نحضّر قهوتك",
          de: "Wir bereiten deinen Kaffee zu",
          en: "Preparing your coffee",
        }[language],
      );
      expect(evidence.top).toBeGreaterThan(evidence.viewport * 0.7);
      expect(evidence.bottom).toBeLessThanOrEqual(evidence.viewport - 12);
      expect(evidence.color).toBe("rgb(255, 255, 255)");
      expect(evidence.background).toBe("rgba(15, 13, 35, 0.88)");
      expect(evidence.poster).toBe(true);
      expect(evidence.video).toBe(!reduce);
      if (!reduce)
        await page.screenshot({
          path: `../docs/opening-message-${language}.png`,
        });
      // Match the existing nine-second startup fallback and fade on a busy browser.
      await expect(page.getByTestId("opening-scene")).toHaveCount(0, {
        timeout: 11000,
      });
      await expect(
        page.getByRole("button", { name: /^(Menü|القائمة|Menu)$/ }),
      ).toBeVisible();
    });
  }
