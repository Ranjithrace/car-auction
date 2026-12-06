import assert from "node:assert/strict";
import { test } from "node:test";
import { accountChangedEvent, apiRequest, setAccountContext } from "./apiClient.ts";

test("domain requests send the rendering session context and signal a server mismatch", async (t) => {
  globalThis.document = { cookie: "csrftoken=current-cookie" };
  globalThis.window = new EventTarget();
  let changes = 0;
  window.addEventListener(accountChangedEvent, () => { changes++; });
  const fetch = t.mock.method(globalThis, "fetch", async (path, { headers }) => {
    if (path === "/api/accounts/session/") {
      assert.equal(headers["X-Account-Context"], undefined);
      return Response.json({ user: null, context: "anonymous" });
    }
    assert.equal(headers["X-Account-Context"], "rendered-session");
    assert.equal(headers["X-CSRFToken"], "current-cookie");
    return Response.json({ code: "account_changed", detail: "Your sign-in changed." }, { status: 409 });
  });
  setAccountContext("rendered-session");
  await assert.rejects(apiRequest("accounts/profile/", "PUT", {}), /Your sign-in changed/);
  assert.equal(changes, 1);
  assert.equal((await apiRequest("accounts/session/")).context, "anonymous");
  assert.equal(fetch.mock.callCount(), 2);
});

test("a response for a previous rendering session is discarded", async (t) => {
  globalThis.document = { cookie: "" };
  let reply;
  t.mock.method(globalThis, "fetch", () => new Promise(resolve => { reply = resolve; }));
  setAccountContext("old");
  const inFlight = apiRequest("payments/checkout/", "POST", {});
  const rejected = assert.rejects(inFlight, /sign-in changed/);
  setAccountContext("new");
  reply(Response.json({ url: "https://checkout.stripe.com/test" }));
  await rejected;
});
