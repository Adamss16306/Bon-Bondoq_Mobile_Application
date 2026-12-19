import test from "node:test";
import assert from "node:assert/strict";
import { createBackend } from "../../backend/server";
import { addToCart } from "../src/domain";
import { weatherDecision } from "../src/weather/decision";
import {
  deliveryProgress,
  interpolateRoute,
  routePoints,
} from "../src/delivery";
test("weather decision fails closed for stale/missing data, wind/gusts, rain and storms", () => {
  const now = Date.now(),
    w = { observedAt: now, wind: 5, gust: 10, precipitation: 0, code: 0 };
  assert.equal(weatherDecision(w, now), "weatherGood");
  assert.equal(weatherDecision(null), "weatherUnavailable");
  for (const [patch, expected] of [
    [{ wind: 25 }, "weatherWind"],
    [{ gust: 40 }, "weatherWind"],
    [{ precipitation: 0.5 }, "weatherRain"],
    [{ code: 95 }, "weatherStorm"],
    [{ observedAt: now - 1800001 }, "weatherStale"],
    [{ gust: NaN }, "weatherUnavailable"],
  ] as const)
    assert.equal(weatherDecision({ ...w, ...patch }, now), expected);
});
test("delivery stages derive from persisted time and completed stays completed", () => {
  const order = { createdAt: "2026-12-09T12:00:00Z", mode: "drone" as const },
    now = Date.parse(order.createdAt);
  const at = (seconds: number) => deliveryProgress(order, now + seconds * 1000);
  for (const [second, stage] of [
    [0, "trackConfirmed"],
    [5, "trackPreparing"],
    [15, "trackPacking"],
    [25, "trackWay"],
    [40, "trackNear"],
    [50, "trackDelivered"],
  ] as const) {
    assert.equal(at(second).stage, stage);
    if (second) assert.notEqual(at(second - 0.001).stage, stage);
  }
  assert.equal(at(25).distance, 0);
  assert.equal(at(40).distance, 0.85);
  assert.equal(at(50).distance, 1);
  assert.equal(at(999999).active, false);
  assert.equal(at(999999).stage, "trackDelivered");
  for (let t = 25; t < 50; t += 0.1)
    assert.ok(at(t).distance <= at(t + 0.1).distance);
  const second = { ...order, createdAt: new Date(now + 30000).toISOString() };
  assert.equal(deliveryProgress(second, now + 50000).stage, "trackPacking");
  const pickup = { ...order, mode: "pickup" as const };
  assert.deepEqual(
    [0, 5, 15, 25].map((t) => deliveryProgress(pickup, now + t * 1000).stage),
    ["trackConfirmed", "trackPreparing", "pickupPacking", "trackReady"],
  );
  assert.equal(deliveryProgress(pickup, now + 90000).distance, 0);
  const { branch, destination } = routePoints({
    ...order,
    branchId: "kreuzberg",
    dropoff: "Alexanderplatz · 10178",
  } as Parameters<typeof routePoints>[0]);
  assert.equal(destination?.id, "alexanderplatz");
  assert.equal(branch.id, "kreuzberg");
  for (const [t, point] of [
    [0, branch],
    [50, destination!],
  ] as const)
    assert.deepEqual(interpolateRoute(branch, destination!, at(t).distance), {
      latitude: point.latitude,
      longitude: point.longitude,
    });
});
test("real HTTP backend enforces roles, account ownership, idempotent orders, offers and atomic QR claims", async () => {
  let badWeather = false,
    pushCount = 0;
  const b = createBackend(":memory:", {
    weather: async () =>
      badWeather
        ? null
        : {
            observedAt: Date.now(),
            wind: 1,
            gust: 2,
            precipitation: 0,
            code: 0,
          },
    push: async (m) => {
      pushCount += m.length;
      return m.map(() => ({ status: "ok", id: "ticket" }));
    },
  });
  const admin = b.provision(
      "admin@test.invalid",
      "fictional-password",
      "admin",
    ),
    a = b.provision("a@test.invalid", "fictional-password", "customer"),
    c = b.provision("b@test.invalid", "fictional-password", "customer");
  await new Promise<void>((r) => b.server.listen(0, "127.0.0.1", r));
  const base = "http://127.0.0.1:" + (b.server.address() as any).port;
  async function call(
    path: string,
    token = "",
    body?: any,
    method = body === undefined ? "GET" : "POST",
  ) {
    const r = await fetch(base + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    return { status: r.status, data: (await r.json()) as any };
  }
  try {
    assert.equal(
      (
        await call("/login", "", {
          email: "a@test.invalid",
          password: "fictional-password",
          entry: "admin",
        })
      ).data.user.role,
      "customer",
    );
    const login = async (email: string) =>
      (await call("/login", "", { email, password: "fictional-password" })).data
        .token;
    const at = await login("a@test.invalid"),
      bt = await login("b@test.invalid"),
      ad = await login("admin@test.invalid");
    assert.equal((await call("/admin/receipts", at)).status, 403);
    const st = { ...b.read(a), locationChosen: true };
    st.cart = addToCart([], "coffee-white-mocha", "mitte", null).cart;
    const forged = { ...st, points: 99999, orders: [{ id: "stolen" }] };
    await call("/draft", at, forged, "PUT");
    assert.equal(b.read(a).points, 180);
    assert.equal(b.read(a).orders.length, 0);
    await call("/consent", at, { enabled: true });
    await call("/device", at, {
      token: "ExpoPushToken[fictional-test-device]",
    });
    const offer = (
      await call("/admin/offers", ad, {
        productId: "coffee-white-mocha",
        percent: 10,
        expiresAt: new Date(Date.now() + 60000).toISOString(),
      })
    ).data;
    await Promise.all([
      call("/admin/send", ad, { id: offer.id }),
      call("/admin/send", ad, { id: offer.id }),
    ]);
    assert.equal(pushCount, 1);
    const current = {
      ...b.read(a),
      activeOffer: { ...offer, published: true },
    };
    const payload = {
      id: "one-order",
      state: current,
      checkout: {
        mode: "drone",
        payment: "card",
        dropoff: "Alexanderplatz · 10178",
      },
      card: { brand: "Visa", last4: "4242" },
    };
    badWeather = true;
    assert.equal(
      (await call("/orders", at, payload)).data.error,
      "weatherUnavailable",
    );
    assert.equal(b.read(a).cart.length, 1);
    badWeather = false;
    const orders = await Promise.all([
      call("/orders", at, payload),
      call("/orders", at, payload),
    ]);
    assert.equal(orders[0].status, 200);
    assert.equal(b.read(a).orders.length, 1);
    assert.equal(b.read(a).orders[0].total, 894);
    assert.equal(b.read(a).points, 188);
    assert.equal(b.read(a).orders[0].paymentLabel.en, "Visa •••• 4242");
    assert.equal((await call("/orders/one-order", bt)).status, 404);
    assert.equal((await call("/orders", bt)).data.length, 0);
    assert.equal(b.read(c).points, 180);
    const purchase = {
      branch: "mitte",
      reference: "receipt-123",
      amount: 32000,
    };
    const receipt = (await call("/admin/receipts", ad, purchase)).data,
      again = (await call("/admin/receipts", ad, purchase)).data;
    assert.equal(receipt.token, again.token);
    const claims = await Promise.all([
      call("/claim", at, { token: receipt.token }),
      call("/claim", bt, { token: receipt.token }),
    ]);
    assert.deepEqual(claims.map((x) => x.status).sort(), [200, 409]);
    const winner = claims[0].status === 200 ? at : bt;
    const id = winner === at ? a : c;
    const balance = b.read(id).points;
    assert.equal(
      (await call("/claim", winner, { token: receipt.token })).data.repeated,
      true,
    );
    assert.equal(b.read(id).points, balance);
    assert.equal(
      (await call("/claim", at, { token: "invalid" })).data.error,
      "claimInvalid",
    );
    const expired = (
      await call("/admin/receipts", ad, { ...purchase, reference: "expired" })
    ).data;
    b.db.prepare("UPDATE receipts SET expires=0 WHERE id=?").run(expired.id);
    assert.equal(
      (await call("/claim", at, { token: expired.token })).data.error,
      "claimExpired",
    );
    assert.equal(b.read(a).orders.length, 1);
    assert.equal(b.read(c).orders.length, 0);
    assert.ok(admin);
  } finally {
    await new Promise<void>((r) => b.server.close(() => r()));
    b.db.close();
  }
});

test("standard HTTP checkout bypasses unavailable weather, rejects invalid card and mode, and commits once", async () => {
  let weatherCalls = 0;
  const b = createBackend(":memory:", {
    weather: async () => {
      weatherCalls++;
      return null;
    },
  });
  try {
    const email = "standard@example.org",
      password = "only-for-this-test";
    const id = b.provision(email, password, "customer");
    await new Promise<void>((resolve) =>
      b.server.listen(0, "127.0.0.1", resolve),
    );
    const base = "http://127.0.0.1:" + (b.server.address() as any).port;
    let token = "";
    async function post(path: string, body: unknown) {
      const response = await fetch(base + path, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify(body),
      });
      return (await response.json()) as any;
    }
    token = (await post("/login", { email, password })).token;
    const state = {
      ...b.read(id),
      locationChosen: true,
      cart: addToCart([], "coffee-white-mocha", "mitte", null).cart,
    };
    const checkout = {
      mode: "standard",
      payment: "card",
      dropoff: "Alexanderplatz · 10178",
    };
    const payload = { state, checkout, id: "normal-checkout", fee: 0 };
    assert.equal((await post("/orders", payload)).error, "invalidInput");
    assert.equal(
      (
        await post("/orders", {
          ...payload,
          checkout: { ...checkout, mode: "invalid" },
        })
      ).error,
      "invalidInput",
    );
    assert.equal(b.read(id).orders.length, 0);
    const body = { ...payload, card: { brand: "Visa", last4: "4242" } };
    const { order } = await post("/orders", body);
    await post("/orders", body);
    assert.equal(weatherCalls, 0);
    assert.equal(order.mode, "standard");
    assert.equal(order.total, 739);
    assert.equal(order.fee, 290);
    assert.equal(b.read(id).points, 187);
    assert.equal(b.read(id).orders.length, 1);
    assert.equal(routePoints(order).destination?.id, "alexanderplatz");
    const start = Date.parse(order.createdAt);
    assert.equal(deliveryProgress(order, start + 30000).stage, "trackWay");
    assert.equal(
      deliveryProgress(order, start + 50000).stage,
      "trackDelivered",
    );
  } finally {
    b.server.close();
    b.server.closeAllConnections();
    b.db.close();
  }
});
