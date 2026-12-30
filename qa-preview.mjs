import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";

assert.equal(process.env.TEST_API, "http://127.0.0.1:8183");
assert.match(
  process.env.DB_URL,
  /^jdbc:postgresql:\/\/127\.0\.0\.1:55483\/qa_ready_\w+$/,
);
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--disable-gpu"],
});
try {
  const page = await browser.newPage();
  const issues = [];
  page.on("pageerror", () => issues.push("page error"));
  page.on("response", (r) => {
    if (r.status() >= 400) issues.push(r.status());
  });
  const base = "http://localhost:5183";
  await page.goto(base);
  await page.fill("[name=mobile]", "0000000005");
  await page.fill("[name=password]", process.env.ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(base + "/dashboard");
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByText("Download Excel").click(),
  ]);
  assert.match(file.suggestedFilename(), /^dashboard-.*\.xlsx$/);
  assert.equal(await file.failure(), null);
  await page.goto(base + "/invoices");
  await page.waitForFunction(() => {
    const selectors = document.querySelectorAll(".bill .add select");
    return (
      selectors.length >= 2 &&
      [...selectors].every((el) => el.options.length >= 502)
    );
  });
  const counts = await page
    .locator(".bill .add select")
    .evaluateAll((els) =>
      els.map(
        (el) =>
          new Set([...el.options].map((o) => o.value).filter(Boolean)).size,
      ),
    );
  assert.deepEqual(counts, [501, 501]);
  await page.reload();
  await page.waitForFunction(() => document.querySelector(".bill .add select")?.options.length === 502);
  await page.goto(base + "/payments");
  await page.getByRole("button", { name: "Collect" }).nth(50).waitFor();
  const dues = await page.getByRole("button", { name: "Collect" }).count();
  assert.equal(dues, 51);
  assert.deepEqual(issues, []);
  await writeFile(
    "../testing-reports/preview.json",
    JSON.stringify(
      {
        directCorsLogin: true,
        excel: true,
        services: counts[0],
        staff: counts[1],
        outstanding: dues,
        reload: true,
        issues,
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}
