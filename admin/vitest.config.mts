import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  // Next.js keeps JSX in its tsconfig; component tests need it compiled.
  oxc: { jsx: { runtime: "automatic" } },
  test: {
    globals: true,
    passWithNoTests: true,
    environment: "node",
    include: ["**/*.test.ts", "**/*.test.tsx"],
    exclude: ["node_modules", ".next"],
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov", "html"],
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "."),
      "@pilotforms/shared": path.resolve(import.meta.dirname, "../../packages/shared/src/index.ts"),
    },
  },
});
