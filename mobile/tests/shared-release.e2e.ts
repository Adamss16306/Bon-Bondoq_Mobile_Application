import { test as authenticated, expect } from "./authenticatedFixture";
import { Page } from "@playwright/test";
import { fillCard } from "./helpers";
const test = authenticated.extend({
  page: async ({ browser, backend }, provide) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: "reduce",
    });
    backend.save(backend.customerId, {
      ...backend.read(backend.customerId),
      language: "en",
      locationChosen: false,
    });
    await provide(await context.newPage());
    await context.close();
  },
});
test.setTimeout(120000);
async function login(
  page: Page,
  email: string,
  password = "fictional-regression",
) {
  await page.getByRole("button", { name: "English", exact: true }).click();
  await expect(
    page.getByRole("button", { name: /^(Admin|Customer)$/ }),
  ).toHaveCount(0);
  await page.getByTestId("login-email").fill(email);
  await page.getByTestId("login-password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}
async function logout(page: Page) {
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.getByTestId("login-email")).toBeVisible();
}
async function whiteMocha(page: Page) {
  await page.goto("/catalog");
  await page.getByTestId("catalog-search").fill("White mocha");
  await page.getByRole("button", { name: "Add to cart", exact: true }).click();
  await page.getByRole("tab", { name: "Cart (1)", exact: true }).click();
}
test("role login, explicit location, persisted tracking and same-device account isolation", async ({
  page,
  backend,
}) => {
  const b = backend.provision(
    "second@test.invalid",
    "fictional-regression",
    "customer",
  );
  backend.save(b, { ...backend.read(b), language: "en" });
  await page.goto("/");
  await login(page, "regression@test.invalid");
  await expect(
    page.getByText("Choose your location", { exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId("catalog-search")).toHaveCount(0);
  for (const branch of ["Mitte", "Kreuzberg", "Charlottenburg"])
    await expect(
      page.getByRole("button", { name: branch, exact: true }),
    ).toBeVisible();
  await page.getByRole("button", { name: "Mitte", exact: true }).click();
  await expect(page.getByTestId("catalog-search")).toBeVisible();
  await whiteMocha(page);
  await page
    .getByRole("button", { name: "Confirm order", exact: true })
    .click();
  await expect(page.getByTestId("order-receipt")).toBeVisible();
  const order = backend.read(backend.customerId).orders[0];
  expect(backend.read(backend.customerId).points).toBe(184);
  backend.save(backend.customerId, {
    ...backend.read(backend.customerId),
    orders: [
      { ...order, createdAt: new Date(Date.now() - 65000).toISOString() },
    ],
  });
  await page.reload();
  await expect(
    page
      .getByTestId("delivery-timeline")
      .getByText("Ready for Pickup", { exact: true }),
  ).toBeVisible();
  await logout(page);
  await login(page, "second@test.invalid");
  await expect(
    page.getByText("Choose your location", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Kreuzberg", exact: true }).click();
  await page.goto("/history");
  await expect(page.getByTestId("order-reference")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: new RegExp(order.reference) }),
  ).toHaveCount(0);
  await page.goto("/rewards");
  await expect(page.getByText("180 points", { exact: true })).toBeVisible();
  expect(backend.read(b).branchId).toBe("kreuzberg");
  await page.goto("/tracking/" + order.id);
  await expect(
    page
      .getByText("No orders yet", { exact: false })
      .or(page.getByRole("button", { name: "Menu", exact: true }))
      .first(),
  ).toBeVisible();
  await expect(page.getByTestId("order-tracking")).toHaveCount(0);
  await page.goto("/receipt/" + order.id);
  await expect(page.getByTestId("order-receipt")).toHaveCount(0);
  await logout(page);
  await login(page, "regression@test.invalid");
  await expect(
    page.getByRole("button", { name: "Menu", exact: true }),
  ).toBeVisible();
  expect(backend.read(backend.customerId).branchId).toBe("mitte");
  await page.goto("/history");
  await page.getByRole("button", { name: new RegExp(order.reference) }).click();
  await expect(page.getByTestId("order-receipt")).toBeVisible();
  await page.screenshot({ path: "../docs/shared-account-history.png" });
});
test("two browser devices: admin publication, offer deep link, card purchase and delivery progress", async ({
  page,
  backend,
  browser,
}) => {
  const admin = backend.provision(
    "admin@test.invalid",
    "fictional-regression",
    "admin",
  );
  backend.save(admin, { ...backend.read(admin), language: "en" });
  // Fake push transport only: publication/submission are tested, OS receipt is not claimed.
  backend.save(backend.customerId, {
    ...backend.read(backend.customerId),
    promotions: { optedIn: true, demoScheduled: false, used: false },
  });
  backend.db
    .prepare("INSERT INTO devices VALUES(?,?,?)")
    .run("ExpoPushToken[fictional-browser-device]", backend.customerId, "en");
  await page.goto("/");
  await login(page, "admin@test.invalid");
  await expect(
    page.getByRole("button", { name: "Offers & Notifications", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("tab")).toHaveCount(0);
  await page
    .getByRole("textbox", { name: "Expiry (YYYY-MM-DD)", exact: true })
    .fill("2030-12-31");
  await page.getByRole("button", { name: "Create offer", exact: true }).click();
  await expect(
    page.getByText("Opted-in customer devices: 1", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Send", exact: true })
    .evaluate((el) => {
      (el as HTMLElement).click();
      (el as HTMLElement).click();
    });
  await expect(
    page.getByText("Offer published", { exact: true }),
  ).toBeVisible();
  expect(backend.pushMessages).toHaveLength(1);
  const offerId = backend.pushMessages[0].data.offerId;
  await page.screenshot({ path: "../docs/shared-admin-offer.png" });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  const customer = await context.newPage();
  try {
    await customer.goto("/offers?offerId=" + offerId);
    await login(customer, "regression@test.invalid");
    await customer.getByRole("button", { name: "Mitte", exact: true }).click();
    await expect(
      customer.getByText(
        "10% off White mocha in your next order. Delivery fee excluded. One-time offer.",
        { exact: true },
      ),
    ).toBeVisible();
    await customer
      .getByRole("button", { name: "Use offer", exact: true })
      .click();
    await expect(
      customer.getByTestId("detail-action").getByText("€4.04", { exact: true }),
    ).toBeVisible();
    await customer
      .getByRole("button", { name: "Add to cart", exact: true })
      .click();
    await customer.getByRole("tab", { name: "Cart (1)", exact: true }).click();
    await customer.getByRole("radio", { name: /Drone delivery/ }).click();
    await customer
      .getByRole("radio", { name: "Alexanderplatz · 10178", exact: true })
      .click();
    await customer
      .getByRole("radio", { name: "Bank card", exact: true })
      .click();
    await fillCard(customer);
    await expect(
      customer.getByText("Total: €8.94", { exact: true }),
    ).toBeVisible();
    await customer
      .getByRole("button", { name: "Confirm order", exact: true })
      .evaluate((el) => {
        (el as HTMLElement).click();
        (el as HTMLElement).click();
      });
    await expect(customer.getByTestId("order-tracking")).toBeVisible();
    const st = backend.read(backend.customerId);
    expect(st.orders).toHaveLength(1);
    expect(st.points).toBe(188);
    expect(st.orders[0].offerId).toBe(offerId);
    backend.save(backend.customerId, {
      ...st,
      orders: [
        {
          ...st.orders[0],
          createdAt: new Date(Date.now() - 29000).toISOString(),
        },
      ],
    });
    await customer.reload();
    await expect(customer.getByTestId("tracking-stage")).toHaveText(
      "On the Way",
    );
    // Resume directly at the latest stage. No backlog from preparation.
    await expect(customer.getByTestId("order-notice")).toContainText(
      "On the Way",
    );
    await customer.route("https://tile.openstreetmap.org/**", (route) =>
      route.abort(),
    );
    backend.save(backend.customerId, {
      ...backend.read(backend.customerId),
      orders: [
        {
          ...st.orders[0],
          createdAt: new Date(Date.now() - 125000).toISOString(),
        },
      ],
    });
    await customer.reload();
    await expect(customer.getByTestId("tracking-stage")).toHaveText(
      "Delivered",
    );
    await expect(customer.getByTestId("order-notice")).toContainText("Enjoy!");
    await expect(customer.getByTestId("delivery-timeline")).toContainText(
      "Delivered",
    );
    expect(backend.read(backend.customerId).points).toBe(188);
    await expect(
      customer.getByText("In progress", { exact: true }),
    ).toHaveCount(0);
  } finally {
    await context.close();
  }
});
test("weather changes remove drone fee, retain cart and require another explicit confirmation", async ({
  page,
  backend,
}) => {
  await page.goto("/");
  await login(page, "regression@test.invalid");
  await page.getByRole("button", { name: "Mitte", exact: true }).click();
  await whiteMocha(page);
  const drone = page.getByRole("radio", { name: /Drone delivery/ });
  await drone.click();
  await page
    .getByRole("radio", { name: "Alexanderplatz · 10178", exact: true })
    .click();
  await page.getByRole("radio", { name: "PayPal", exact: true }).click();
  backend.setWeather({
    observedAt: Date.now(),
    wind: 30,
    gust: 35,
    precipitation: 0,
    code: 0,
  });
  await page
    .getByRole("button", { name: "Confirm order", exact: true })
    .click();
  await expect(
    page.getByText("Drone delivery is unavailable due to strong winds.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.getByText("Total: €4.49", { exact: true })).toBeVisible();
  await expect(
    page.getByText(
      "Weather changed. Delivery fee removed; confirm another fulfillment method.",
      { exact: true },
    ),
  ).toBeVisible();
  expect(backend.read(backend.customerId).orders).toHaveLength(0);
  expect(backend.read(backend.customerId).cart).toHaveLength(1);
  for (const [weather, message] of [
    [
      { observedAt: Date.now(), wind: 1, gust: 2, precipitation: 1, code: 61 },
      "Drone delivery is unavailable due to precipitation.",
    ],
    [
      {
        observedAt: Date.now() - 3600000,
        wind: 1,
        gust: 2,
        precipitation: 0,
        code: 0,
      },
      "Weather data is stale. Choose standard delivery or pickup, or refresh.",
    ],
    [
      null,
      "Drone weather is unavailable. Choose standard delivery or pickup, or retry.",
    ],
  ] as const) {
    backend.setWeather(weather);
    await page.getByRole("button", { name: "Retry", exact: true }).click();
    await expect(page.getByText(message, { exact: true })).toBeVisible();
    await expect(drone).toBeDisabled();
    expect(backend.read(backend.customerId).orders).toHaveLength(0);
  }
  await page
    .getByRole("button", { name: "Confirm order", exact: true })
    .click();
  await expect(page.getByTestId("order-receipt")).toBeVisible();
  expect(backend.read(backend.customerId).orders[0].mode).toBe("pickup");
});
test("admin receipt QR is decoded through the camera screen; repeats do not create orders", async ({
  page,
  backend,
  browser,
}) => {
  test.setTimeout(90000);
  const admin = backend.provision(
    "qradmin@test.invalid",
    "fictional-regression",
    "admin",
  );
  backend.save(admin, { ...backend.read(admin), language: "en" });
  await page.goto("/");
  await login(page, "qradmin@test.invalid");
  await page
    .getByRole("button", { name: "In-store Purchase QR", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Store receipt reference", exact: true })
    .fill("PAID-QR-001");
  await page
    .getByRole("textbox", { name: "Eligible amount (€)", exact: true })
    .fill("320.00");
  await page
    .getByRole("button", { name: "Record paid purchase", exact: true })
    .click();
  await expect(page.getByTestId("claim-status")).toHaveText("Available");
  const first = backend.db.prepare("SELECT token FROM receipts").get() as {
    token: string;
  };
  await page
    .getByRole("button", { name: "Record paid purchase", exact: true })
    .click();
  expect(backend.db.prepare("SELECT count(*) n FROM receipts").get()?.n).toBe(
    1,
  );
  expect(
    (
      backend.db.prepare("SELECT token FROM receipts").get() as {
        token: string;
      }
    ).token,
  ).toBe(first.token);
  await expect(
    page.getByRole("button", { name: "Record paid purchase", exact: true }),
  ).toBeEnabled();
  const png = await page
    .locator("svg")
    .last()
    .evaluate(async (el) => {
      const image = new Image();
      image.src =
        "data:image/svg+xml;base64," +
        btoa(new XMLSerializer().serializeToString(el));
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 220;
      canvas.getContext("2d")!.drawImage(image, 0, 0, 220, 220);
      return canvas.toDataURL("image/png").split(",")[1];
    });
  await page.screenshot({ path: "../docs/shared-admin-qr.png" });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    permissions: ["camera"],
    reducedMotion: "reduce",
  });
  const customer = await context.newPage();
  await customer.addInitScript(
    ({ png }) => {
      // Synthetic camera frames, decoded by Expo's real web scanner. No scan callback is mocked.
      navigator.mediaDevices.getUserMedia = async () => {
        const c = document.createElement("canvas");
        c.width = c.height = 512;
        const ctx = c.getContext("2d")!;
        const img = new Image();
        img.src = "data:image/png;base64," + png;
        await img.decode();
        const draw = () => {
          ctx.fillStyle = "white";
          ctx.fillRect(0, 0, 512, 512);
          ctx.drawImage(img, 64, 64, 384, 384);
        };
        draw();
        const stream = c.captureStream(10);
        const timer = setInterval(draw, 100);
        stream
          .getTracks()
          .forEach((t) =>
            t.addEventListener("ended", () => clearInterval(timer)),
          );
        return stream;
      };
      navigator.mediaDevices.enumerateDevices = async () => [
        {
          kind: "videoinput",
          deviceId: "fixture-camera",
          label: "Fixture camera",
          groupId: "fixture",
          toJSON: () => ({}),
        },
      ];
    },
    { png },
  );
  try {
    await customer.goto("/");
    await login(customer, "regression@test.invalid");
    await customer.getByRole("button", { name: "Mitte", exact: true }).click();
    await customer.getByRole("tab", { name: "Rewards", exact: true }).click();
    await customer
      .getByRole("button", { name: "Scan receipt QR", exact: true })
      .click();
    await expect(
      customer.getByText("Purchase points added: 320 points", { exact: true }),
    ).toBeVisible({ timeout: 20000 });
    expect(backend.read(backend.customerId).points).toBe(500);
    expect(backend.read(backend.customerId).orders).toHaveLength(0);
    await customer
      .getByRole("button", { name: "Scan again", exact: true })
      .click();
    await expect(
      customer.getByText(
        "These points are already in your balance.: 320 points",
        { exact: true },
      ),
    ).toBeVisible({ timeout: 15000 });
    expect(backend.read(backend.customerId).points).toBe(500);
    await expect(page.getByTestId("claim-status")).toHaveText("Claimed");
    await customer.getByRole("tab", { name: "Rewards", exact: true }).click();
    await customer
      .getByRole("button", { name: "Add package to cart", exact: true })
      .click();
    await customer.getByRole("tab", { name: "Cart (1)", exact: true }).click();
    await customer
      .getByRole("button", { name: "Confirm order", exact: true })
      .click();
    await expect(customer.getByTestId("order-receipt")).toBeVisible();
    expect(backend.read(backend.customerId).points).toBe(0);
    expect(backend.read(backend.customerId).orders[0].redeemedPoints).toBe(500);
  } finally {
    await context.close();
  }
});

test("standard delivery stays available in strong winds with a courier map and a durable receipt", async ({
  page,
  backend,
}) => {
  backend.setWeather({
    observedAt: Date.now(),
    code: 0,
    precipitation: 0,
    wind: 32,
    gust: 52,
  });
  await page.goto("/");
  await login(page, "regression@test.invalid");
  await page.getByRole("button", { name: "Mitte", exact: true }).click();
  await whiteMocha(page);
  await expect(
    page.getByText("Drone delivery is unavailable due to strong winds.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("radio", { name: /Drone delivery/ }),
  ).toBeDisabled();
  await expect(page.getByText(/Wind 32 km/)).toBeVisible();
  const regular = page.getByRole("radio", { name: /Standard delivery/ });
  await regular.click();
  await expect(page.getByText("Total: €7.39", { exact: true })).toBeVisible();
  await page.getByRole("radio", { name: "Store pickup", exact: true }).click();
  await expect(page.getByText("Total: €4.49", { exact: true })).toBeVisible();
  await regular.click();
  await page
    .getByRole("radio", { name: "Hackescher Markt · 10178", exact: true })
    .click();
  await page.getByRole("radio", { name: "PayPal", exact: true }).click();
  await page
    .getByRole("button", { name: "Confirm order", exact: true })
    .click();
  await expect(page.getByTestId("order-tracking")).toContainText(
    "Standard delivery",
  );
  await expect(page.locator(".bb-courier")).toBeVisible();
  await expect(page.locator(".bb-drone")).toHaveCount(0);
  const st = backend.read(backend.customerId);
  expect(st.orders).toHaveLength(1);
  expect(st.orders[0].mode).toBe("standard");
  expect(st.points).toBe(187);
  backend.save(backend.customerId, {
    ...st,
    orders: [
      {
        ...st.orders[0],
        createdAt: new Date(Date.now() - 55000).toISOString(),
      },
    ],
  });
  await page.reload();
  await expect(page.getByTestId("order-arrived")).toContainText("7 points");
  await expect(page.locator(".bb-courier")).toHaveAttribute(
    "data-distance",
    "1",
  );
  await page.getByRole("button", { name: "View Receipt", exact: true }).click();
  const receipt = page.getByTestId("order-receipt");
  await expect(receipt).toContainText("Standard delivery");
  await expect(receipt).toContainText("Hackescher Markt");
  await expect(receipt).toContainText("€2.90");
  await expect(receipt).toContainText("€7.39");
  expect(backend.read(backend.customerId).points).toBe(187);
});
