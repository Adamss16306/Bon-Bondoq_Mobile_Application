import { test, expect } from "./authenticatedFixture";
test("diagnose weather transport", async ({ page }) => {
  page.on("request", (r) => {
    if (r.url().includes(":8787"))
      console.log("request", r.method(), new URL(r.url()).pathname);
  });
  page.on("requestfailed", (r) =>
    console.log("failed", new URL(r.url()).pathname, r.failure()?.errorText),
  );
  page.on("response", (r) => {
    if (r.url().includes(":8787"))
      console.log("response", r.status(), new URL(r.url()).pathname);
  });
  page.on("pageerror", (e) => console.log("pageerror", e.message));
  await page.goto("/catalog");
  await page.getByTestId("catalog-search").fill("White mocha");
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await page.getByRole("tab", { name: "Warenkorb (1)", exact: true }).click();
  console.log(
    "direct",
    await page.evaluate(async () => {
      try {
        const r = await fetch("http://localhost:8787/weather?branch=mitte", {
          headers: {
            Authorization: "Bearer " + localStorage.getItem("bb-session"),
          },
        });
        return [r.status, await r.json()];
      } catch (e) {
        return String(e);
      }
    }),
  );
  await expect(
    page.getByRole("radio", { name: /Drohnenlieferung/ }),
  ).toBeEnabled({ timeout: 10000 });
});
