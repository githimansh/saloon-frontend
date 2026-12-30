import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { writeFile } from "node:fs/promises";

const env = process.env;
assert.match(env.TEST_API, /^http:\/\/127\.0\.0\.1:818[34]$/);
assert.match(
  env.DB_URL,
  /^jdbc:postgresql:\/\/127\.0\.0\.1:55483\/qa_ready_\w+$/,
);
assert.match(env.QA_JAVA_PID || "", /^\d+$/);
assert.equal(env.ADMIN_MOBILE, "9000000001");
assert.ok(env.ADMIN_PASSWORD);
function sample() {
  const script =
    "Get-Process -Id " +
    env.QA_JAVA_PID +
    " | Select-Object CPU,WorkingSet64,PeakWorkingSet64 | ConvertTo-Json -Compress";
  const shell =
    env.SystemRoot + "/System32/WindowsPowerShell/v1.0/powershell.exe";
  return JSON.parse(
    execFileSync(shell, ["-NoProfile", "-Command", script], {
      encoding: "utf8",
      windowsHide: true,
    }),
  );
}
async function api(path, token, data) {
  const r = await fetch(env.TEST_API + "/api/v1" + path, {
    method: data ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: "Bearer " + token }),
    },
    body: JSON.stringify(data),
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  assert.equal(r.status, 200, path);
  return r.json();
}
const login = async (mobile) =>
  (await api("/auth/login", null, { mobile, password: env.ADMIN_PASSWORD }))
    .token;
const admin = await login(env.ADMIN_MOBILE);
sample();
const users = [];
for (let i = 0; i < 20; i++) {
  const mobile = String(7000000000 + i);
  await api("/admin/salons", admin, {
    mobile,
    name: "Load " + i,
    password: env.ADMIN_PASSWORD,
    active: true,
  });
  const token = await login(mobile);
  const name = "Fixture " + i;
  await api("/salon/customers", token, { name, mobile });
  users.push({ token, name });
}
const results = [];
const sustained = env.QA_PACED === "yes";
const paths = [
  "/customers",
  "/dashboard",
  "/staff",
  "/invoices",
  "/reports/staff-performance",
];
for (const count of [5, 10, 20]) {
  const times = [];
  let errors = 0;
  const before = sample();
  const start = performance.now();
  await Promise.all(
    users.slice(0, count).map(async ({ token, name }) => {
      for (let i = 0; sustained ? performance.now() - start < 30000 : i < 50; i++) {
        const path = paths[i % paths.length];
        const t = performance.now();
        try {
          const data = await api("/salon" + path, token);
          if (path === "/customers")
            assert.deepEqual(
              data.map((c) => c.name),
              [name],
            );
        } catch {
          errors++;
        }
        times.push(performance.now() - t);
        if (sustained) await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }),
  );
  const duration = performance.now() - start;
  const after = sample();
  times.sort((a, b) => a - b);
  const pct = (p) => +times[Math.ceil(times.length * p) - 1].toFixed(2);
  results.push({
    users: count,
    requests: times.length,
    errors,
    errorPct: (100 * errors) / times.length,
    p50Ms: pct(0.5),
    p95Ms: pct(0.95),
    p99Ms: pct(0.99),
    maxMs: pct(1),
    durationMs: Math.round(duration),
    rps: Math.round((times.length * 1000) / duration),
    javaCpuSeconds: +(after.CPU - before.CPU).toFixed(3),
    javaEndMiB: Math.round(after.WorkingSet64 / 1048576),
    javaLifetimePeakMiB: Math.round(after.PeakWorkingSet64 / 1048576),
  });
}
await writeFile(
  sustained ? "../testing-reports/load-paced.json" : "../testing-reports/load.json",
  JSON.stringify(results, null, 2),
);
assert.ok(results.every((r) => !r.errors));
