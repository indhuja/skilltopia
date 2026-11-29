import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { cloudflareTest } from "@cloudflare/vitest-plugin";

// Tests run inside workerd (Miniflare) against the BUILT Worker, with the config `wrangler deploy` uses
// (the build's redirect file names it): `pnpm build` first (`pnpm test` does).
const { configPath } = JSON.parse(readFileSync(".wrangler/deploy/config.json", "utf8"));
export default defineConfig({
  plugins: [cloudflareTest({ wrangler: { configPath: `.wrangler/deploy/${configPath}` } })],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { include: ["test/**/*.test.ts"] },
});
