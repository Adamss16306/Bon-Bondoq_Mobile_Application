import test from "node:test";
import assert from "node:assert/strict";
import {
  addToCart,
  addReward,
  reservedPoints,
  availability,
  changeBranch,
  checkoutIssues,
  confirmOrder,
  lineKey,
  normalize,
  reorderRecipe,
  reviewCart,
  searchProducts,
  totals,
  unitPrice,
} from "../src/domain";
import { defaultOptions, products } from "../src/data/catalog";
import { hydrateState, initialState } from "../src/state/storage";
import { AppState, Checkout, Options, Recipe } from "../src/types";
import { demoOffer, offerEligible, offerText } from "../src/data/offer";
import {
  enablePromotion,
  disablePromotion,
  PromotionPort,
} from "../src/notifications/workflow";
const fresh = (): AppState => structuredClone(initialState);
const pickup: Checkout = { mode: "pickup", payment: "", dropoff: "" };

test("legacy BB timestamp IDs survive migration with stable readable references", () => {
  const state = {
    ...fresh(),
    cart: addToCart([], "coffee-white-mocha", "mitte", null).cart,
  };
  const result = confirmOrder(state, pickup, "BB-1796600000000-abc12");
  const old = JSON.parse(JSON.stringify(result.state));
  old.version = 1;
  delete old.orders[0].reference;
  delete old.orders[0].branchLabel;
  delete old.orders[0].paymentLabel;
  delete old.orders[0].items[0].optionLabels;
  const migrated = hydrateState(JSON.stringify(old));
  assert.equal(migrated.orders[0].id, "BB-1796600000000-abc12");
  assert.match(migrated.orders[0].reference, /^BB-L[A-Z0-9]{7}$/);
  assert.equal(
    hydrateState(JSON.stringify(migrated)).orders[0].reference,
    migrated.orders[0].reference,
  );
});
test("receipt names, options and prices remain snapshots after catalog mutation", () => {
  const product = products.find((p) => p.id === "demo-hazelnut-blend")!;
  const before = { cents: product.cents, name: { ...product.name } };
  const state = {
    ...fresh(),
    cart: addToCart(
      [],
      product.id,
      "mitte",
      { weight: "500", grind: "fine", cardamom: "light" },
      "قهوة الصبح",
    ).cart,
  };
  const order = confirmOrder(state, pickup, "snapshot").order!;
  try {
    product.cents = 9999;
    product.name.de = "Changed";
    assert.equal(order.items[0].unitCents, 1800);
    assert.equal(order.items[0].name.de, before.name.de);
    assert.equal(
      order.items[0].optionLabels.de,
      "500 g · Fein · Wenig Kardamom",
    );
  } finally {
    product.cents = before.cents;
    product.name = before.name;
  }
});
test("reward reservation cannot be duplicated or overdrawn and commits only with order", () => {
  let state = { ...fresh(), points: 500 };
  state = addReward(state).state;
  assert.equal(state.points, 500);
  assert.equal(reservedPoints(state.cart), 500);
  assert.equal(addReward(state).issue, "rewardInCart");
  state = hydrateState(JSON.stringify(state));
  assert.equal(state.cart[0].rewardPoints, 500);
  const removed = { ...state, cart: [] };
  assert.equal(addReward(removed).state.cart.length, 1);
  const missing = confirmOrder(
    state,
    { mode: "drone", dropoff: "", payment: "" },
    "failure",
  );
  assert.equal(missing.state, state);
  assert.equal(state.points, 500);
  const result = confirmOrder(state, pickup, "reward");
  assert.equal(result.state.points, 0);
  assert.equal(result.order?.redeemedPoints, 500);
  assert.equal(result.order?.total, 0);
  assert.equal(
    confirmOrder(result.state, pickup, "reward").state,
    result.state,
  );
  assert(
    checkoutIssues(
      { ...state, cart: state.cart.map((x) => ({ ...x, quantity: 2 })) },
      pickup,
    ).includes("reviewNeeded"),
  );
  assert.equal(addReward({ ...fresh(), points: 499 }).issue, "notEnough");
});
test("one offer source produces translated promise, 45-cent discount and one-time receipt", () => {
  const state = {
    ...fresh(),
    promotions: { optedIn: true, demoScheduled: true, used: false },
    cart: addToCart([], demoOffer.productId, "mitte", null).cart,
  };
  assert(offerEligible(state));
  for (const language of ["ar", "de", "en"] as const)
    assert(offerText(language).includes("10"));
  assert.equal(totals(state.cart, "drone", false, true).total, 894);
  const result = confirmOrder(
    state,
    { mode: "drone", dropoff: "Alexanderplatz · 10178", payment: "card" },
    "promo",
  );
  assert.equal(result.order?.offerDiscount, 45);
  assert.equal(result.order?.fee, 490);
  assert.equal(result.order?.points, 8);
  assert(result.state.promotions.used);
  assert.equal(
    offerEligible(hydrateState(JSON.stringify(result.state))),
    false,
  );
  assert.equal(
    totals(state.cart, "drone", false, offerEligible(result.state)).total,
    939,
  );
});
test("notification workflow handles denial, durable scheduling, relaunch dedupe and opt out", async () => {
  let state = fresh(),
    schedules = 0,
    cancels = 0,
    allowed = false;
  const store = {
    read: () => state,
    commit: async (fn: (s: AppState) => AppState) => {
      state = fn(state);
      return true;
    },
  };
  const port: PromotionPort = {
    permission: async () => allowed,
    schedule: async () => {
      schedules++;
    },
    cancel: async () => {
      cancels++;
    },
  };
  assert.equal(await enablePromotion(store, port), "notificationDenied");
  assert.equal(schedules, 0);
  assert.equal(state.promotions.optedIn, false);
  allowed = true;
  assert.equal(await enablePromotion(store, port), "offerScheduled");
  assert.equal(schedules, 1);
  state = hydrateState(JSON.stringify(state));
  await enablePromotion(store, port);
  assert.equal(schedules, 1);
  assert.equal(await disablePromotion(store, port), "offersDisabled");
  assert.equal(cancels, 1);
  assert.equal(state.promotions.optedIn, false);
});
test("notification storage failure schedules nothing; scheduling failure allows explicit retry", async () => {
  let state = fresh(),
    count = 0;
  const port: PromotionPort = {
    permission: async () => true,
    schedule: async () => {
      count++;
      throw Error("OS unavailable");
    },
    cancel: async () => {},
  };
  assert.equal(
    await enablePromotion(
      { read: () => state, commit: async () => false },
      port,
    ),
    "storageError",
  );
  assert.equal(count, 0);
  assert.equal(
    await enablePromotion(
      {
        read: () => state,
        commit: async (fn) => {
          state = fn(state);
          return true;
        },
      },
      port,
    ),
    "notificationFailed",
  );
  assert.equal(count, 1);
  assert.equal(state.promotions.demoScheduled, false);
  assert.equal(state.promotions.optedIn, true);
});
const fine: Options = { weight: "500", grind: "fine", cardamom: "light" };
const recipe: Recipe = {
  id: "r1",
  name: "قهوة الصبح",
  productId: "demo-hazelnut-blend",
  options: fine,
};
test("Arabic search in German catalog ignores marks and case, keeps branch/category scope", () => {
  const matches = searchProducts("بَنْدُق", 0, "mitte");
  assert(matches.some((p) => p.name.de.includes("Haselnuss")));
  assert(
    searchProducts("WHITE MOCHA", 4, "mitte").some(
      (p) => p.id === "coffee-white-mocha",
    ),
  );
  assert.equal(searchProducts("White mocha", 2, "mitte").length, 0);
  assert.equal(searchProducts("Oreo", 0, "kreuzberg").length, 0);
  assert.equal(normalize("بَـنْدُق"), "بندق");
});
test("stable unique product IDs and complete translations", () => {
  assert.equal(new Set(products.map((p) => p.id)).size, products.length);
  products.forEach((p) => {
    assert(p.name.ar && p.name.de && p.name.en);
    assert(Number.isInteger(p.cents));
  });
});
test("same combination merges, different grind/weight/cardamom creates independent line", () => {
  let cart = addToCart([], recipe.productId, "mitte", fine, recipe.name).cart;
  cart = addToCart(cart, recipe.productId, "mitte", {
    cardamom: "light",
    grind: "fine",
    weight: "500",
  }).cart;
  assert.equal(cart.length, 1);
  assert.equal(cart[0].quantity, 2);
  for (const options of [
    { ...fine, grind: "medium" as const },
    { ...fine, weight: "250" as const },
    { ...fine, cardamom: "extra" as const },
  ])
    cart = addToCart(cart, recipe.productId, "mitte", options).cart;
  assert.equal(cart.length, 4);
  assert.equal(new Set(cart.map(lineKey)).size, 4);
});
test("price calculated in integer cents for branch, weight and cardamom", () => {
  assert.equal(unitPrice(recipe.productId, "mitte", fine), 1800);
  assert.equal(
    unitPrice(recipe.productId, "kreuzberg", { ...fine, grind: "medium" }),
    1900,
  );
});
test("saved recipe survives serialized cold start with exact user name and options", () => {
  const s = {
    ...fresh(),
    recipes: [recipe],
    favorites: [recipe.productId],
    language: "ar" as const,
    theme: "dark" as const,
    cart: addToCart([], recipe.productId, "mitte", fine, recipe.name).cart,
  };
  const restored = hydrateState(JSON.stringify(s));
  assert.deepEqual(restored, s);
  const reordered = reorderRecipe(restored, restored.recipes[0]);
  assert.equal(reordered.cart[0].quantity, 2);
  assert.deepEqual(reordered.cart[0].options, fine);
});
test("recipe unavailable grind fails with specific reason and preserves recipe/cart", () => {
  const state = {
    ...fresh(),
    branchId: "kreuzberg" as const,
    recipes: [recipe],
  };
  const result = reorderRecipe(state, recipe);
  assert.equal(result.issue, "fineUnavailable");
  assert.deepEqual(state.recipes, [recipe]);
  assert.equal(result.cart, state.cart);
  assert.equal(
    availability(recipe.productId, "charlottenburg", {
      ...fine,
      cardamom: "extra",
    }),
    "cardamomUnavailable",
  );
});
test("branch change retains lines and favorites, requires review, uses current prices", () => {
  let state = {
    ...fresh(),
    favorites: [recipe.productId],
    cart: addToCart([], recipe.productId, "mitte", defaultOptions).cart,
  };
  state = changeBranch(state, "kreuzberg");
  assert.equal(state.cart.length, 1);
  assert.equal(state.cart[0].review, true);
  assert(checkoutIssues(state, pickup).includes("reviewNeeded"));
  state.cart = reviewCart(state.cart);
  assert.equal(state.cart[0].quotedCents, 900);
  assert.equal(checkoutIssues(state, pickup).length, 0);
  assert.deepEqual(state.favorites, [recipe.productId]);
});
test("White mocha acceptance totals 449 pickup / 939 drone / 449 back to pickup", () => {
  const cart = addToCart([], "coffee-white-mocha", "mitte", null).cart;
  assert.equal(totals(cart, "pickup").total, 449);
  assert.equal(totals(cart, "drone").total, 939);
  assert.equal(totals(cart, "pickup").fee, 0);
  cart[0].quantity = 3;
  assert.equal(totals(cart, "drone").total, 1837);
});
test("missing delivery fields never clear cart or award points", () => {
  const state = {
    ...fresh(),
    cart: addToCart([], "coffee-white-mocha", "mitte", null).cart,
  };
  const result = confirmOrder(
    state,
    { mode: "drone", payment: "", dropoff: "" },
    "order-1",
  );
  assert.deepEqual(result.issues, ["chooseDropoff", "choosePayment"]);
  assert.equal(result.state, state);
  assert.equal(state.points, 180);
});
test("both delivery points and payment methods snapshot totals and award points once", () => {
  for (const [dropoff, payment] of [
    ["Alexanderplatz · 10178", "card"],
    ["Hackescher Markt · 10178", "paypal"],
  ] as const) {
    const state = {
      ...fresh(),
      cart: addToCart([], "coffee-white-mocha", "mitte", null).cart,
    };
    const checkout: Checkout = { mode: "drone", dropoff, payment };
    const first = confirmOrder(state, checkout, "order-1");
    assert.equal(first.state.points, 189);
    assert.equal(first.state.cart.length, 0);
    assert.equal(first.order?.total, 939);
    assert.equal(first.order?.items[0].unitCents, 449);
    assert.equal(first.order?.dropoff, dropoff);
    assert.equal(
      confirmOrder(first.state, checkout, "order-1").state,
      first.state,
    );
    assert.equal(
      confirmOrder(first.state, checkout, "order-2").state,
      first.state,
    );
    assert.deepEqual(hydrateState(JSON.stringify(first.state)), first.state);
  }
});
test("pickup order stores branch and store payment, loyalty floor matches reference", () => {
  const state = {
    ...fresh(),
    cart: addToCart([], "coffee-white-mocha", "mitte", null).cart,
  };
  const result = confirmOrder(state, pickup, "pickup");
  assert.equal(result.order?.payment, "store");
  assert.equal(result.order?.branchId, "mitte");
  assert.equal(result.order?.points, 4);
  assert.equal(result.order?.fee, 0);
});
test("unavailable item or stale quote blocks checkout without removing anything", () => {
  const state = changeBranch(
    { ...fresh(), cart: addToCart([], recipe.productId, "mitte", fine).cart },
    "kreuzberg",
  );
  state.cart = reviewCart(state.cart);
  const result = confirmOrder(state, pickup, "bad");
  assert(result.issues.includes("fineUnavailable"));
  assert.equal(result.state.cart.length, 1);
  const good = {
    ...fresh(),
    cart: addToCart([], "coffee-white-mocha", "mitte", null).cart,
  };
  good.cart[0].quotedCents = 1;
  assert(checkoutIssues(good, pickup).includes("reviewNeeded"));
});
test("coupon caps discount at total and resets once with successful order", () => {
  const state = {
    ...fresh(),
    coupon: true,
    cart: addToCart([], "coffee-white-mocha", "mitte", null).cart,
  };
  const result = confirmOrder(state, pickup, "coupon");
  assert.equal(result.order?.total, 0);
  assert.equal(result.order?.discount, 449);
  assert.equal(result.state.coupon, false);
});
test("old, missing, corrupt fields hydrate safely; future versions preserved by throwing", () => {
  for (const raw of [null, "", "{", "null", "[]"])
    assert.deepEqual(hydrateState(raw), fresh());
  const migrated = hydrateState(
    JSON.stringify({
      version: 0,
      language: "ar",
      points: -100,
      cart: [null, { quantity: -1 }],
      recipes: [null],
      favorites: [null, "0", "0"],
      orders: [{ id: "broken" }],
    }),
  );
  assert.equal(migrated.language, "ar");
  assert.equal(migrated.points, 180);
  assert.deepEqual(migrated.cart, []);
  assert.deepEqual(migrated.favorites, ["0"]);
  assert.deepEqual(migrated.orders, []);
  assert.throws(() => hydrateState('{"version":9}'));
});

test("standard delivery uses both payment methods, keeps its snapshot and is independent of drone coverage", () => {
  const standard: Checkout = {
    mode: "standard",
    payment: "paypal",
    dropoff: "Hackescher Markt · 10178",
  };
  for (const branchId of ["mitte", "kreuzberg", "charlottenburg"] as const) {
    const product = products.find(
      (p) => !p.customizable && !p.unavailableAt?.includes(branchId),
    )!;
    const state = {
      ...fresh(),
      branchId,
      cart: addToCart([], product.id, branchId, null).cart,
    };
    assert.equal(state.cart.length, 1);
    assert.deepEqual(
      checkoutIssues(state, { ...standard, payment: "", dropoff: "" }),
      ["chooseDropoff", "choosePayment"],
    );
    assert.deepEqual(checkoutIssues(state, standard), []);
    if (branchId !== "mitte")
      assert.ok(
        checkoutIssues(state, { ...standard, mode: "drone" }).includes(
          "mitteOnly",
        ),
      );
    for (const payment of ["card", "paypal"] as const) {
      const result = confirmOrder(
        state,
        { ...standard, payment },
        "regular-" + payment,
        undefined,
        payment === "card" ? { brand: "Visa", last4: "4242" } : undefined,
      );
      const order = result.order!;
      assert.equal(order.mode, "standard");
      assert.equal(order.payment, payment);
      assert.equal(order.fee, 290);
      assert.equal(order.total, order.subtotal + 290);
      assert.ok(
        order.paymentLabel.en.includes(payment === "card" ? "4242" : "PayPal"),
      );
      assert.equal(order.dropoff, standard.dropoff);
      assert.equal(
        hydrateState(JSON.stringify(result.state)).orders[0].mode,
        "standard",
      );
      assert.equal(totals(state.cart, "pickup").fee, 0);
    }
  }
});
