import test from "node:test";
import assert from "node:assert/strict";
import { allPages } from "../src/api/pages.js";

test("large catalogs include record 501 in original order", async () => {
  const rows = Array.from({ length: 501 }, (_, i) => i + 1);
  assert.deepEqual(
    await allPages((p, n) => rows.slice(p * n, (p + 1) * n)),
    rows,
  );
});
test("exact page boundary stops at empty page", async () => {
  const calls = [];
  assert.deepEqual(
    await allPages((p) => {
      calls.push(p);
      return p ? [] : [1, 2];
    }, 2),
    [1, 2],
  );
  assert.deepEqual(calls, [0, 1]);
});
test("a failed second page cannot silently return a partial catalog", async () => {
  await assert.rejects(
    allPages((p) => (p ? null : [1]), 1),
    /Invalid list/,
  );
});
