import { test as base, expect } from "@playwright/test";
import { createBackend } from "../../backend/server";
import { demoOffer } from "../src/data/offer";
import { Weather } from "../src/weather/decision";
export { expect };
export const test = base.extend<{
  backend: ReturnType<typeof createBackend> & {
    customerId: string;
    resetCode: () => string;
    activateOffer: () => void;
    setWeather: (weather: Weather | null | "good") => void;
    pushMessages: any[];
  };
}>({
  backend: async ({ browserName }, provide) => {
    if (!browserName) throw new Error("Browser required");
    let weather: Weather | null | "good" = "good";
    const pushMessages: any[] = [];
    let recovery = "";
    const b = createBackend(":memory:", {
      deliverReset: (_, code) => {
        recovery = code;
      },
      push: async (messages) => {
        pushMessages.push(...messages);
        return messages.map(() => ({ status: "ok", id: "fixture-ticket" }));
      },
      weather: async () =>
        weather === "good"
          ? {
              observedAt: Date.now(),
              wind: 1,
              gust: 2,
              precipitation: 0,
              code: 0,
            }
          : weather,
    });
    const id = b.provision(
      "regression@test.invalid",
      "fictional-regression",
      "customer",
    );
    b.save(id, { ...b.read(id), locationChosen: true });
    await new Promise<void>((r) => b.server.listen(8787, "127.0.0.1", r));
    await provide({
      ...b,
      customerId: id,
      resetCode: () => recovery,
      setWeather: (value) => {
        weather = value;
      },
      pushMessages,
      activateOffer: () => {
        const o = {
          ...demoOffer,
          published: true,
          expiresAt: new Date(Date.now() + 86400000).toISOString(),
        };
        b.db
          .prepare("INSERT OR REPLACE INTO offers VALUES(?,?)")
          .run(o.id, JSON.stringify(o));
        b.save(id, {
          ...b.read(id),
          activeOffer: o,
          promotions: { optedIn: true, demoScheduled: false, used: false },
        });
      },
    });
    // Browser navigations can leave HTTP connections open after assertions finish.
    // Stop accepting requests first, then release test-only connections before SQLite.
    const closed = new Promise<void>((resolve, reject) =>
      b.server.close((error) => (error ? reject(error) : resolve())),
    );
    b.server.closeAllConnections();
    await closed;
    b.db.close();
  },
  page: async ({ page, backend }, provide) => {
    const response = await fetch("http://127.0.0.1:8787/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "regression@test.invalid",
        password: "fictional-regression",
      }),
    });
    const { token } = (await response.json()) as any;
    await page.addInitScript(
      ({ token, id }) => {
        localStorage.setItem("bb-session", token);
        localStorage.setItem("bb-account-id", id);
      },
      { token, id: backend.customerId },
    );
    await provide(page);
  },
});
