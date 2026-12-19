import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("phone browser uses one origin for opening, registration, account and cart", async ({
  page,
  request,
}) => {
  const result = await request.get("/api/health");
  expect(await result.json()).toEqual({ ok: true });
  expect((await request.get("/api/me")).status()).toBe(401);
  expect((await request.get("/backend/data/bon-bondoq.sqlite")).status()).toBe(
    404,
  );
  const opening = page.waitForResponse(
    (r) => r.url().includes("hazelnut-opening.") && r.url().endsWith(".mp4"),
  );
  await page.goto("/");
  const video = await opening;
  expect(video.ok()).toBe(true);
  const range = await request.get(video.url(), {
    headers: { Range: "bytes=0-99" },
  });
  expect(range.status()).toBe(206);
  expect((await range.body()).length).toBe(100);
  await expect(page.getByTestId("opening-scene")).toHaveCount(0, {
    timeout: 15000,
  });
  await page.getByRole("button", { name: "English", exact: true }).click();
  await page.getByTestId("auth-create-account").click();
  await expect(page.getByText(/Use fictional contact details/)).toBeVisible();
  const email = randomUUID() + "@example.org",
    password = randomUUID();
  for (const [field, value] of Object.entries({
    name: "Class Example",
    email,
    phone: "+493000000000",
    password,
    confirmPassword: password,
  }))
    await page.getByTestId("register-" + field).fill(value);
  const registration = page.waitForResponse(
    (r) =>
      r.url() === new URL("/api/register", page.url()).href &&
      r.request().method() === "POST",
  );
  await page.getByTestId("auth-submit").click();
  expect((await registration).status()).toBe(200);
  await page.getByRole("button", { name: "Mitte", exact: true }).click();
  await expect(page.getByTestId("catalog-search")).toBeVisible();
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.getByTestId("login-email").fill(email);
  await page.getByTestId("login-password").fill(password);
  await page.getByTestId("auth-submit").click();
  await expect(page.getByTestId("catalog-search")).toBeVisible();
  await page.goto("/catalog");
  await page.getByTestId("catalog-search").fill("White mocha");
  const add = page.getByRole("button", { name: "Add to cart", exact: true });
  await expect(add).toHaveCount(1);
  await add.click();
  await page.getByRole("tab", { name: "Cart (1)", exact: true }).click();
  await expect(
    page.getByRole("radio", { name: /Standard delivery/ }),
  ).toBeEnabled();
});
