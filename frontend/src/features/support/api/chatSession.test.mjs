import assert from "node:assert/strict";
import { test } from "node:test";
import { notifySupportSessionChanged, watchSupportTab } from "./chatSession.ts";

test("sign-in notifications and document exit invalidate chat, while tab switching does not", () => {
  globalThis.window = new EventTarget();
  globalThis.document = Object.assign(new EventTarget(), { visibilityState: "visible" });
  let messageKey;
  globalThis.localStorage = { setItem: (key) => { messageKey = key; } };
  const notifications = [];
  const unwatch = watchSupportTab((message) => notifications.push(message));

  notifySupportSessionChanged();
  assert.equal(notifications.length, 1);
  assert.match(notifications[0], /sign-in may have changed/);

  window.dispatchEvent(Object.assign(new Event("storage"), { key: "unrelated" }));
  assert.equal(notifications.length, 1);
  window.dispatchEvent(Object.assign(new Event("storage"), { key: messageKey }));
  assert.equal(notifications.length, 2);

  document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(notifications.length, 2);
  document.visibilityState = "hidden";
  document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(notifications.length, 2);
  window.dispatchEvent(new Event("pagehide"));
  assert.equal(notifications.length, 3);
  assert.match(notifications[2], /left this page/);

  unwatch();
  notifySupportSessionChanged();
  window.dispatchEvent(new Event("pagehide"));
  assert.equal(notifications.length, 3);
});
