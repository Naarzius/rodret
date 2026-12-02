import { test } from "node:test";
import { strict as assert } from "node:assert";
import { taBortMalverkstad } from "./malverkstad-borttagning";

test("Deleting a transferred workshop targets only its session, not registered goals", async () => {
  const calls: string[] = [];
  await taBortMalverkstad({ from: (table) => {
    calls.push(table);
    return { delete: () => ({ eq: (column, id) => {
      calls.push(column, id);
      return { select: async () => ({ data: [{ id }], error: null }) };
    } }) };
  } }, "transferred-workshop");
  assert.deepEqual(calls, ["planeringssession", "id", "transferred-workshop"]);
});

test("A deletion rejected by access rules is not reported as successful", async () => {
  await assert.rejects(taBortMalverkstad({ from: () => ({ delete: () => ({
    eq: () => ({ select: async () => ({ data: [], error: null }) }),
  }) }) }, "restricted-workshop"));
});