import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.{ts,tsx}"],
    exclude: [
      "**/node_modules/**",
      "**/.next/**",
      "**/.tokenpilot-backups/**",
      "**/.gemini-update-backup-*/**",
      "**/GeminiModelFix/**",
    ],
  },
});
