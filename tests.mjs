import test from "node:test";
import assert from "node:assert/strict";
import { pages, tools } from "./catalog.js";
test("selection, reverse and duplicates", () => {
  assert.deepEqual(pages("3-1, 2", 3), [2, 1, 0, 1]);
  assert.deepEqual(pages("", 2), [0, 1]);
  for (const invalid of ["0", "2-4", "1,", "-1"])
    assert.throws(() => pages(invalid, 3));
  assert.equal(new Set(tools.map((t) => t.id)).size, tools.length);
});
