import { defineConfig } from "vite";
import { execSync } from "node:child_process";

/** short git commit of this build, shown on the login screen and in Settings (so you can tell which version you are running) */
const build = (() => { try { return execSync("git rev-parse --short HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { return "dev"; } })();

export default defineConfig({
  base: "./",
  define: { __BUILD__: JSON.stringify(build) },
  server: {
    host: true,
    proxy: {
      "/api": "http://localhost:2567",
      "/ws": { target: "ws://localhost:2567", ws: true },
    },
  },
  build: { outDir: "dist", assetsInlineLimit: 0, chunkSizeWarningLimit: 2000 },
});
