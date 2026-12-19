import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/__tests__/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov", "html"],
      reportsDirectory: "./coverage",
      include: ["src/**/*.{ts,tsx}"],
      // What is excluded, and why. Everything not listed here counts, including
      // the code that is not tested yet: that is the point of the number.
      //
      // Previously ~35 entries hid whole directories (src/lib/admin/**,
      // src/components/Layouts/**, src/lib/supabase/**, every page.tsx) - the
      // places the tenant-isolation and security logic lives - so the headline
      // figure measured the easy part. Do not add a directory here to make the
      // number go up; add a test.
      exclude: [
        // Tests themselves and their support.
        "src/**/*.test.{ts,tsx}",
        "src/**/*.spec.{ts,tsx}",
        "src/__tests__/**",
        // Type declarations only; nothing executes.
        "src/lib/types.ts",
        "src/lib/admin/types.ts",
        "src/**/types.ts",
        // Next.js file-convention entry points: thin composition roots with no
        // logic of their own, exercised by `next build`. Logic they call is
        // counted wherever it lives.
        "src/app/**/layout.tsx",
        "src/app/**/page.tsx",
        "src/app/**/not-found.tsx",
        "src/app/**/opengraph-image.tsx",
        // WebGL / canvas code that jsdom cannot run (needs a real GPU context).
        "src/lib/fluid-simulation/**",
        "src/components/Fragments/MaskReveal/**",
      ],
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
});
