import fs from "fs";
import os from "os";
import path from "path";
import { expect, test, _electron as electron } from "@playwright/test";

const repoRoot = path.join(__dirname, "../..");

test("launch the studio and keep an unwired model from generating", async () => {
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), "canvas-electron-"));
  const app = await electron.launch({
    cwd: repoRoot,
    args: [`--user-data-dir=${userData}`, repoRoot],
    env: { ...process.env, NODE_ENV: "production" },
  });
  try {
    const page = await app.firstWindow();
    await expect(page.getByRole("heading", { name: "Create account" })).toBeVisible();
    await page.getByPlaceholder("Email").fill("ada@example.com");
    await page.getByPlaceholder("Password").fill("correct horse");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("No generations yet")).toBeVisible({ timeout: 20_000 });

    await page.getByRole("button", { name: /DALL·E 3/ }).click();
    const midjourney = page.getByRole("button", { name: /Midjourney/ });
    await expect(midjourney).toBeVisible();
    await expect(midjourney).toBeDisabled();
    await expect(midjourney).toHaveAttribute("title", /No request will be sent/);
  } finally {
    await app.close();
  }
});
