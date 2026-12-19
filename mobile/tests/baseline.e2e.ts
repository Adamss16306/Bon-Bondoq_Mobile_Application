import { test, expect } from "@playwright/test";
test.skip("historical pre-fix reproduction: inspect baseline drink detail and reproduce drawer edge mismatch", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForTimeout(2500);
  await page
    .getByRole("button", { name: "Produkte entdecken", exact: true })
    .first()
    .click();
  await page.getByTestId("catalog-search").fill("White mocha");
  await page
    .getByRole("button", { name: "Produktdetails · Weißer Mokka", exact: true })
    .click();
  await expect(
    page.getByText("Weißer Mokka", { exact: true }).last(),
  ).toBeVisible();
  await page.waitForTimeout(600);
  await page.screenshot({ path: "../docs/baseline-drink-detail.png" });
  await page.getByRole("button", { name: "Zurück", exact: true }).click();
  const trigger = await page
    .getByRole("button", { name: "Menü", exact: true })
    .boundingBox();
  await page.getByRole("button", { name: "Menü", exact: true }).click();
  await expect
    .poll(async () =>
      Math.round((await page.getByTestId("drawer-panel").boundingBox())!.x),
    )
    .toBe(0);
  expect(trigger!.x).toBeGreaterThan(250);
  await page.screenshot({ path: "../docs/baseline-drawer-mismatch.png" });
});
