import { test } from "node:test";
import { mkdtempSync, unlinkSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { createBackend } from "../../backend/server";
import { deliveryProgress } from "../src/delivery";
import { addToCart } from "../src/domain";
test("SQLite restores the session, delivery timestamp and balance across backend restarts", async () => {
  const temp = mkdtempSync(join(tmpdir(), "bb-sqlite-test-"));
  const db = join(temp, "test.sqlite");
  const start = async () => {
    const b = createBackend(db, {
      weather: async () => ({
        observedAt: Date.now(),
        wind: 1,
        gust: 2,
        precipitation: 0,
        code: 0,
      }),
    });
    await new Promise<void>((resolve) =>
      b.server.listen(0, "127.0.0.1", resolve),
    );
    return b;
  };
  let b = await start(),
    bearer = "";
  async function call(path: string, body?: unknown) {
    const response = await fetch(
      "http://127.0.0.1:" + (b.server.address() as any).port + path,
      {
        method: body ? "POST" : "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + bearer,
        },
        body: JSON.stringify(body),
      },
    );
    return (await response.json()) as any;
  }
  function stop() {
    b.server.close();
    b.server.closeAllConnections();
    b.db.close();
  }
  try {
    const account = await call("/register", {
      name: "Test User",
      email: "restart@example.org",
      phone: "+491512345678",
      password: "restart-test",
      confirmPassword: "restart-test",
    });
    bearer = account.token;
    assert.equal(
      (await call("/forgot", { email: "restart@example.org" })).error,
      "resetUnavailable",
    );
    const state = {
      ...account.state,
      locationChosen: true,
      cart: addToCart([], "coffee-white-mocha", "mitte", null).cart,
    };
    const payload = {
      state,
      id: "restart-order",
      checkout: {
        mode: "drone",
        payment: "card",
        dropoff: "Alexanderplatz · 10178",
      },
      card: { brand: "Visa", last4: "4242" },
    };
    const { order } = await call("/orders", payload);
    assert.equal(order.points, 9);
    stop();
    b = await start();
    const restored = await call("/me");
    assert.deepEqual(restored.state.orders, [order]);
    assert.equal(restored.state.points, 189);
    assert.equal(
      deliveryProgress(
        restored.state.orders[0],
        Date.parse(order.createdAt) + 33000,
      ).stage,
      "trackWay",
    );
    await call("/orders", payload);
    const after = await call("/me");
    assert.equal(after.state.orders.length, 1);
    assert.equal(after.state.points, 189);
    assert.equal(
      deliveryProgress(
        after.state.orders[0],
        Date.parse(order.createdAt) + 60000,
      ).stage,
      "trackDelivered",
    );
  } finally {
    stop();
    unlinkSync(db);
    rmdirSync(temp);
  }
});
