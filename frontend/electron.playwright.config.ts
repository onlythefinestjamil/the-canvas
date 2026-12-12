import path from "path";
import { defineConfig } from "@playwright/test";

const repoRoot = path.join(__dirname, "..");

export default defineConfig({
  testDir: "./e2e",
  testMatch: "electron.spec.ts",
  timeout: 90_000,
  use: {},
  metadata: { repoRoot },
});
