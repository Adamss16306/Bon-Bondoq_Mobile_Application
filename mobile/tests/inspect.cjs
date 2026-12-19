const { chromium } = require("@playwright/test");
(async () => {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
  await page.goto("http://localhost:8082", {
    waitUntil: "domcontentloaded",
    timeout: 120000,
  });
  await page
    .getByRole("button", { name: "Menü", exact: true })
    .waitFor({ timeout: 90000 });
  await page.waitForTimeout(2500);
  console.log((await page.locator("body").innerText()).slice(0, 1700));
  await page.screenshot({ path: "../docs/home-preview.png" });
  console.log(
    "VIDEO",
    await page.locator("video").evaluateAll((v) =>
      v.map((x) => ({
        src: x.currentSrc,
        paused: x.paused,
        ready: x.readyState,
        error: x.error?.message,
        box: x.getBoundingClientRect().toJSON(),
        opacity: getComputedStyle(x).opacity,
      })),
    ),
  );
  await browser.close();
})();
