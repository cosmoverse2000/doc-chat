import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig(({ mode }) => ({
  test: {
    env: loadEnv(mode, "../..", ""),
    globalSetup: ["./test/global-setup.ts"],
  },
}));
