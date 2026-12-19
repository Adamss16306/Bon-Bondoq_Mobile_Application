import { writeFileSync } from "node:fs";
import { isAbsolute, relative, resolve } from "node:path";
import { createBackend } from "./server";
import { fileURLToPath } from "node:url";
// Explicit local development inbox. No reset codes in HTTP responses or logs.
const inbox =
  process.env.NODE_ENV === "development"
    ? process.env.BB_DEV_RESET_FILE
    : undefined;
if (
  inbox &&
  (!isAbsolute(inbox) ||
    !relative(
      resolve(fileURLToPath(new URL("../", import.meta.url))),
      inbox,
    ).startsWith(".."))
)
  throw new Error("Use an absolute development inbox path outside the project");
const app = createBackend(
  process.env.BB_DB ??
    fileURLToPath(new URL("./data/bon-bondoq.sqlite", import.meta.url)),
  {
    deliverReset: inbox
      ? (_email, code) => writeFileSync(inbox, code, { mode: 0o600 })
      : undefined,
  },
);
if (process.argv[2] === "account") {
  const [email, role] = process.argv.slice(3);
  const password = process.env.BB_ACCOUNT_PASSWORD;
  if (!email || !["customer", "admin"].includes(role) || !password)
    throw new Error(
      "Usage: BB_ACCOUNT_PASSWORD=<12+ characters> server.ts account email admin|customer",
    );
  app.provision(email, password, role as "admin" | "customer");
  console.log("Account created");
  app.db.close();
} else
  app.server.listen(Number(process.env.PORT ?? 8787), "0.0.0.0", () =>
    console.log(
      "Bon & Bondoq API listening on port " + (process.env.PORT ?? 8787),
    ),
  );
