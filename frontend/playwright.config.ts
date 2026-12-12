import path from "path";
import { defineConfig } from "@playwright/test";

const repoRoot = path.join(__dirname, "..");
const outputDir = path.join(repoRoot, ".e2e-output");
const tempDir = path.join(repoRoot, ".e2e-temp");
const modelDir = path.join(repoRoot, ".e2e-models");

export default defineConfig({
  testDir: "./e2e",
  testMatch: "studio.spec.ts",
  timeout: 60_000,
  use: { baseURL: "http://127.0.0.1:3000" },
  webServer: [
    {
      command: "python3 web_ui.py",
      cwd: repoRoot,
      url: "http://127.0.0.1:8787/api/health",
      timeout: 120_000,
      reuseExistingServer: false,
      env: {
        ...process.env,
        CANVAS_MOCK: "1",
        CANVAS_API_TOKEN: "ci-test-token",
        CANVAS_BIND_HOST: "127.0.0.1",
        CANVAS_OUTPUT_DIR: outputDir,
        CANVAS_TEMP_DIR: tempDir,
        CANVAS_MODEL_DIR: modelDir,
      },
    },
    {
      command: "npm run dev -- --hostname 127.0.0.1 --port 3000",
      cwd: __dirname,
      url: "http://127.0.0.1:3000",
      timeout: 120_000,
      reuseExistingServer: false,
      env: {
        ...process.env,
        CANVAS_API_TOKEN: "ci-test-token",
        CANVAS_ENGINE_URL: "http://127.0.0.1:8787",
        NEXT_PUBLIC_API_URL: "http://127.0.0.1:8787",
        NEXT_TELEMETRY_DISABLED: "1",
      },
    },
  ],
});
