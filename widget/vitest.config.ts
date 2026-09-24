import { defineConfig } from "vitest/config";

export default defineConfig({
  // Matches esbuild.config.mjs's `define` for the same identifier — tests
  // don't go through the esbuild bundle, so it needs to be provided here too.
  define: {
    __BACKEND_BASE_URL__: JSON.stringify("https://connect-bot-l5pl.onrender.com"),
  },
  test: {
    environment: "jsdom",
  },
});
