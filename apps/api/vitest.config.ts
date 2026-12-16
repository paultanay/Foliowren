import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    maxWorkers: 3,
    hookTimeout: 30_000,
    include: ["src/**/*.test.ts"],
  },
});
