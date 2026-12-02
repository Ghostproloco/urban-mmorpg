import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  server: {
    host: true,
    proxy: {
      "/api": "http://localhost:2567",
      "/ws": { target: "ws://localhost:2567", ws: true },
    },
  },
  build: { outDir: "dist", assetsInlineLimit: 0, chunkSizeWarningLimit: 2000 },
});
