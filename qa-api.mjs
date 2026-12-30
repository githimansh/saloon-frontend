import { writeFile } from "node:fs/promises";
if (process.env.PGPORT !== "55483" || process.env.ADMIN_MOBILE !== "9000000001")
  throw Error("QA only");
const base = "http://127.0.0.1:8183/api/v1",
  log = [];
async function request(method, path, token, data, headers = {}) {
  const r = await fetch(base + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...headers,
    },
    body: data === undefined ? undefined : JSON.stringify(data),
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  return {
    status: r.status,
    body: await r.json().catch(() => null),
    origin: r.headers.get("access-control-allow-origin"),
  };
}
function check(name, ok) {
  log.push({ name, pass: !!ok });
  if (!ok) console.log("FAIL", name);
}
async function test(method, path, status, token, data, headers) {
  const result = await request(method, path, token, data, headers);
  check(
    method + " " + path + " expected " + status + " got " + result.status,
    [status].flat().includes(result.status),
  );
  return result;
}
const login = async (mobile) =>
  (
    await test("POST", "/auth/login", 200, null, {
      mobile,
      password: process.env.ADMIN_PASSWORD,
    })
  ).body.token;
const admin = await login(process.env.ADMIN_MOBILE),
  owner = await login("0000000005");
await test("GET", "/salon/settings", 401);
await test("GET", "/admin/salons", 403, owner);
await test("GET", "/salon/customers", 403, admin);
const origin = "http://localhost:5183";
check(
  "CORS exact origin",
  (
    await test("OPTIONS", "/auth/login", 200, null, undefined, {
      Origin: origin,
      "Access-Control-Request-Method": "POST",
    })
  ).origin === origin,
);
await test("OPTIONS", "/auth/login", 403, null, undefined, {
  Origin: "http://localhost:5199",
  "Access-Control-Request-Method": "POST",
});
const c = "/salon/customers",
  valid = {
    name: "QA कविता & Co.",
    mobile: "8" + String(Date.now()).slice(-9),
  };
for (const bad of [
  {},
  { ...valid, mobile: "abc" },
  { ...valid, name: "x".repeat(101) },
  { ...valid, name: null },
  { ...valid, unknown: 1 },
])
  await test("POST", c, 400, owner, bad);
const id = (await test("POST", c, 200, owner, valid)).body.id;
await test("POST", c, 409, owner, valid);
const racing = {
  ...valid,
  mobile: "7" + valid.mobile.slice(1),
  name: "Concurrent",
};
const pair = await Promise.all([
  request("POST", c, owner, racing),
  request("POST", c, owner, racing),
]);
check(
  "one concurrent create and one conflict",
  pair
    .map((r) => r.status)
    .sort()
    .join(",") === "200,409",
);
await test("PUT", c + "/" + id, 409, owner, racing);
await test(
  "DELETE",
  c + "/" + pair.find((r) => r.status === 200).body.id,
  200,
  owner,
);
check(
  "Hindi round trip",
  (
    await test("GET", c + "?search=" + encodeURIComponent("कविता"), 200, owner)
  ).body.some((x) => x.id === id && x.name === valid.name),
);
await test("PUT", c + "/" + id, 200, owner, { ...valid, name: "QA Edited" });
await test("DELETE", c + "/" + id, 200, owner);
check(
  "archived hidden",
  !(await test("GET", c + "?search=Edited", 200, owner)).body.some(
    (x) => x.id === id,
  ),
);
for (const p of [
  c + "?size=501",
  c + "?page=-1",
  "/salon/dashboard?fromDate=invalid",
  "/salon/dashboard?fromDate=2026-12-30&toDate=2026-12-01",
])
  await test("GET", p, 400, owner);
await test("GET", "/salon/staff/99999999", 404, owner);
for (const quantity of [0, -1000001, 1000001, -100])
  await test("POST", "/salon/inventory", [400, 409], owner, {
    product_id: 1,
    quantity,
    reason: "QA",
  });
for (const p of ["", "/services", "/customers"])
  await test("GET", "/salon/reports/staff-performance/1" + p, 200, owner);
const times = [];
for (let i = 0; i < 30; i++) {
  const t = performance.now();
  const r = await request("GET", "/salon/dashboard", owner);
  if (r.status === 200) times.push(performance.now() - t);
}
check("30 dashboard reads", times.length === 30);
times.sort((a, b) => a - b);
check(
  "concurrent read batch",
  (
    await Promise.all(Array.from({ length: 5 }, () => request("GET", c, owner)))
  ).every((r) => r.status === 200),
);
await test("POST", "/auth/logout", 200, owner);
await test("GET", "/salon/settings", 401, owner);
await writeFile(
  "../testing-reports/api-checks.json",
  JSON.stringify({ log, ms: times }, null, 2),
);
console.log(log.length, times[14], times[28]);
if (log.some((t) => !t.pass)) process.exitCode = 1;
