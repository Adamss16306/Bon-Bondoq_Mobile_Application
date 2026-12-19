import { chownSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { createWebServer } from "./server";

if (
  process.env.RAILWAY_ENVIRONMENT_ID &&
  !process.env.RAILWAY_VOLUME_MOUNT_PATH
) {
  throw new Error(
    "Attach a Railway Volume at /data before starting Bon & Bondoq.",
  );
}
const volume = process.env.RAILWAY_VOLUME_MOUNT_PATH || process.env.BB_VOLUME;
if (volume) {
  mkdirSync(volume, { recursive: true });
  // Railway mounts Docker volumes as root. Only the data directory needs write access.
  if (process.getuid?.() === 0 && volume === "/data") {
    chownSync(volume, 1000, 1000);
    process.setgroups!([]);
    process.setgid!(1000);
    process.setuid!(1000);
  }
}
const database = volume
  ? join(volume, "bon-bondoq.sqlite")
  : (process.env.BB_DB ??
    resolve(__dirname, "../../backend/data/bon-bondoq.sqlite"));
const server = createWebServer(join(__dirname, "web"), database);
const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 8080);
server.listen(port, host, () => {
  console.log("Bon & Bondoq  http://" + host + ":" + port);
});
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => server.close());
}
