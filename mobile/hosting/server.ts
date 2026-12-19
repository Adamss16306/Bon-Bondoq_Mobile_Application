import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import serveStatic from "serve-static";
import { createBackend } from "../../backend/server";

export function createWebServer(webRoot: string, database: string) {
  const index = readFileSync(join(webRoot, "index.html"));
  const assets = serveStatic(webRoot, { redirect: false, index: false });
  const api = createBackend(database, { sameOrigin: true });
  const server = createServer((req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader("X-Frame-Options", "DENY");
    const path = (req.url ?? "/").split("?")[0];
    if (path === "/api" || path.startsWith("/api/")) {
      req.url = req.url!.slice(4) || "/";
      api.server.emit("request", req, res);
      return;
    }
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { Allow: "GET, HEAD" }).end();
      return;
    }
    // Expo Router handles deep links. Never replace a missing asset with HTML.
    if (
      path === "/" ||
      path === "/index.html" ||
      (req.headers.accept?.includes("text/html") &&
        !path.includes(".") &&
        !/^\/(assets|_expo)(\/|$)/.test(path))
    ) {
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-cache",
      });
      res.end(index);
      return;
    }
    assets(req, res, (error) => {
      if (res.headersSent) {
        res.destroy();
        return;
      }
      res.writeHead(error?.statusCode === 416 ? 416 : 404).end();
    });
  });
  server.on("close", () => api.db.close());
  return server;
}
