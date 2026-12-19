// Keep the web client and API on the same origin in every environment.
const { execFileSync } = require("node:child_process");
const { buildSync } = require("esbuild");

execFileSync(
  process.execPath,
  [
    require.resolve("expo/bin/cli"),
    "export",
    "--platform",
    "web",
    "--output-dir",
    "dist/web",
    "--max-workers",
    "2",
  ],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      EXPO_NO_DOTENV: "1",
      EXPO_PUBLIC_API_URL: "/api",
      EXPO_PUBLIC_CLASSROOM: "1",
    },
  },
);

buildSync({
  entryPoints: ["hosting/start.ts"],
  outfile: "dist/server.cjs",
  bundle: true,
  platform: "node",
  target: "node24",
  format: "cjs",
});
