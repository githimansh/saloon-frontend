import test from "node:test";
import assert from "node:assert/strict";
import { rangeError } from "../src/utils.js";

test("inclusive leap year is allowed, 367 days is rejected", () => {
  assert.equal(rangeError("2024-01-01", "2024-12-31"), "");
  assert.match(rangeError("2024-01-01", "2025-01-01"), /366/);
});
test("missing, invalid and reversed report dates", () => {
  assert.match(rangeError("", "2026-01-01"), /both/);
  assert.match(rangeError("invalid", "2026-01-01"), /valid/);
  assert.match(rangeError("2026-01-02", "2026-01-01"), /before/);
});
