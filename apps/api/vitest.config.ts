import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig(({ mode }) => ({
  test: {
    // AI modules are stubbed in tests, so placeholder keys are enough
    env: {
      LLAMA_CLOUD_API_KEY: "test",
      VOYAGE_API_KEY: "test",
      VOYAGE_EMBED_MODEL: "test",
      VOYAGE_RERANK_MODEL: "test",
      GEMINI_API_KEY: "test",
      GEMINI_MODEL: "test",
      ...loadEnv(mode, "../..", ""),
    },
    globalSetup: ["./test/global-setup.ts"],
  },
}));
