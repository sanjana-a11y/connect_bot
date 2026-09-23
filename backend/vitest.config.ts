import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Only the TypeScript sources — `dist/` holds compiled copies of the same
    // suites, which would otherwise run a second time.
    include: ["src/**/*.test.ts"],
  },
});
