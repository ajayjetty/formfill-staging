import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error a plain script with no types of its own
import { check } from "../scripts/evidence.mjs";

test("every ticked task in TASKS.md has evidence that still resolves: a named test, a file, or a CI job", () => {
  const { problems, ticked } = check() as { problems: string[]; ticked: unknown[] };
  assert.deepEqual(problems, []);
  assert.ok(ticked.length > 100);
});
