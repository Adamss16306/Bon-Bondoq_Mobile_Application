import { test } from "node:test";
import assert from "node:assert/strict";
import { createBackend } from "../../backend/server";
import { validateField } from "../src/auth";
test("international signup, reserved domains, database roles and single-use reset", async () => {
  let code = "";
  const b = createBackend(":memory:", {
    adminDomain: "@bonbondoq.de",
    deliverReset: (_, v) => {
      code = v;
    },
  });
  await new Promise<void>((resolve) =>
    b.server.listen(0, "127.0.0.1", resolve),
  );
  async function call(path: string, body?: unknown, token = "") {
    const response = await fetch(
      "http://127.0.0.1:" + (b.server.address() as any).port + path,
      {
        method: body ? "POST" : "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify(body),
      },
    );
    return { status: response.status, ...((await response.json()) as any) };
  }
  try {
    const account = {
      name: "آدم Müller",
      email: "  Person@Example.ORG  ",
      phone: "+49 151 12345678",
      password: "Cafe1234",
      confirmPassword: "Cafe1234",
      language: "ar",
    };
    for (const name of ["Émile", "Jörg Weiß", "ليلى أحمد", "Anna-Marie"])
      assert.equal(validateField("name", { name }, "register"), undefined);
    for (const [field, value, error] of [
      ["name", "1", "invalidName"],
      ["email", "bad@x", "invalidEmail"],
      ["email", "owner@BONBONDOQ.DE", "reservedEmail"],
      ["phone", "0151", "invalidPhone"],
      ["password", "short", "passwordLength"],
      ["confirmPassword", "mismatch", "passwordMismatch"],
    ]) {
      assert.equal(
        (await call("/register", { ...account, [field]: value })).error,
        error,
      );
    }
    assert.equal(
      (await call("/register", { ...account, role: "admin" })).status,
      403,
    );
    const result = await call("/register", account);
    assert.equal(result.user.role, "customer");
    assert.equal(result.user.fullName, account.name);
    assert.equal(result.user.email, "person@example.org");
    assert.ok(!result.state.locationChosen);
    assert.equal(
      (await call("/register", { ...account, email: "person@example.org" }))
        .error,
      "emailTaken",
    );
    assert.equal(
      (await call("/admin/receipts", undefined, result.token)).status,
      403,
    );
    assert.ok(!JSON.stringify(result).includes(account.password));
    assert.ok(
      !JSON.stringify(
        b.db.prepare("SELECT secret FROM accounts").get(),
      ).includes(account.password),
    );
    const email = result.user.email;
    const request = await call("/forgot", { email });
    assert.ok(code);
    assert.ok(!JSON.stringify(request).includes(code));
    assert.ok(
      !JSON.stringify(b.db.prepare("SELECT * FROM resets").get()).includes(
        code,
      ),
    );
    const reset = { password: "Updated1234", confirmPassword: "Updated1234" };
    b.db.exec("UPDATE resets SET expires=0");
    assert.equal(
      (await call("/reset", { code, ...reset })).error,
      "resetInvalid",
    );
    await call("/forgot", { email });
    assert.ok((await call("/reset", { code, ...reset })).ok);
    assert.equal(
      (await call("/reset", { code, ...reset })).error,
      "resetInvalid",
    );
    assert.equal((await call("/me", undefined, result.token)).status, 401);
    assert.equal(
      (await call("/login", { email, password: account.password })).status,
      401,
    );
    const fresh = await call("/login", {
      email,
      password: reset.password,
      entry: "admin",
    });
    assert.equal(fresh.user.role, "customer");
    await call("/logout", {}, fresh.token);
    assert.equal((await call("/me", undefined, fresh.token)).status, 401);
    b.provision("admin@bonbondoq.de", "trusted-test-pass", "admin");
    assert.equal(
      (
        await call("/login", {
          email: "admin@bonbondoq.de",
          password: "trusted-test-pass",
        })
      ).user.role,
      "admin",
    );
  } finally {
    b.server.close();
    b.server.closeAllConnections();
    b.db.close();
  }
});
