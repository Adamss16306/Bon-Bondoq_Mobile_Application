import { isFulfilment } from "../mobile/src/types";
import {
  fieldsByMode,
  normalizeEmail,
  normalizePhone,
  validateField,
} from "../mobile/src/auth";
import { createServer } from "node:http";
import { earnedPoints } from "../mobile/src/loyalty";
import { DatabaseSync } from "node:sqlite";
import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { initialState, hydrateState } from "../mobile/src/state/storage";
import { confirmOrder, checkoutIssues } from "../mobile/src/domain";
import { productById, branches } from "../mobile/src/data/catalog";
import { locations } from "../mobile/src/data/locations";
import { demoOffer, offerText } from "../mobile/src/data/offer";
import { weatherDecision, Weather } from "../mobile/src/weather/decision";
import type { AppState, SharedOffer } from "../mobile/src/types";

const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const token = () => randomBytes(32).toString("base64url");
class Fault extends Error {
  constructor(
    public code: string,
    public status = 400,
  ) {
    super(code);
  }
}
const fail = (code: string, status = 400): never => {
  throw new Fault(code, status);
};
const validBranch = (b: unknown) => branches.some((x) => x.id === b);
const text = (x: unknown, max = 150): string =>
  typeof x === "string" && x.trim() && x.length <= max
    ? x.trim()
    : fail("invalidInput");
export async function fetchWeather(branch: string): Promise<Weather | null> {
  const point = locations.find((x) => x.id === branch);
  if (!point) return null;
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${point.latitude}&longitude=${point.longitude}&current=wind_speed_10m,wind_gusts_10m,precipitation,weather_code&wind_speed_unit=kmh&timezone=UTC`;
    const response = await fetch(url, { signal: AbortSignal.timeout(7000) });
    if (!response.ok) return null;
    const { current: c } = (await response.json()) as any;
    return {
      observedAt: Date.parse(c.time + "Z"),
      wind: c.wind_speed_10m,
      gust: c.wind_gusts_10m,
      precipitation: c.precipitation,
      code: c.weather_code,
    };
  } catch {
    return null;
  }
}
export function createBackend(
  path: string,
  options: {
    adminDomain?: string;
    sameOrigin?: boolean;
    deliverReset?: (email: string, code: string) => void;
    weather?: typeof fetchWeather;
    push?: (messages: any[]) => Promise<any[]>;
  } = {},
) {
  if (path !== ":memory:")
    mkdirSync(dirname(resolve(path)), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY,email TEXT UNIQUE,role TEXT,secret TEXT,state TEXT);
    CREATE TABLE IF NOT EXISTS profiles(account TEXT PRIMARY KEY, fullName TEXT NOT NULL, phone TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS resets(account TEXT PRIMARY KEY, digest TEXT UNIQUE NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,account TEXT,expires INTEGER);
    CREATE TABLE IF NOT EXISTS offers(id TEXT PRIMARY KEY,data TEXT);
    CREATE TABLE IF NOT EXISTS receipts(id TEXT PRIMARY KEY,branch TEXT,reference TEXT,token TEXT UNIQUE,amount INTEGER,points INTEGER,expires INTEGER,claimedBy TEXT,UNIQUE(branch,reference));
    CREATE TABLE IF NOT EXISTS devices(token TEXT PRIMARY KEY,account TEXT,language TEXT);
    CREATE TABLE IF NOT EXISTS sends(offer TEXT,device TEXT,status TEXT,ticket TEXT,PRIMARY KEY(offer,device));`);
  function atomic<T>(fn: () => T): T {
    db.exec("BEGIN IMMEDIATE");
    try {
      const v = fn();
      db.exec("COMMIT");
      return v;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  const adminDomain = normalizeEmail(
    options.adminDomain || process.env.BB_ADMIN_DOMAIN || "bonbondoq.de",
  ).replace(/^@/, "");
  const passwordHash = (password: string) => {
    const salt = token();
    return salt + ":" + scryptSync(password, salt, 32).toString("hex");
  };
  function provision(
    email: string,
    password: string,
    role: "customer" | "admin",
    points = 180,
    registration = false,
  ) {
    if (
      !["admin", "customer"].includes(role) ||
      validateField("email", { email }, "login")
    )
      fail("invalidEmail");
    if (
      password.length < (registration ? 8 : 12) ||
      password.length > 200 ||
      !password.trim()
    )
      fail("passwordLength");
    if (
      db
        .prepare("SELECT id FROM accounts WHERE email=?")
        .get(normalizeEmail(email))
    )
      fail("emailTaken", 409);
    const id = token();
    db.prepare("INSERT INTO accounts VALUES(?,?,?,?,?)").run(
      id,
      normalizeEmail(email),
      role,
      passwordHash(password),
      JSON.stringify({
        ...initialState,
        accountId: id,
        locationChosen: false,
        points,
      }),
    );
    return id;
  }
  const account = (id: string): any =>
    db.prepare("SELECT * FROM accounts WHERE id=?").get(id) ??
    fail("signInRequired", 401);
  const read = (id: string): AppState => JSON.parse(account(id).state);
  const save = (id: string, s: AppState) =>
    db
      .prepare("UPDATE accounts SET state=? WHERE id=?")
      .run(JSON.stringify(s), id);
  const allOffers = (): SharedOffer[] =>
    (
      db.prepare("SELECT data FROM offers ORDER BY rowid DESC").all() as any[]
    ).map((r) => JSON.parse(r.data));
  function stateFor(id: string) {
    const s = read(id);
    const offers = allOffers().filter((o) => o.published);
    const activeOffer = offers.find((o) => o.id === s.activeOffer?.id) ?? null;
    return { ...s, offers, activeOffer };
  }
  function publicUser(a: { id: string; email: string; role: string }) {
    const profile = db
      .prepare("SELECT fullName FROM profiles WHERE account=?")
      .get(a.id);
    return {
      id: a.id,
      email: a.email,
      role: a.role,
      fullName: profile?.fullName ?? null,
    };
  }
  function signedIn(id: string) {
    const session = token();
    db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
      hash(session),
      id,
      Date.now() + 7 * 86400_000,
    );
    return {
      token: session,
      user: publicUser(account(id)),
      state: stateFor(id),
    };
  }
  const writeOffer = (o: SharedOffer) =>
    db
      .prepare("INSERT OR REPLACE INTO offers VALUES(?,?)")
      .run(o.id, JSON.stringify(o));
  if (!allOffers().length)
    writeOffer({
      ...demoOffer,
      expiresAt: new Date(Date.now() + 86400_000 * 30).toISOString(),
      published: false,
      sendState: "draft",
    });
  function draft(id: string, body: any) {
    const old = read(id);
    const clean = hydrateState(JSON.stringify(body));
    if (
      !Array.isArray(body.cart) ||
      clean.cart.length !== body.cart.length ||
      clean.cart.length > 100 ||
      clean.cart.some((x) => x.quantity > 99)
    )
      fail("invalidInput");
    let points = old.points,
      coupon = old.coupon;
    if (body.coupon === true && !coupon) {
      if (points < 250) fail("notEnough");
      points -= 250;
      coupon = true;
    }
    const activeOffer =
      allOffers().find((o) => o.id === body.activeOffer?.id && o.published) ??
      old.activeOffer ??
      null;
    const next = {
      ...old,
      language: clean.language,
      theme: clean.theme,
      branchId: clean.branchId,
      locationChosen: body.locationChosen === true || old.locationChosen,
      cart: clean.cart,
      favorites: clean.favorites,
      recipes: clean.recipes,
      coupon,
      points,
      activeOffer,
    };
    save(id, next);
    db.prepare("UPDATE devices SET language=? WHERE account=?").run(
      clean.language,
      id,
    );
    return stateFor(id);
  }
  const weather = options.weather ?? fetchWeather;
  const push =
    options.push ??
    (async (messages: any[]) => {
      const r = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(process.env.EXPO_ACCESS_TOKEN
            ? { Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` }
            : {}),
        },
        body: JSON.stringify(messages),
        signal: AbortSignal.timeout(15000),
      });
      if (!r.ok) throw new Error("pushFailed");
      const result = (await r.json()) as any;
      if (!Array.isArray(result.data)) throw new Error("pushFailed");
      return result.data;
    });
  const loginAttempts = new Map<string, { count: number; until: number }>();
  const server = createServer(async (req, res) => {
    if (!options.sameOrigin) {
      res.setHeader(
        "Access-Control-Allow-Origin",
        process.env.WEB_ORIGIN ?? "http://localhost:8082",
      );
      res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,OPTIONS");
    }
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", "application/json");
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }
    try {
      const url = new URL(req.url!, "http://localhost");
      let body: any = {};
      if (req.method === "POST" || req.method === "PUT") {
        let raw = "";
        req.setEncoding("utf8");
        for await (const part of req) {
          raw += part;
          if (raw.length > 100000) fail("invalidInput");
        }
        try {
          body = JSON.parse(raw || "{}");
        } catch {
          fail("invalidInput");
        }
      }
      const route = `${req.method} ${url.pathname}`;
      let result: any;
      if (!body || typeof body !== "object" || Array.isArray(body))
        fail("invalidInput");
      if (
        [
          "POST /register",
          "POST /forgot",
          "POST /reset",
          "POST /login",
        ].includes(route)
      ) {
        const key = route + ":" + req.socket.remoteAddress;
        const prior = loginAttempts.get(key),
          now = Date.now();
        if (prior && prior.until > now && prior.count >= 15)
          fail("authLimit", 429);
        loginAttempts.set(
          key,
          prior && prior.until > now
            ? { ...prior, count: prior.count + 1 }
            : { count: 1, until: now + 60000 },
        );
        if (loginAttempts.size > 500)
          for (const [k, v] of loginAttempts)
            if (v.until <= now) loginAttempts.delete(k);
      }
      if (route === "GET /health") result = { ok: true };
      else if (route === "GET /auth-config")
        result = { adminDomain, recovery: !!options.deliverReset };
      else if (route === "POST /register") {
        for (const key of fieldsByMode.register) {
          const error = validateField(key, body, "register", adminDomain);
          if (error) fail(error);
        }
        if (body.role !== undefined && body.role !== "customer")
          fail("forbidden", 403);
        result = atomic(() => {
          const id = provision(
            body.email,
            body.password,
            "customer",
            180,
            true,
          );
          db.prepare("INSERT INTO profiles VALUES(?,?,?)").run(
            id,
            body.name.trim(),
            normalizePhone(body.phone),
          );
          const prefs = hydrateState(
            JSON.stringify({ language: body.language, theme: body.theme }),
          );
          save(id, {
            ...read(id),
            language: prefs.language,
            theme: prefs.theme,
          });
          return signedIn(id);
        });
      } else if (route === "POST /forgot") {
        const error = validateField("email", body, "forgot");
        if (error) fail(error);
        const deliver = options.deliverReset ?? fail("resetUnavailable", 503);
        const email = normalizeEmail(body.email);
        const match = db
          .prepare("SELECT id FROM accounts WHERE email=?")
          .get(email);
        if (match) {
          const code = token();
          atomic(() => {
            db.prepare("INSERT OR REPLACE INTO resets VALUES(?,?,?)").run(
              match.id!,
              hash(code),
              Date.now() + 15 * 60000,
            );
            deliver(email, code);
          });
        }
        result = { ok: true };
      } else if (route === "POST /reset") {
        for (const key of fieldsByMode.reset) {
          const error = validateField(key, body, "reset");
          if (error) fail(error);
        }
        result = atomic(() => {
          const reset =
            db
              .prepare(
                "SELECT account FROM resets WHERE digest=? AND expires>?",
              )
              .get(hash(body.code.trim()), Date.now()) ?? fail("resetInvalid");
          db.prepare("UPDATE accounts SET secret=? WHERE id=?").run(
            passwordHash(body.password),
            reset.account!,
          );
          db.prepare("DELETE FROM sessions WHERE account=?").run(
            reset.account!,
          );
          db.prepare("DELETE FROM devices WHERE account=?").run(reset.account!);
          db.prepare("DELETE FROM resets WHERE account=?").run(reset.account!);
          return { ok: true };
        });
      } else if (route === "POST /login") {
        const email = normalizeEmail(text(body.email)),
          password = body.password;
        if (typeof password !== "string" || !password || password.length > 200)
          fail("signInFailed", 401);
        const a = db
          .prepare("SELECT * FROM accounts WHERE email=?")
          .get(email) as any;
        const [salt, secret] = (a?.secret ?? "invalid:00").split(":");
        const candidate = scryptSync(password, salt, 32),
          expected = Buffer.from(secret, "hex");
        if (
          !a ||
          expected.length !== candidate.length ||
          !timingSafeEqual(candidate, expected)
        )
          fail("signInFailed", 401);
        loginAttempts.delete(route + ":" + req.socket.remoteAddress);
        result = signedIn(a.id);
      } else {
        const session =
          req.headers.authorization?.replace(/^Bearer /, "") ?? "";
        const s = db
          .prepare("SELECT account FROM sessions WHERE token=? AND expires>?")
          .get(hash(session), Date.now()) as any;
        if (!s) fail("signInRequired", 401);
        const a = account(s.account),
          id = a.id;
        if (url.pathname.startsWith("/admin/") && a.role !== "admin")
          fail("forbidden", 403);
        if (
          [
            "/orders",
            "/claim",
            "/draft",
            "/consent",
            "/device",
            "/weather",
          ].some((p) => url.pathname.startsWith(p)) &&
          a.role !== "customer"
        )
          fail("forbidden", 403);
        if (route === "GET /me")
          result = {
            user: publicUser(a),
            state: stateFor(id),
          };
        else if (route === "POST /logout") {
          db.prepare("DELETE FROM sessions WHERE token=?").run(hash(session));
          if (body.device)
            db.prepare("DELETE FROM devices WHERE token=? AND account=?").run(
              body.device,
              id,
            );
          result = { ok: true };
        } else if (route === "PUT /draft")
          result = atomic(() => draft(id, body));
        else if (route === "GET /weather") {
          const branch = url.searchParams.get("branch")!;
          if (!validBranch(branch)) fail("invalidInput");
          const data = await weather(branch);
          result = { data, reason: weatherDecision(data), branch };
        } else if (route === "POST /consent") {
          const st = read(id);
          save(id, {
            ...st,
            promotions: {
              ...st.promotions,
              optedIn: body.enabled === true,
              demoScheduled: false,
            },
          });
          if (body.enabled !== true)
            db.prepare("DELETE FROM devices WHERE account=?").run(id);
          result = stateFor(id);
        } else if (route === "POST /device") {
          if (!read(id).promotions.optedIn) fail("forbidden", 403);
          if (!/^(Expo|Exponent)PushToken\[[\w-]+\]$/.test(body.token))
            fail("invalidInput");
          db.prepare("INSERT OR REPLACE INTO devices VALUES(?,?,?)").run(
            body.token,
            id,
            read(id).language,
          );
          result = { ok: true };
        } else if (route === "POST /orders") {
          const key = text(body.id, 100);
          const existing = read(id).orders.find((o) => o.id === key);
          if (existing) result = { state: stateFor(id), order: existing };
          else {
            if (body.checkout?.mode === "drone") {
              const reason = weatherDecision(
                await weather(body.state?.branchId),
              );
              if (reason !== "weatherGood") fail(reason, 409);
            }
            result = atomic(() => {
              const before = read(id);
              if (before.orders.some((o) => o.id === key))
                return {
                  state: stateFor(id),
                  order: before.orders.find((o) => o.id === key),
                };
              const st = draft(id, body.state);
              if (
                st.activeOffer &&
                Date.parse(st.activeOffer.expiresAt) <= Date.now()
              )
                fail("offerExpired");
              if (
                st.activeOffer &&
                st.orders.some((o) => o.offerId === st.activeOffer!.id)
              )
                st.activeOffer = null;
              if (!st.locationChosen) fail("chooseLocation");
              if (!isFulfilment(body.checkout?.mode)) fail("invalidInput");
              if (
                body.checkout.mode !== "pickup" &&
                body.checkout.payment === "card" &&
                (!["Visa", "Mastercard", "American Express"].includes(
                  body.card?.brand,
                ) ||
                  !/^\d{4}$/.test(body.card?.last4))
              )
                fail("invalidInput");
              const issues = checkoutIssues(st, body.checkout);
              if (issues.length) fail(issues[0]);
              const outcome = confirmOrder(
                st,
                body.checkout,
                key,
                new Date().toISOString(),
                body.card
                  ? { brand: body.card.brand, last4: body.card.last4 }
                  : undefined,
              );
              save(id, { ...outcome.state, activeOffer: null });
              return { state: stateFor(id), order: outcome.order };
            });
          }
        } else if (route === "GET /orders") result = read(id).orders;
        else if (req.method === "GET" && url.pathname.startsWith("/orders/"))
          result =
            read(id).orders.find(
              (o) => o.id === decodeURIComponent(url.pathname.slice(8)),
            ) ?? fail("orderMissing", 404);
        else if (route === "GET /admin/offers")
          result = {
            offers: allOffers(),
            audience: (
              db
                .prepare(
                  "SELECT count(*) n FROM devices d JOIN accounts a ON a.id=d.account WHERE json_extract(a.state,'$.promotions.optedIn')=1",
                )
                .get() as any
            ).n,
          };
        else if (route === "POST /admin/offers") {
          if (
            !productById(body.productId) ||
            productById(body.productId)?.rewardPoints ||
            !Number.isInteger(body.percent) ||
            body.percent < 1 ||
            body.percent > 50 ||
            !Number.isFinite(Date.parse(body.expiresAt)) ||
            Date.parse(body.expiresAt) <= Date.now()
          )
            fail("invalidInput");
          const o = {
            id: token(),
            productId: body.productId,
            percent: body.percent,
            expiresAt: body.expiresAt,
            title: demoOffer.title,
            published: false,
            sendState: "draft",
          };
          writeOffer(o);
          result = o;
        } else if (route === "POST /admin/send") {
          const o =
            allOffers().find((o) => o.id === body.id) ??
            fail("offerMissing", 404);
          if (Date.parse(o.expiresAt) <= Date.now()) fail("offerExpired");
          if (o.sendState !== "draft")
            result = {
              offer: o,
              deliveries: db
                .prepare("SELECT status,ticket FROM sends WHERE offer=?")
                .all(o.id),
            };
          else {
            const targets = atomic(() => {
              writeOffer({ ...o, published: true, sendState: "publishing" });
              const ds = db
                .prepare(
                  "SELECT d.* FROM devices d JOIN accounts a ON a.id=d.account WHERE json_extract(a.state,'$.promotions.optedIn')=1",
                )
                .all() as any[];
              for (const d of ds)
                db.prepare("INSERT OR IGNORE INTO sends VALUES(?,?,?,?)").run(
                  o.id,
                  d.token,
                  "pending",
                  "",
                );
              return ds;
            });
            for (let offset = 0; offset < targets.length; offset += 100) {
              const batch = targets.slice(offset, offset + 100);
              try {
                const tickets = await push(
                  batch.map((d) => ({
                    to: d.token,
                    title: o.title[d.language as "en"],
                    body: offerText(d.language, o),
                    data: { offerId: o.id },
                    channelId: "offers",
                    sound: "default",
                    ttl: Math.max(
                      1,
                      Math.floor((Date.parse(o.expiresAt) - Date.now()) / 1000),
                    ),
                  })),
                );
                batch.forEach((d, i) =>
                  db
                    .prepare(
                      "UPDATE sends SET status=?,ticket=? WHERE offer=? AND device=?",
                    )
                    .run(
                      tickets[i]?.status === "ok" ? "accepted" : "rejected",
                      JSON.stringify(tickets[i] ?? {}),
                      o.id,
                      d.token,
                    ),
                );
              } catch {
                for (const d of batch)
                  db.prepare(
                    "UPDATE sends SET status=? WHERE offer=? AND device=?",
                  ).run("unknown", o.id, d.token);
              }
            }
            writeOffer({ ...o, published: true, sendState: "published" });
            result = {
              offer: allOffers().find((x) => x.id === o.id),
              deliveries: db
                .prepare("SELECT status,ticket FROM sends WHERE offer=?")
                .all(o.id),
            };
          }
        } else if (route === "GET /admin/receipts")
          result = db
            .prepare("SELECT * FROM receipts ORDER BY rowid DESC")
            .all()
            .map((r: any) => ({
              ...r,
              status: r.claimedBy
                ? "claimed"
                : r.expires < Date.now()
                  ? "expired"
                  : "available",
              claimedBy: undefined,
            }));
        else if (route === "POST /admin/receipts")
          result = atomic(() => {
            if (
              !validBranch(body.branch) ||
              !Number.isSafeInteger(body.amount) ||
              body.amount < 100 ||
              body.amount > 10000000
            )
              fail("invalidInput");
            const reference = text(body.reference).toUpperCase();
            const existing = db
              .prepare("SELECT * FROM receipts WHERE branch=? AND reference=?")
              .get(body.branch, reference) as any;
            if (existing) {
              if (existing.amount !== body.amount) fail("receiptConflict");
              return existing;
            }
            const r = {
              id: token(),
              branch: body.branch,
              reference,
              token: token(),
              amount: body.amount,
              points: earnedPoints(body.amount),
              expires: Date.now() + 86400_000,
              claimedBy: null,
            };
            db.prepare("INSERT INTO receipts VALUES(?,?,?,?,?,?,?,?)").run(
              ...Object.values(r),
            );
            return r;
          });
        else if (route === "POST /claim")
          result = atomic(() => {
            const r = db
              .prepare("SELECT * FROM receipts WHERE token=?")
              .get(text(body.token, 200)) as any;
            if (!r) fail("claimInvalid");
            if (r.claimedBy === id)
              return { points: r.points, repeated: true, state: stateFor(id) };
            if (r.claimedBy) fail("claimTaken", 409);
            if (r.expires < Date.now()) fail("claimExpired", 410);
            db.prepare(
              "UPDATE receipts SET claimedBy=? WHERE id=? AND claimedBy IS NULL",
            ).run(id, r.id);
            const st = read(id);
            save(id, { ...st, points: st.points + r.points });
            return { points: r.points, repeated: false, state: stateFor(id) };
          });
        else fail("notFound", 404);
      }
      res.end(JSON.stringify(result));
    } catch (e) {
      res.statusCode = e instanceof Fault ? e.status : 500;
      res.end(
        JSON.stringify({ error: e instanceof Fault ? e.code : "tryAgain" }),
      );
    }
  });
  return { server, db, provision, read, save };
}
