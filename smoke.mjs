import { chromium } from "playwright-core";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { writeFile, mkdir } from "node:fs/promises";
assert.equal(process.env.TEST_API, "http://127.0.0.1:8183");
assert.equal(process.env.ADMIN_MOBILE, "9000000001");
const out = "../testing-reports/screenshots/";
await mkdir(out, { recursive: true });
const events = [];
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
  args: ["--disable-gpu", "--renderer-process-limit=2"],
  headless: true,
});
const page = await browser.newPage();
await page.coverage.startJSCoverage({ resetOnNavigation: false });
const actionsChecked = [];
page.setDefaultTimeout(20000);
page.on("response", (r) => {
  const p = new URL(r.url()).pathname;
  if (p.startsWith("/api/")) events.push([r.request().method(), p, r.status()]);
});
await page.route("**/api/v1/**", async (route) => {
  const response = await route.fetch({
    url:
      process.env.TEST_API +
      new URL(route.request().url()).pathname +
      new URL(route.request().url()).search,
  });
  const headers = response.headers();
  if (route.request().url().includes("/export/excel"))
    delete headers["content-disposition"];
  await route.fulfill({ response, headers });
  await response.dispose();
});
async function checkExports() {
  const downloads = await page.locator(".downloads").boundingBox();
  const metrics = await page.locator(".metrics").boundingBox();
  assert.ok(downloads.y + downloads.height <= metrics.y);
}
async function centered() {
  const rect = await page.locator("dialog[open]").boundingBox();
  const { width, height } = page.viewportSize();
  assert.ok(
    Math.abs(rect.x + rect.width / 2 - width / 2) < 2 &&
      Math.abs(rect.y + rect.height / 2 - height / 2) < 2,
    JSON.stringify(rect),
  );
}
async function fits() {
  const width = await page.evaluate(
    () => document.documentElement.scrollWidth - innerWidth,
  );
  assert.ok(width <= 1, page.url() + " overflow " + width);
}
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const button = (name) => page.getByRole("button", { name }).click();
const go = (name) => page.getByRole("link", { name, exact: true }).click();
async function login(mobile) {
  await page.locator("[name=mobile]").fill(mobile);
  await page.locator("[name=password]").fill(process.env.ADMIN_PASSWORD);
  await button("Sign in");
}
async function add(values) {
  await button("Add new");
  await centered();
  let inputs = page.locator("dialog input");
  for (const [i, v] of values.entries()) await inputs.nth(i).fill(v);
  await button("Save changes");
  await page.locator("dialog").waitFor({ state: "detached" });
}
try {
  await page.goto("http://localhost:5183");
  await page.setViewportSize({ width: 320, height: 740 });
  await fits();
  await page.screenshot({ path: out + "login.png" });
  if (process.env.QA_EXISTING !== "yes") {
    await login(process.env.ADMIN_MOBILE);
    await add(["Test Studio", "0000000005", process.env.ADMIN_PASSWORD]);
    await page.getByText("Test Studio").first().waitFor();
    await fits();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.screenshot({ path: out + "salons.png" });
    await button("Sign out");
    await login("0000000005");
    await go("Settings");
    await page.getByPlaceholder("10-digit billing contact").fill("9876543210");
    await page.getByLabel("Website URL").fill("https://studio.example");
    await page.getByLabel("Instagram URL").fill("https://instagram.com/studio");
    await page.locator("textarea").last().fill("Visit again");
    await button("Save Changes");
    await page.getByText("Changes saved").waitFor();
    await page.reload();
    assert.equal(
      await page.getByLabel("Website URL").inputValue(),
      "https://studio.example",
    );
    await go("Staff Management");
    await add(["Test Stylist", "0000000006"]);
    await go("Services");
    for (const name of ["Test Cut", "Wash", "Combo"]) {
      await button("Add service");
      if (name === "Combo") {
        await page.getByText("Combo service").click();
        await page.getByText("Test Cut ·").click();
        await page.getByText("Wash ·").click();
      }
      await page
        .locator("dialog input:not([type=checkbox])")
        .first()
        .fill(name);
      await page.locator("dialog input[type=number]").fill("123");
      await button("Save changes");
      await page.locator("dialog").waitFor({ state: "detached" });
    }
    await go("Customers");
    await add(["Sample Customer", "0000000007"]);
    await go("Appointments");
    await button("Add new");
    for (const pick of await page
      .locator("dialog select")
      .all()
      .then((rows) => rows.slice(0, 3)))
      await pick.selectOption({ index: 1 });
    await page
      .locator("dialog input[type=datetime-local]")
      .fill("2027-01-10T12:00");
    await button("Save changes");
    await page.locator("tbody").getByText("Sample Customer").waitFor();
    await go("Inventory");
    await add(["Towels", "5"]);
    await button("Adjust stock");
    await page.locator("dialog select").selectOption({ index: 1 });
    await page.locator("dialog input[type=number]").fill("4");
    await page.locator("dialog input").last().fill("Opening");
    await button("Save changes");
    await page.locator("tbody").getByText("Opening").waitFor();
    await go("Expenses");
    await add(["Supplies", "50"]);
    await go("Dashboard");
    await button("Create Invoice");
    await centered();
    await page.getByPlaceholder("Enter customer name").fill("New Client");
    await page.getByPlaceholder("Enter 10 digit mobile").fill("1234567890");
    await page
      .locator(".add select")
      .first()
      .selectOption({ label: "Combo · Combo" });
    await page.locator(".add select").last().selectOption({ index: 1 });
    await button("Add Service");
    await page
      .locator("dialog")
      .getByRole("button", { name: /Create invoice/i })
      .click();
    await page.locator("dialog .sheet").getByText("Test Stylist").waitFor();
    for (const format of ["A4", "80", "58"]) {
      await page.getByLabel("Paper size").selectOption(format);
      const paper = page.locator("dialog .sheet");
      if (process.env.RECEIPT_PREVIEW && format === "A4")
        await paper.screenshot({ path: "invoice-preview.png" });
      await centered();
      assert.equal(
        await paper.innerHTML(),
        await page.locator(".printcopy").innerHTML(),
      );
      await paper.getByText("https://studio.example").waitFor();
      await paper.getByText("https://instagram.com/studio").waitFor();
      assert.ok(await paper.evaluate((el) => el.scrollWidth <= el.clientWidth));
      await page.evaluate(() => {
        window.print = () => {
          window.pageCSS = document.head.lastElementChild.textContent;
        };
      });
      await button("Print " + format);
      const css = await page.evaluate(() => window.pageCSS);
      assert.ok(css.includes(format));
      const style = await page.addStyleTag({ content: css });
      const pdf = await page.pdf({ preferCSSPageSize: true });
      assert.ok(pdf.length > 5000);
      const boxes = [
        ...pdf
          .toString("latin1")
          .matchAll(/\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)/g),
      ];
      assert.equal(boxes.length, 1);
      assert.ok(
        Math.abs(
          (Number(boxes[0][1]) * 25.4) / 72 -
            (format === "A4" ? 210 : Number(format)),
        ) < 1,
      );
      await style.evaluate((el) => el.remove());
    }
    await button("Close");
    await go("Customers");
    await page.getByText("New Client").waitFor();
    await go("Payments");
    await button("Collect");
    await button("Save changes");
    await page.locator("tbody").getByText("CASH").waitFor();
    await go("Dashboard");
    await page.locator("tbody").first().getByText("Test Stylist").waitFor();
    await checkExports();
    const from = page.getByLabel("From", { exact: true });
    const today = await from.inputValue();
    await from.fill("");
    await page.getByText("Choose both dates.").waitFor();
    assert.ok(await page.getByText("Download Excel").isDisabled());
    await from.fill(today);
    const [excel] = await Promise.all([
      page.waitForEvent("download"),
      button("Download Excel"),
    ]);
    assert.equal(
      excel.suggestedFilename(),
      "dashboard-" + today + "-" + today + ".xlsx",
    );
    assert.equal(
      (await readFile(await excel.path())).subarray(0, 2).toString(),
      "PK",
    );
    await page.getByLabel("Period", { exact: true }).selectOption("Today");
    if (process.env.UI_PREVIEW) await page.screenshot({ path: "dash.png" });
    await button("Preview / PDF");
    await button("Generate preview");
    const canvas = page.locator(".pdf-page canvas");
    await canvas.waitFor({ timeout: 25000 });
    await page.waitForFunction(
      () => document.querySelector(".pdf-page canvas")?.width > 1000,
    );
    assert.equal(
      await page.locator(".pdf-print").getAttribute("src"),
      await page.getByText("Open PDF").getAttribute("href"),
    );
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      button("Download PDF"),
    ]);
    assert.ok(download.suggestedFilename().endsWith(".pdf"));
    await page
      .locator(".pdf-text")
      .getByText("Business Performance Report")
      .waitFor();
    const previewBytes = await page
      .locator(".pdf-print")
      .evaluate(async (frame) =>
        Array.from(
          new Uint8Array(await (await fetch(frame.src)).arrayBuffer()),
        ),
      );
    assert.deepEqual(
      await readFile(await download.path()),
      Buffer.from(previewBytes),
    );
    if (process.env.REPORT_PREVIEW)
      await download.saveAs("sample-business-report.pdf");
    await page.setViewportSize({ width: 350, height: 740 });
    await centered();
    assert.ok(
      await page
        .locator(".business-report")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    );
    if (process.env.REPORT_PREVIEW)
      await page.screenshot({ path: "report-mobile.png" });
    await page.getByLabel("Invoice Details").uncheck();
    await button("Generate preview");
    await canvas.waitFor({ timeout: 20000 });
    await button("Close");
    await page.setViewportSize({ width: 1280, height: 800 });
    await button("dark theme");
    await page.reload();
    await page.locator(".ring").waitFor();
    assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
    await page.setViewportSize({ width: 390, height: 800 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await button("Navigation");
    await page.getByRole("navigation").getByText("Billing").click();
    await page.getByText("New Client").first().waitFor();
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.setViewportSize({ width: 1150, height: 650 });
    if (process.env.UI_PREVIEW) await page.screenshot({ path: "bill.png" });
  } else {
    await login("0000000005");
    await page.setViewportSize({ width: 1280, height: 800 });
  }
  await go("Staff Management");
  await page.locator(".staff-link").first().click();
  for (const period of [
    "Today",
    "Yesterday",
    "Last 7 days",
    "Last 30 days",
    "Custom",
  ]) {
    await page.getByRole("button", { name: period, exact: true }).click();
    const metrics = page.locator(".staff-numbers");
    await metrics.waitFor();
    await page.screenshot({ path: out + period + ".png" });
    if (period !== "Yesterday") assert.match(await metrics.innerText(), /123/);
  }
  await page.locator(".staff-dates input").first().fill("2099-01-01");
  await page.getByText(/From date must/).waitFor();
  await button("Close");
  for (const width of [320, 375, 390, 425, 768, 1024, 1366, 1440, 1920]) {
    await page.setViewportSize({ width, height: 740 });
    for (const name of [
      "Dashboard",
      "Customers",
      "Staff Management",
      "Services",
      "Appointments",
      "Billing",
      "Expenses",
      "Inventory",
      "Payments",
      "Reports",
      "Settings",
    ]) {
      if (!(await page.getByRole("link", { name, exact: true }).isVisible()))
        await button("Navigation");
      await go(name);
      await page
        .getByRole("heading", { name, exact: true, level: 1 })
        .waitFor();
      await page.locator("article section").first().waitFor();
      await page
        .getByText("Loading…", { exact: true })
        .first()
        .waitFor({ state: "hidden" });
      await fits();
      await page.screenshot({
        path: out + width + "-" + name + ".png",
        timeout: 30000,
      });
      if (["Dashboard", "Reports"].includes(name)) await checkExports();
      if (width <= 390) {
        for (const cell of await page
          .locator("article tbody tr:first-child td.actions")
          .all()) {
          const section = cell.locator("xpath=ancestor::section[1]");
          const end = section
            .getByRole("button", { name: "Actions →" })
            .first();
          if (await end.isVisible()) await end.click();
          for (const action of await cell.locator("button:enabled").all()) {
            await action.click({ trial: true });
            assert.ok(
              await action.evaluate((el) => {
                const r = el.getBoundingClientRect();
                const box = el.closest(".scroll").getBoundingClientRect();
                return (
                  r.left >= box.left &&
                  r.right <= box.right + 1 &&
                  el.contains(
                    document.elementFromPoint(
                      r.left + r.width / 2,
                      r.top + r.height / 2,
                    ),
                  )
                );
              }),
              name + " button hidden",
            );
            actionsChecked.push([width, name, await action.innerText()]);
          }
          if (name === "Customers") {
            await page.screenshot({ path: out + width + "-actions.png" });
            await cell.getByText("Edit").click();
            await centered();
            await button("Close");
            const dialog = page.waitForEvent("dialog").then((d) => d.dismiss());
            await cell.getByText("Archive").click();
            await dialog;
          }
        }
      }
      if (name === "Dashboard") {
        await button("Create Invoice");
        await centered();
        await page.locator("dialog .bill").waitFor();
        await button("Close");
      }
      if (
        [
          "Billing",
          "Customers",
          "Staff Management",
          "Services",
          "Expenses",
          "Dashboard",
          "Reports",
        ].includes(name)
      ) {
        const row = page
          .locator(
            name === "Billing"
              ? ".history tbody tr"
              : "article .scroll tbody tr",
          )
          .first();
        await row.waitFor();
        assert.equal(
          await row.evaluate((el) => getComputedStyle(el).display),
          "table-row",
        );
        assert.ok((await row.boundingBox()).height < 65);
        await page
          .locator("article .scroll:has(tbody tr) th")
          .first()
          .waitFor();
        await fits();
      }
      if (name === "Expenses") {
        await button("Add new");
        await centered();
        await button("Close");
      }
      if (name === "Billing") {
        if (width === 390 && process.env.UI_PREVIEW)
          await page
            .locator(".history")
            .screenshot({ path: "mobile-history.png" });
        await button("View");
        await page.locator("dialog .sheet").waitFor();
        await centered();
        await page.waitForFunction(() => {
          let el = document.querySelector(".preview");
          return el.scrollWidth <= el.clientWidth + 1;
        });
        await button("Close");
      }
    }
  }
  assert.deepEqual(errors, []);
  for (const w of [320, 375, 390])
    for (const label of ["Edit", "Archive", "View"])
      assert.ok(
        actionsChecked.some(
          ([width, , text]) => width === w && text.includes(label),
        ),
        w + label,
      );
  await writeFile(
    "../testing-reports/mobile-actions.json",
    JSON.stringify(actionsChecked, null, 2),
  );
  const coverage = new Map();
  for (const script of await page.coverage.stopJSCoverage()) {
    const path = new URL(script.url, "http://localhost").pathname;
    if (!path.startsWith("/src/") || !/\.jsx?$/.test(path)) continue;
    for (const f of script.functions) {
      const r = f.ranges[0];
      const key = [path, r.startOffset, r.endOffset].join(":");
      coverage.set(key, coverage.get(key) || r.count > 0);
    }
  }
  await writeFile(
    "../testing-reports/browser-coverage.json",
    JSON.stringify(
      {
        functions: coverage.size,
        called: [...coverage.values()].filter(Boolean).length,
        files: [...new Set([...coverage.keys()].map((k) => k.split(":")[0]))],
      },
      null,
      2,
    ),
  );
  console.log("Browser workflow passed");
} catch (e) {
  await page
    .screenshot({
      path: out + "regression-" + Date.now() + ".png",
      timeout: 5000,
    })
    .catch(() => console.error("Failure screenshot unavailable"));
  throw e;
} finally {
  await writeFile(
    "../testing-reports/network.json",
    JSON.stringify(events, null, 2),
  );
  await browser.close();
}
