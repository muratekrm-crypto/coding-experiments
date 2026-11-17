import { defineConfig } from "vite";

// Cesium's static assets are copied to public/cesium by scripts/sync-assets.mjs.
export default defineConfig({
  define: { CESIUM_BASE_URL: JSON.stringify("./cesium/") },
  base: "./",
  build: { chunkSizeWarningLimit: 6000 },
  test: { include: ["tests/**/*.test.ts"] },
});
