import test from "node:test";
import assert from "node:assert/strict";
import { local, dates, totals } from "../src/utils.js";
test("salon midnight and inclusive ranges", () => {
  assert.equal(local("2025-12-31T18:30Z", "Asia/Kolkata"), "2026-01-01T00:00");
  assert.deepEqual(dates("2026-01-01", "Last 7 days"), [
    "2025-12-26",
    "2026-01-01",
  ]);
});
test("discount before GST", () =>
  assert.deepEqual(
    totals([{ price: 100, quantity: 2, discount: 10 }], 10, 18),
    { net: 180, gst: 32.4, total: 212.4 },
  ));

test("calendar month and year boundaries", () => {
  assert.deepEqual(dates("2026-01-15", "Last month"), [
    "2025-12-01",
    "2025-12-31",
  ]);
  assert.deepEqual(dates("2024-03-31", "Last month"), [
    "2024-02-01",
    "2024-02-29",
  ]);
  assert.deepEqual(dates("2026-06-11", "This month"), [
    "2026-06-01",
    "2026-06-11",
  ]);
});
test("report line and bill discount fixture", () => {
  assert.deepEqual(totals([{ price: 50, quantity: 2, discount: 10 }], 5, 18), {
    net: 85,
    gst: 15.3,
    total: 100.3,
  });
});
