import assert from "node:assert/strict";
import { test } from "node:test";
import { beginSubmission } from "./submissionLock.ts";

test("a second submit is rejected synchronously until the pending request settles", async () => {
  const lock = { current: false };
  let failRequest;
  const response = new Promise((_, reject) => { failRequest = reject; });
  let calls = 0;
  async function submit() {
    const release = beginSubmission(lock);
    if (!release) return;
    try {
      calls++;
      await response;
    } finally {
      release();
    }
  }

  const pending = assert.rejects(submit(), /invalid subject/);
  await submit();
  assert.equal(calls, 1);
  failRequest(new Error("invalid subject"));
  await pending;
  const retry = beginSubmission(lock);
  assert.equal(typeof retry, "function");
  retry();
  assert.equal(lock.current, false);
});
