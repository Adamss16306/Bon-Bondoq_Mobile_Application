import { fillCard } from "./helpers";
import { Page } from "@playwright/test";
import { expect, test } from "./authenticatedFixture";
const readState = (page: Page) =>
  page.evaluate(() =>
    JSON.parse(
      localStorage.getItem(
        "bon-bondoq:state:" + localStorage.getItem("bb-account-id"),
      ) || "{}",
    ),
  );
async function launch(page: Page) {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Menü", exact: true }),
  ).toBeVisible();
}
async function browse(page: Page) {
  await page
    .getByRole("button", { name: "Produkte entdecken", exact: true })
    .first()
    .click();
}
async function menu(page: Page) {
  await page.getByRole("button", { name: /^(Menü|القائمة|Menu)$/ }).click();
}
test("dark favorite, euro price and selected payment stay legible", async ({
  page,
}) => {
  await launch(page);
  await browse(page);
  await page.getByTestId("catalog-search").fill("White mocha");
  await page
    .getByRole("checkbox", { name: "Als Favorit speichern · Weißer Mokka" })
    .click();
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await menu(page);
  await page.getByRole("button", { name: "Dunkel", exact: true }).click();
  await page.getByRole("button", { name: "Schließen", exact: true }).click();
  await expect(
    page.getByRole("checkbox", {
      name: "Aus Favoriten entfernen · Weißer Mokka",
    }),
  ).toBeChecked();
  await expect(page.getByText("4,49 €", { exact: true })).toBeVisible();
  await page.screenshot({ path: "../docs/favorite-dark.png" });
  await page.getByRole("tab", { name: "Warenkorb (1)", exact: true }).click();
  await page.getByRole("radio", { name: /Drohnenlieferung/ }).click();
  await page.getByRole("radio", { name: "Alexanderplatz · 10178" }).click();
  await page.getByRole("radio", { name: "Bankkarte" }).click();
  await expect(page.getByRole("radio", { name: "Bankkarte" })).toBeChecked();
  await expect(page.getByText("Gesamt: 9,39 €", { exact: true })).toBeVisible();
  await page.screenshot({ path: "../docs/payment-dark.png" });
});
test("local video playback, pause behind drawer, RTL drawer and restored focus", async ({
  page,
}) => {
  await launch(page);
  await expect
    .poll(() =>
      page
        .locator("video")
        .evaluateAll((videos) =>
          videos.some(
            (v) =>
              v instanceof HTMLVideoElement &&
              !v.paused &&
              v.readyState >= 2 &&
              v.currentSrc.startsWith(location.origin),
          ),
        ),
    )
    .toBe(true);
  await menu(page);
  await expect
    .poll(() =>
      page
        .locator("video")
        .evaluateAll((videos) =>
          videos.every((v) => v instanceof HTMLVideoElement && v.paused),
        ),
    )
    .toBe(true);
  await expect
    .poll(async () =>
      Math.round((await page.getByTestId("drawer-panel").boundingBox())!.x),
    )
    .toBe(55);
  await page.getByRole("button", { name: "العربية", exact: true }).click();
  await expect
    .poll(async () => (await page.getByTestId("drawer-panel").boundingBox())!.x)
    .toBe(0);
  await page.screenshot({ path: "../docs/drawer-ar.png" });
  await page.mouse.click(385, 400);
  await expect(page.getByTestId("drawer-panel")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "القائمة", exact: true }),
  ).toBeFocused();
  await expect
    .poll(() =>
      page
        .locator("video")
        .evaluateAll((videos) =>
          videos.some((v) => v instanceof HTMLVideoElement && !v.paused),
        ),
    )
    .toBe(true);
  await page.getByRole("tab", { name: "نقاط البيع", exact: true }).click();
  await expect(page.locator("video")).toHaveCount(0);
});
test("German Arabic search → recipe, two grinds, favorites, theme and cold reload", async ({
  page,
}) => {
  await launch(page);
  await browse(page);
  await page.getByTestId("catalog-search").fill("بندق");
  await expect(
    page.getByRole("button", {
      name: "Haselnuss-Kaffeemischung",
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("checkbox", {
      name: "Als Favorit speichern · Haselnuss-Kaffeemischung",
    })
    .click();
  await page
    .getByRole("button", {
      name: "Produktdetails · Haselnuss-Kaffeemischung",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("checkbox", {
      name: "Aus Favoriten entfernen · Haselnuss-Kaffeemischung",
    }),
  ).toBeChecked();
  await page.getByRole("button", { name: "500 g", exact: true }).click();
  await page.getByRole("button", { name: "Fein", exact: true }).click();
  await page
    .getByRole("button", { name: "Wenig Kardamom", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Name der Mischung" })
    .fill("قهوة الصبح");
  await page
    .getByRole("button", { name: "Mischung speichern", exact: true })
    .click();
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await page
    .getByRole("button", {
      name: "Produktdetails · Haselnuss-Kaffeemischung",
      exact: true,
    })
    .click();
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await page.getByRole("tab", { name: "Warenkorb (2)", exact: true }).click();
  await expect(page.getByText("قهوة الصبح", { exact: true })).toBeVisible();
  await expect(
    page.getByText("500 g · Fein · Wenig Kardamom", { exact: true }),
  ).toBeVisible();
  await expect.poll(async () => (await readState(page)).cart?.length).toBe(2);
  await menu(page);
  await page.getByRole("button", { name: "Dunkel", exact: true }).click();
  await page.getByRole("button", { name: "العربية", exact: true }).click();
  await page.getByRole("button", { name: "إغلاق", exact: true }).click();
  await expect.poll(async () => (await readState(page)).language).toBe("ar");
  await page.reload();
  await expect(
    page.getByRole("button", { name: "القائمة", exact: true }),
  ).toBeVisible();
  const stored = await readState(page);
  expect(stored.theme).toBe("dark");
  expect(stored.cart).toHaveLength(2);
  expect(stored.favorites).toContain("demo-hazelnut-blend");
  expect(stored.recipes[0].name).toBe("قهوة الصبح");
  await menu(page);
  await page
    .getByRole("button", { name: "خلطاتي المحفوظة", exact: true })
    .click();
  await page.getByRole("button", { name: "اطلبها مجددًا", exact: true }).click();
  await expect
    .poll(async () => (await readState(page)).cart[0].quantity)
    .toBe(2);
  await page.getByRole("button", { name: "Kreuzberg", exact: true }).click();
  await expect(
    page
      .getByText("الطحنة الناعمة غير متاحة في هذا الفرع", { exact: true })
      .first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "اطلبها مجددًا", exact: true }).click();
  expect((await readState(page)).recipes).toHaveLength(1);
  expect((await readState(page)).cart[0].quantity).toBe(2);
  await page.screenshot({ path: "../docs/recipes-ar-dark.png" });
});

test("pickup and both drone payments preserve validation, totals and confirmation", async ({
  page,
}) => {
  await launch(page);
  for (const scenario of ["pickup", "card", "paypal"] as const) {
    if (scenario === "pickup") await browse(page);
    else
      await page
        .getByRole("button", { name: "Produkte entdecken", exact: true })
        .click();
    await expect(page).toHaveURL(/\/catalog\/?$/);
    await page.getByTestId("catalog-search").fill("White mocha");
    const addMocha = page.getByRole("button", {
      name: "Hinzufügen",
      exact: true,
    });
    await expect(addMocha).toHaveCount(1);
    await addMocha.click();
    await page.getByRole("tab", { name: "Warenkorb (1)", exact: true }).click();
    await expect(
      page.getByText("Gesamt: 4,49 €", { exact: true }).first(),
    ).toBeVisible();
    if (scenario !== "pickup") {
      await page.getByRole("radio", { name: /Drohnenlieferung/ }).click();
      await expect(
        page.getByText("Gesamt: 9,39 €", { exact: true }).first(),
      ).toBeVisible();
      await page
        .getByRole("button", {
          name: "Bestellung bestätigen",
          exact: true,
        })
        .click();
      expect((await readState(page)).cart).toHaveLength(1);
      await expect(
        page.getByText("Lieferpunkt wählen", { exact: true }).last(),
      ).toBeVisible();
      await page
        .getByRole("radio", {
          name:
            scenario === "card"
              ? "Alexanderplatz · 10178"
              : "Hackescher Markt · 10178",
        })
        .click();
      await page
        .getByRole("radio", {
          name: scenario === "card" ? "Bankkarte" : "PayPal",
        })
        .click();
      if (scenario === "card") await fillCard(page);
      await page.screenshot({ path: `../docs/checkout-${scenario}.png` });
      const button = page.getByRole("button", {
        name: "Bestellung bestätigen",
        exact: true,
      });
      await button.evaluate((element) => {
        (element as HTMLElement).click();
        (element as HTMLElement).click();
      });
    } else
      await page
        .getByRole("button", { name: "Bestellung bestätigen", exact: true })
        .click();
    if (scenario !== "pickup") {
      await expect(page.getByTestId("order-tracking")).toBeVisible();
      await page
        .getByRole("tab", { name: "Warenkorb (0)", exact: true })
        .click();
    }
    await expect(
      page.getByText("Dein Warenkorb ist leer", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Es wurde nichts abgebucht", { exact: true }),
    ).toBeVisible();
    const expectedOrders =
      scenario === "pickup" ? 1 : scenario === "card" ? 2 : 3;
    await expect
      .poll(async () => (await readState(page)).orders.length)
      .toBe(expectedOrders);
    const stored = await readState(page);
    expect(stored.points).toBe(180 + 4 + (expectedOrders - 1) * 9);
    expect(stored.cart).toHaveLength(0);
  }
  await page.reload();
  await page.getByRole("tab", { name: "Warenkorb (0)", exact: true }).click();
  await expect(
    page.getByText("Drohnenlieferung · Hackescher Markt · 10178", {
      exact: true,
    }),
  ).toBeVisible();
  await page.screenshot({ path: "../docs/confirmation.png" });
});

test("reduced motion and missing media keep home/search usable, narrow layout", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await launch(page);
  await expect(page.locator("video")).toHaveCount(0);
  // Both the opening and home have a local poster during the brief transition.
  // Assert the home fallback after the opening has actually released the screen.
  await expect(page.getByTestId("opening-scene")).toHaveCount(0);
  await expect(page.getByTestId("local-video-cover")).toBeVisible();
  await page.screenshot({ path: "../docs/home-320-reduced-motion.png" });
  await browse(page);
  await page.getByTestId("catalog-search").fill("NO-SUCH-PRODUCT");
  await expect(
    page.getByText("Keine passenden Produkte an diesem Standort", {
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", {
      name: "Suche und Kategorie zurücksetzen",
      exact: true,
    })
    .click();
  await expect(page.getByTestId("catalog-search")).toHaveValue("");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.route("**/*.mp4*", (route) => route.abort());
  // Router preserves /catalog on reload; return to the actual home route first.
  await page.getByRole("tab", { name: "Startseite", exact: true }).click();
  await page.reload();
  await expect(page.getByTestId("opening-scene")).toHaveCount(0);
  await expect(
    page
      .getByRole("button", { name: "Produkte entdecken", exact: true })
      .first(),
  ).toBeVisible();
  await expect(page.getByTestId("local-video-cover").last()).toBeVisible();
  await browse(page);
  await page.getByTestId("catalog-search").fill("بندق");
  await expect(
    page.getByRole("button", {
      name: "Haselnuss-Kaffeemischung",
      exact: true,
    }),
  ).toBeVisible();
});
