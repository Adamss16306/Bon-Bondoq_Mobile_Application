import { fillCard, detailSettings } from "./helpers";
import { expect, test } from "./authenticatedFixture";
test("drink and blend details remain complete on a small phone in German and Arabic", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Produkte entdecken", exact: true })
    .first()
    .click();
  await page.getByTestId("catalog-search").fill("White mocha");
  await page
    .getByRole("button", { name: "Produktdetails · Weißer Mokka", exact: true })
    .click();
  await expect(
    page.getByText(
      "Weißer Mokka aus unserer Kaffeeauswahl, im charakteristischen Bon & Bondoq Becher.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(
    page
      .getByTestId("detail-action")
      .getByRole("button", { name: "Hinzufügen", exact: true }),
  ).toBeInViewport();
  await page.screenshot({ path: "../docs/release-detail-drink-de.png" });
  await detailSettings(page, "ar");
  await expect(
    page.getByText("وايت موكا من تشكيلة القهوة، في كوب بن وبندق المميز.", {
      exact: true,
    }),
  ).toBeVisible();
  await page.screenshot({ path: "../docs/release-detail-drink-ar.png" });
  await page.getByRole("button", { name: "رجوع", exact: true }).click();
  await page.getByTestId("catalog-search").fill("بندق");
  await page
    .getByRole("button", {
      name: "تفاصيل المنتج · خلطة بن وبندق",
      exact: true,
    })
    .click();
  await detailSettings(page, "de");
  await page.getByRole("button", { name: "500 g", exact: true }).click();
  await page.getByRole("button", { name: "Fein", exact: true }).click();
  await page
    .getByRole("button", { name: "Wenig Kardamom", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Name der Mischung", exact: true })
    .fill("قهوة الصبح");
  await page
    .getByRole("button", { name: "Mischung speichern", exact: true })
    .click();
  await expect(
    page.getByTestId("detail-action").getByText("18,00 €", { exact: true }),
  ).toBeInViewport();
  await page.screenshot({ path: "../docs/release-detail-blend-de.png" });
  await detailSettings(page, "ar", true);
  await expect(
    page.getByTestId("detail-action").getByText(/500 g/),
  ).toBeVisible();
  await page.screenshot({ path: "../docs/release-detail-blend-ar-dark.png" });
  await page
    .getByTestId("detail-action")
    .getByRole("button", { name: "أضف للسلة", exact: true })
    .click();
  await page.getByRole("tab", { name: "السلة (1)", exact: true }).click();
  await expect(page.getByText("قهوة الصبح", { exact: true })).toBeVisible();
  const saved = await page.evaluate(() =>
    JSON.parse(
      localStorage.getItem(
        "bon-bondoq:state:" + localStorage.getItem("bb-account-id"),
      )!,
    ),
  );
  expect(saved.cart[0].options).toEqual({
    weight: "500",
    grind: "fine",
    cardamom: "light",
  });
  expect(saved.cart[0].quotedCents).toBe(1800);
  expect(saved.theme).toBe("dark");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("offer preview states native requirement; eligible fixture gets exactly advertised cart discount", async ({
  page,
  backend,
}) => {
  await page.goto("/offers");
  await expect(
    page.getByText(
      "Öffne die App auf deinem Handy, um Mitteilungen zu aktivieren.",
      { exact: true },
    ),
  ).toBeVisible();
  await page
    .getByRole("button", {
      name: "Angebote aktivieren",
      exact: true,
    })
    .click();
  await expect(
    page
      .getByText(
        "Öffne die App auf deinem Handy, um Mitteilungen zu aktivieren.",
        { exact: true },
      )
      .last(),
  ).toBeVisible();
  // Published shared-offer fixture tests pricing/UI, not OS delivery.
  backend.activateOffer();
  await page.reload();
  await page
    .getByRole("button", { name: "Produktdetails · Weißer Mokka", exact: true })
    .click();
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await page.getByRole("tab", { name: "Warenkorb (1)", exact: true }).click();
  await expect(page.getByText("Gesamt: 4,04 €", { exact: true })).toBeVisible();
  await page.getByRole("radio", { name: /Drohnenlieferung/ }).click();
  await expect(page.getByText("Gesamt: 8,94 €", { exact: true })).toBeVisible();
  await page
    .getByRole("radio", { name: "Alexanderplatz · 10178", exact: true })
    .click();
  await page.getByRole("radio", { name: "Bankkarte", exact: true }).click();
  await fillCard(page);
  await page
    .getByRole("button", {
      name: "Bestellung bestätigen",
      exact: true,
    })
    .click();
  {
    await expect(page.getByTestId("order-tracking")).toBeVisible();
    await page
      .getByRole("button", { name: "Beleg ansehen", exact: true })
      .click();
  }
  await expect(
    page
      .getByTestId("order-receipt")
      .getByText("Angebot von Bon & Bondoq: −0,45 €", { exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: "../docs/release-offer-receipt.png" });
});
test("blocked map tiles preserve location selection and shopping action", async ({
  page,
}) => {
  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.abort(),
  );
  // Authentication and the lazy Leaflet import precede the first tile request.
  // Start the UI assertion only once the injected network failure has occurred.
  const blockedTile = page.waitForEvent("requestfailed", {
    predicate: (request) =>
      request.url().startsWith("https://tile.openstreetmap.org/"),
  });
  await page.goto("/stores");
  await blockedTile;
  await expect(
    page.getByText(
      "Die Karte konnte nicht angezeigt werden. Wähle einen Standort aus der Liste.",
      { exact: true },
    ),
  ).toBeVisible();
  await page
    .getByRole("button", {
      name: "Charlottenburg · Abholung nicht verfügbar",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "Sortiment ansehen", exact: true })
    .click();
  await expect(page.getByTestId("catalog-search")).toBeVisible();
});
