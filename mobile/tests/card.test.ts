import test from "node:test";
import assert from "node:assert/strict";
import {
  emptyCard,
  formatCardNumber,
  formatExpiry,
  validateCard,
  safeCardLabel,
} from "../src/payments/card";
import { addToCart, confirmOrder } from "../src/domain";
import { initialState } from "../src/state/storage";
const valid = {
  holder: "Alex Example",
  number: "4242424242424242",
  expiry: "12/40",
  code: "123",
};
const now = new Date(2026, 11, 7);
test("all missing fields, invalid lengths and checksum produce field-specific errors", () => {
  assert.deepEqual(Object.keys(validateCard(emptyCard(), now).errors), [
    "holder",
    "number",
    "expiry",
    "code",
  ]);
  assert.equal(
    validateCard({ ...valid, number: "424242424242" }, now).errors.number,
    "cardNumberLength",
  );
  assert.equal(
    validateCard({ ...valid, number: "4242424242424241" }, now).errors.number,
    "cardNumberInvalid",
  );
  assert.equal(
    validateCard({ ...valid, number: "6011111111111117" }, now).errors.number,
    "cardUnsupported",
  );
  assert.equal(
    validateCard({ ...valid, number: "4242x424242424242" }, now).errors.number,
    "cardNumberInvalid",
  );
});
test("expiry validates months, format and end-of-month including December rollover", () => {
  for (const expiry of ["00/40", "13/40", "1/40", "12/2040"])
    assert.equal(
      validateCard({ ...valid, expiry }, now).errors.expiry,
      "cardExpiryInvalid",
    );
  assert.equal(
    validateCard({ ...valid, expiry: "11/26" }, now).errors.expiry,
    "cardExpired",
  );
  assert.ok(
    validateCard(
      { ...valid, expiry: "12/26" },
      new Date(2026, 11, 31, 23, 59, 59),
    ).card,
  );
  assert.equal(
    validateCard({ ...valid, expiry: "12/26" }, new Date(2027, 0, 1)).errors
      .expiry,
    "cardExpired",
  );
  assert.ok(
    validateCard({ ...valid, expiry: "02/28" }, new Date(2028, 1, 29, 23, 59))
      .card,
  );
});
test("supported brands enforce their lengths and security codes; formatting handles paste and Arabic digits", () => {
  for (const number of [
    "4242424242424242",
    "5555555555554444",
    "2223003122003222",
  ]) {
    assert.ok(validateCard({ ...valid, number }, now).card);
    for (const code of ["12", "1234", "12x"])
      assert.equal(
        validateCard({ ...valid, number, code }, now).errors.code,
        "cardCodeInvalid",
      );
  }
  assert.deepEqual(
    validateCard({ ...valid, number: "378282246310005", code: "1234" }, now)
      .card,
    { brand: "American Express", last4: "0005" },
  );
  assert.equal(
    validateCard({ ...valid, number: "378282246310005" }, now).errors.code,
    "cardCodeInvalid",
  );
  assert.equal(formatCardNumber("٤٢٤٢-٤٢٤٢ ٤٢٤٢٤٢٤٢"), "4242 4242 4242 4242");
  assert.equal(formatCardNumber("378282246310005"), "3782 822463 10005");
  assert.equal(formatExpiry("١٢٤٠"), "12/40");
});
test("confirmation receives only brand and last four, snapshots it once without raw fields", () => {
  const card = validateCard(valid, now).card!;
  assert.deepEqual(Object.keys(card), ["brand", "last4"]);
  const state = {
    ...structuredClone(initialState),
    cart: addToCart([], "coffee-white-mocha", "mitte", null).cart,
  };
  const checkout = {
    mode: "drone",
    payment: "card",
    dropoff: "Alexanderplatz · 10178",
  } as const;
  const result = confirmOrder(
    state,
    checkout,
    "BB-test-card",
    now.toISOString(),
    card,
  );
  assert.equal(result.order?.paymentLabel.en, "Visa •••• 4242");
  assert.equal(result.order?.total, 939);
  const serialized = JSON.stringify(result.state);
  for (const secret of [
    valid.holder,
    valid.number,
    valid.expiry,
    '"code"',
    '"holder"',
    '"expiry"',
  ])
    assert.ok(!serialized.includes(secret));
  assert.equal(
    confirmOrder(result.state, checkout, "BB-test-card").state.orders.length,
    1,
  );
  assert.equal(
    safeCardLabel({ brand: "Visa", last4: valid.number }),
    "Card •••• 4242",
  );
});
