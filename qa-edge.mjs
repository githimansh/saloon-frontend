import { chromium } from "playwright-core";
import { writeFile } from "node:fs/promises";
if (process.env.PGPORT !== "55483") throw Error("QA only");
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--disable-gpu", "--renderer-process-limit=2"],
});
const page = await browser.newPage({ viewport: { width: 1366, height: 820 } });
page.setDefaultTimeout(25000);
const out = "../testing-reports/",
  checks = [],
  trace = [];
let fault = "",
  errors = 0;
page.on("pageerror", () => errors++);
page.on("console", (m) => {
  if (m.type() === "error") trace.push(["console-error", fault]);
});
page.on("requestfailed", (r) =>
  trace.push(["failed", new URL(r.url()).pathname, fault]),
);
await page.route("**/api/v1/**", async (route) => {
  const req = route.request(),
    url = new URL(req.url());
  trace.push([req.method(), url.pathname, fault]);
  if (fault === "offline") return route.abort("internetdisconnected");
  if (fault === "empty" && url.pathname.endsWith("/customers"))
    return route.fulfill({ status: 204 });
  if (fault === "500" || fault === "401")
    return route.fulfill({
      status: Number(fault),
      json: { message: "QA service unavailable" },
    });
  if (fault === "slow") await new Promise((r) => setTimeout(r, 900));
  const response = await route.fetch({
    url: "http://127.0.0.1:8183" + url.pathname + url.search,
  });
  trace.push(["response",url.pathname,response.status()]);
  await route.fulfill({ response });
  await response.dispose();
});
const pass = (name) => checks.push(name);
const go = (name) => page.getByRole("link", { name, exact: true }).click();
const heading = (name) =>
  page.getByRole("heading", { name, level: 1, exact: true }).waitFor();
const submit = () =>
  page
    .locator("form button[type=submit],form button:not([type])")
    .last()
    .click();
try {
  await page.goto("http://localhost:5183/staff");
  const loadMs = await page.evaluate(
    () => performance.getEntriesByType("navigation")[0].duration,
  );
  await submit();
  if ((await page.locator("input:invalid").count()) !== 2)
    throw Error("empty login");
  pass("required inputs");
  await page.fill("[name=mobile]", "0000000005");
  await page.fill("[name=password]", process.env.ADMIN_PASSWORD);
  fault = "offline";
  await submit();
  await page.getByText(/Check your connection/).waitFor();
  pass("offline login");
  fault = "500";
  await submit();
  await page.getByText("QA service unavailable").waitFor();
  pass("server error");
  fault = "slow";
  await submit();
  await page.locator("form button:disabled").waitFor();
  pass("pending button disabled");
  await heading("Dashboard");
  fault = "";
  await page.goto("http://localhost:5183/customers");
  await heading("Customers");
  pass("session direct route");
  fault = "empty";
  await page.getByLabel("Search", { exact: true }).fill("empty");
  await page.getByText(/Empty server response/).waitFor();
  pass("empty response exits loading state");
  fault = "";
  await page.getByLabel("Search", { exact: true }).fill("Sample Customer");
  await page.locator("tbody").getByText("Sample Customer").first().waitFor();
  pass("customer search");
  await go("Settings");
  await heading("Settings");
  await page.goBack();
  await heading("Customers");
  await page.goForward();
  await heading("Settings");
  pass("back and forward");
  const input = page.locator("input[type=file]").first();
  await input.setInputFiles({
    name: "invalid.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("bad"),
  });
  await page.getByText(/Choose a PNG/).waitFor();
  pass("invalid image rejected");
  const logo = await page.locator(".top").screenshot();
  await input.setInputFiles({
    name: "qa.png",
    mimeType: "image/png",
    buffer: logo,
  });
  await page.locator(".upload img").first().waitFor();
  await page.getByRole("button", { name: "Save Changes" }).click();
  await page.getByRole("status").waitFor();
  if((await page.getByRole("status").innerText())!=="Changes saved")throw Error("Save");
  await page.reload();
  await page.locator(".upload img").first().waitFor();
  pass("PNG save and reload");
  fault = "401";
  await go("Staff Management");
  await page.locator("[name=mobile]").waitFor();
  if (await page.evaluate(() => !!sessionStorage.token))
    throw Error("stale session");
  pass("401 clears session");
  if (errors) throw Error("page error");
  pass("no uncaught errors");
  console.log(checks.length, loadMs);
} catch (e) {
  console.log("stopped after", checks.length, e.name,e.stack.split("\n").find(l=>l.includes("qa-edge.mjs:")));
  await page.screenshot({ path: out + "screenshots/edge-failure.png" }).catch(()=>console.log("screenshot failed"));
  process.exitCode = 1;
} finally {
  await writeFile(
    out + "edge.json",
    JSON.stringify({ checks, trace, errors }, null, 2),
  );
  await browser.close();
}
