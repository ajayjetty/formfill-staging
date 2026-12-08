import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error a plain script with no types of its own
import { check } from "../scripts/evidence.mjs";

test("every ticked task has evidence that still resolves: a named test, a file, or a CI job (the ticks are checked where the private task list is on the machine)", () => {
  const { problems, ticked } = check() as { problems: string[]; ticked: unknown[] };
  assert.deepEqual(problems, []);
  assert.ok(ticked.length > 100);
});
