// Test runner settings. Kept separate from vite.config.ts, whose root is the frontend folder.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { include: ["tests/**/*.test.ts"] },
});
