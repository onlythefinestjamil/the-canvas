import { expect, test } from "@playwright/test";

test("signup, login, and a mock generation", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("email").fill("ada@example.com");
  await page.getByTestId("password").fill("correct horse");
  await page.getByTestId("signup").click();
  await expect(page.getByTestId("studio")).toBeVisible({ timeout: 20_000 });

  await page.getByTestId("logout").click();
  await page.getByTestId("login-tab").click();
  await page.getByTestId("email").fill("ada@example.com");
  await page.getByTestId("password").fill("correct horse");
  await page.getByTestId("login").click();
  await expect(page.getByTestId("studio")).toBeVisible();

  await page.getByTestId("prompt").fill("15 second test clip");
  await page.getByTestId("generate").click();
  await expect(page.getByTestId("result")).toContainText("Complete", { timeout: 30_000 });
});
