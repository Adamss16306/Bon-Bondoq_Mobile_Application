import { fillCard } from "./helpers";
import { expect, test } from "./authenticatedFixture";
test("purchase from detail with demo card creates one durable receipt", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Produkte entdecken", exact: true })
    .first()
    .click();
  await page.getByTestId("catalog-search").fill("White mocha");
  await page
    .getByRole("button", { name: "Produktdetails · Weißer Mokka", exact: true })
    .click();
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await page.getByRole("tab", { name: "Warenkorb (1)", exact: true }).click();
  await page.getByRole("radio", { name: /Drohnenlieferung/ }).click();
  await page
    .getByRole("radio", { name: "Alexanderplatz · 10178", exact: true })
    .click();
  await page.getByRole("radio", { name: "Bankkarte", exact: true }).click();
  await expect(page.getByTestId("card-form")).toBeVisible();
  await fillCard(page);
  await expect(page.getByText("Gesamt: 9,39 €", { exact: true })).toBeVisible();
  await page.screenshot({ path: "../docs/release-card.png" });
  const confirm = page.getByRole("button", {
    name: "Bestellung bestätigen",
    exact: true,
  });
  await confirm.evaluate((el) => {
    (el as HTMLElement).click();
    (el as HTMLElement).click();
  });
  {
    await expect(page.getByTestId("order-tracking")).toBeVisible();
    await page.getByRole("tab", { name: "Warenkorb (0)", exact: true }).click();
  }
  await expect(
    page.getByText("Dein Warenkorb ist leer", { exact: true }),
  ).toBeVisible();
  const reference = await page.getByTestId("order-reference").innerText();
  await page.getByRole("button", { name: "Menü", exact: true }).click();
  await page
    .getByRole("button", { name: "Bestellverlauf", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: reference, exact: true }),
  ).toHaveCount(1);
  await page.getByRole("button", { name: reference, exact: true }).click();
  await expect(
    page
      .getByTestId("order-receipt")
      .getByText("Gesamt: 9,39 €", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Visa •••• 4242", { exact: true })).toBeVisible();
  await page.screenshot({ path: "../docs/release-receipt.png" });
  await page.reload();
  await page.getByRole("button", { name: "Menü", exact: true }).click();
  await page
    .getByRole("button", { name: "Bestellverlauf", exact: true })
    .click();
  await page.getByRole("button", { name: reference, exact: true }).click();
  await expect(page.getByTestId("order-reference")).toHaveText(reference);
});
test("reward reservation survives restart and failed save, then commits once", async ({
  page,
  backend,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  backend.save(backend.customerId, {
    ...backend.read(backend.customerId),
    points: 500,
  });
  await page.goto("/");
  await page.getByRole("tab", { name: "Treuepunkte", exact: true }).click();
  await page
    .getByRole("button", { name: "Paket in den Warenkorb", exact: true })
    .click();
  await page.getByRole("tab", { name: "Warenkorb (1)", exact: true }).click();
  await page.getByRole("button", { name: "Entfernen", exact: true }).click();
  await page.getByRole("tab", { name: "Treuepunkte", exact: true }).click();
  await page
    .getByRole("button", { name: "Paket in den Warenkorb", exact: true })
    .click();
  await page.reload();
  await page.getByRole("tab", { name: "Warenkorb (1)", exact: true }).click();
  // Persistence now happens on the shared backend. Fail its save boundary once.
  await page.route(
    "**/orders",
    (route) =>
      route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: "saveOrderFailed" }),
      }),
    { times: 1 },
  );
  await page
    .getByRole("button", { name: "Bestellung bestätigen", exact: true })
    .click();
  await expect(
    page
      .getByText(
        "Bestellung konnte nicht bestätigt werden. Warenkorb und Punkte bleiben erhalten. Erneut versuchen.",
        { exact: true },
      )
      .first(),
  ).toBeVisible();
  const before = await page.evaluate(() =>
    JSON.parse(
      localStorage.getItem(
        "bon-bondoq:state:" + localStorage.getItem("bb-account-id"),
      )!,
    ),
  );
  expect(before.points).toBe(500);
  expect(before.cart).toHaveLength(1);
  expect(before.orders).toHaveLength(0);
  await page
    .getByRole("button", { name: "Bestellung bestätigen", exact: true })
    .click();
  await expect(
    page.getByText("Dein Warenkorb ist leer", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Eingelöste Punkte: 500", { exact: true }),
  ).toBeVisible();
  const after = await page.evaluate(() =>
    JSON.parse(
      localStorage.getItem(
        "bon-bondoq:state:" + localStorage.getItem("bb-account-id"),
      )!,
    ),
  );
  expect(after.points).toBe(0);
  expect(after.orders).toHaveLength(1);
  expect(after.orders[0].total).toBe(0);
});
