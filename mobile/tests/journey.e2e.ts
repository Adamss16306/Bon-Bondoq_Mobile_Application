import { expect, test } from "./authenticatedFixture";
import { fillCard } from "./helpers";
import { Page } from "@playwright/test";
test.setTimeout(130000);
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
test("small-screen registration, RTL, automatic session and recovery", async ({
  browser,
  backend,
}) => {
  const context = await browser.newContext({
    viewport: { width: 340, height: 690 },
    reducedMotion: "reduce",
  });
  try {
    const page = await context.newPage();
    await page.goto("/");
    await button(page, "العربية").click();
    await button(page, "تغيير المظهر").click();
    await expect(page.getByTestId("login-email")).toBeVisible();
    await expect(page.getByTestId("opening-scene")).toHaveCount(0, {
      timeout: 12000,
    });
    await page.screenshot({ path: "../docs/journey-auth-ar.png" });
    await page.setViewportSize({ width: 320, height: 568 });
    for (const [language, label] of [
      ["العربية", "إنشاء حساب"],
      ["Deutsch", "Konto erstellen"],
      ["English", "Create Account"],
    ]) {
      await button(page, language).click();
      await expect(
        page.getByTestId("auth-create-account"),
      ).toHaveAccessibleName(label);
      await expect(button(page, label)).toBeInViewport({ ratio: 1 });
    }
    await button(page, "Create Account").click();
    const field = (name: string) => page.getByTestId("register-" + name);
    await field("name").fill("آدم Müller");
    await field("email").fill("admin@BONBONDOQ.DE");
    await expect(page.getByText(/This domain is reserved/)).toBeVisible();
    await field("email").fill(" Adam@Example.org ");
    await field("phone").fill("+49 151 12345678");
    await field("password").fill("fresh-customer-123");
    await field("confirmPassword").fill("wrong");
    await expect(page.getByText("Passwords do not match.")).toBeVisible();
    await field("confirmPassword").fill("fresh-customer-123");
    await page.getByTestId("auth-submit").evaluate((el) => {
      (el as HTMLElement).click();
      (el as HTMLElement).click();
    });
    await expect(
      page.getByText("Choose your location", { exact: true }),
    ).toBeVisible();
    await button(page, "Kreuzberg").click();
    await expect(page.getByTestId("catalog-search")).toBeVisible();
    const row = backend.db
      .prepare("SELECT id FROM accounts WHERE email=?")
      .get("adam@example.org")!;
    await expect
      .poll(() => backend.read(String(row.id)).branchId)
      .toBe("kreuzberg");
    await page.reload();
    await expect(page.getByTestId("catalog-search")).toBeVisible();
    await button(page, "Menu").click();
    await button(page, "Sign out").click();
    await button(page, "Forgot password?").click();
    await page.getByTestId("forgot-email").fill("adam@example.org");
    await page.getByTestId("auth-submit").click();
    await page.getByTestId("reset-code").fill(backend.resetCode());
    await page.getByTestId("reset-password").fill("new-test-password");
    await page.getByTestId("reset-confirmPassword").fill("new-test-password");
    await page.getByTestId("auth-submit").click();
    await expect(
      page.getByText("Password changed. Please sign in."),
    ).toBeVisible();
    await page.getByTestId("login-password").fill("new-test-password");
    await page.getByTestId("auth-submit").click();
    await expect(page.getByTestId("catalog-search")).toBeVisible();
  } finally {
    await context.close();
  }
});
test("real-time delivery walkthrough with independent pickup, notifications, receipt and reload", async ({
  page,
  backend,
}) => {
  const id = backend.customerId;
  backend.save(id, { ...backend.read(id), language: "en" });
  backend.db
    .prepare("INSERT INTO profiles VALUES(?,?,?)")
    .run(id, "Adam Example", "+4915112345678");
  await page.goto("/catalog");
  await page.getByTestId("catalog-search").fill("White mocha");
  await button(page, "Add to cart").click();
  await page.getByRole("tab", { name: "Cart (1)", exact: true }).click();
  await page.getByRole("radio", { name: /Drone delivery/ }).click();
  await page
    .getByRole("radio", { name: "Alexanderplatz · 10178", exact: true })
    .click();
  await page.getByRole("radio", { name: "Bank card", exact: true }).click();
  await fillCard(page);
  await expect(page.getByTestId("opening-scene")).toHaveCount(0, {
    timeout: 14000,
  });
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as any).bbSeen = seen;
    let last = "";
    new MutationObserver(() => {
      const text =
        document.querySelector('[data-testid="order-notice"]')?.textContent ??
        "";
      if (text && text !== last) seen.push(text);
      last = text;
    }).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
    });
  });
  await button(page, "Confirm order").click();
  const stage = page.getByTestId("tracking-stage"),
    notice = page.getByTestId("order-notice"),
    drone = page.locator(".bb-drone");
  await expect(stage).toHaveText("Order Confirmed");
  await expect(notice).toContainText("Adam");
  await expect(drone).toHaveAttribute("data-distance", "0");
  const order = backend.read(id).orders[0];
  await page.screenshot({ path: "../docs/journey-start.png" });
  await button(page, "Continue Shopping").click();
  await expect(page.getByTestId("active-order")).toContainText(
    "Order Confirmed",
  );
  await expect(notice).toContainText("making your coffee", { timeout: 9000 });
  await notice.click();
  for (const [index, label] of [
    "Preparing Your Coffee",
    "Packing Your Order",
    "On the Way",
    "Arrived in Your Area",
    "Delivered",
  ].entries()) {
    await expect(stage).toHaveText(label, { timeout: 20000 });
    if (index === 1) await expect(drone).toHaveAttribute("data-distance", "0");
    if (index === 2) {
      await expect
        .poll(async () => Number(await drone.getAttribute("data-distance")), {
          timeout: 11500,
        })
        .toBeGreaterThan(0.35);
      await button(page, "Recenter map").click();
      await page.screenshot({ path: "../docs/journey-flight.png" });
    }
    if (index === 3)
      await expect
        .poll(async () => Number(await drone.getAttribute("data-distance")))
        .toBeGreaterThanOrEqual(0.85);
  }
  await expect(drone).toHaveAttribute("data-distance", "1");
  await expect(page.getByTestId("order-arrived")).toContainText("Adam");
  await expect(page.getByTestId("order-arrived")).toContainText(
    String(order.points),
  );
  await expect(notice).toContainText("Enjoy!");
  const events: string[] = await page.evaluate(() => (window as any).bbSeen);
  expect(events).toHaveLength(6);
  expect(new Set(events).size).toBe(6);
  await page.screenshot({ path: "../docs/journey-end.png" });
  await button(page, "View Receipt").click();
  await expect(page.getByTestId("order-reference")).toContainText(
    order.reference,
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(page.getByTestId("order-receipt")).toContainText("Delivered");
  await expect(page.getByTestId("opening-scene")).toHaveCount(0, {
    timeout: 13000,
  });
  await expect(notice).toHaveCount(0);
  expect(backend.read(id).points).toBe(180 + order.points);
  expect(backend.read(id).orders).toHaveLength(1);
  const recent = {
    ...order,
    id: "second",
    reference: "BB2",
    createdAt: new Date().toISOString(),
  };
  const pickup = {
    ...order,
    mode: "pickup" as const,
    dropoff: "" as const,
    fee: 0,
    id: "third",
    reference: "BB3",
    createdAt: new Date(Date.now() - 17000).toISOString(),
  };
  backend.save(id, { ...backend.read(id), orders: [recent, pickup, order] });
  await page.goto("/");
  const cards = page.getByTestId("active-order");
  await expect(cards).toHaveCount(2);
  await expect(cards.filter({ hasText: "BB3" })).toContainText(
    "Packing Your Order",
  );
  await cards.filter({ hasText: "BB3" }).getByRole("button").click();
  await expect(page.locator(".bb-pin")).toHaveCount(1);
  await expect(drone).toHaveCount(0);
  await expect(page.getByTestId("order-tracking")).not.toContainText(
    "Destination",
  );
  await expect(stage).toHaveText("Ready for Pickup", { timeout: 11000 });
  expect(backend.read(id).points).toBe(180 + order.points);
});
