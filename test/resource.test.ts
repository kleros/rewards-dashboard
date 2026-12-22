import assert from "node:assert/strict";
import test from "node:test";

import { createResource, LoadError } from "../src/utils/resource.ts";

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

test("a resource loads once, however many pages ask for it", async () => {
  let loads = 0;
  const resource = createResource(async () => ({ data: ++loads }));
  resource.ensure();
  resource.ensure();
  assert.equal(resource.get().phase, "fetching");
  await tick();
  resource.ensure();
  await tick();
  assert.equal(loads, 1);
  assert.deepEqual([resource.get().phase, resource.get().data], ["done", 1]);
});

test("live data is loaded again once it is older than its limit", async () => {
  let clock = 0;
  let loads = 0;
  const resource = createResource(async () => ({ data: ++loads }), { maxAgeMs: 100, now: () => clock });
  resource.ensure();
  await tick();
  clock = 100;
  resource.ensure();
  await tick();
  assert.equal(loads, 1);
  clock = 101;
  resource.ensure();
  await tick();
  assert.equal(loads, 2);
});

test("a failed load reports every error, and is tried again on the next visit", async () => {
  let fail = true;
  const resource = createResource(async () => {
    if (fail) throw new LoadError(["first", "second"]);
    return { data: "ok", errors: ["one part missing"] };
  });
  resource.ensure();
  await tick();
  assert.deepEqual([resource.get().phase, resource.get().errors], ["error", ["first", "second"]]);
  fail = false;
  resource.ensure();
  await tick();
  assert.deepEqual(
    [resource.get().phase, resource.get().data, resource.get().errors],
    ["done", "ok", ["one part missing"]]
  );
});

test("a quiet refresh that loses a part keeps the complete data", async () => {
  let clock = 0;
  let errors: string[] = [];
  let loads = 0;
  const resource = createResource(async () => ({ data: ++loads, errors }), { maxAgeMs: 100, now: () => clock });
  resource.ensure();
  await tick();
  clock = 101;
  errors = ["one part missing"];
  resource.ensure();
  await tick();
  assert.equal(loads, 2);
  assert.deepEqual([resource.get().phase, resource.get().data, resource.get().errors], ["done", 1, []]);
  // It is still old, so the next visit tries again.
  errors = [];
  resource.ensure();
  await tick();
  assert.deepEqual([resource.get().data, resource.get().errors], [3, []]);
});
