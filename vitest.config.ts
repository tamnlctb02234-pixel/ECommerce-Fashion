import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    env: { AUTH_SECRET: "test-secret-test-secret-test-secret-1234", NEXT_PUBLIC_CURRENCY: "EUR", SHOW_DEMO_DATA: "true" },
    fileParallelism: false,
    testTimeout: 30000,
  },
});
