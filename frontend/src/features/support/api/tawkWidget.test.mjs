import assert from "node:assert/strict";
import { setImmediate } from "node:timers/promises";
import { test } from "node:test";

const widget = { propertyId: "testproperty", widgetId: "testwidget" };
const visitor = { userId: "7", hash: "test-only" };

async function setup(name, status = "online", otherTabHoldsLock = false) {
  const events = [];
  const scripts = [];
  let loginCallback;
  let logoutCallback;
  let maximized = false;
  let lockHeld = otherTabHoldsLock;
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: { locks: { request: async (_name, options, callback) => {
      assert.equal(options.ifAvailable, true);
      if (lockHeld) return callback(null);
      lockHeld = true;
      try {
        return await callback({});
      } finally {
        lockHeld = false;
      }
    } } },
  });
  globalThis.window = { location: { reload: () => events.push("reload") } };
  globalThis.document = Object.assign(new EventTarget(), {
    visibilityState: "visible",
    createElement: () => ({ remove() {} }),
    head: { append: (script) => scripts.push(script) },
  });
  const chat = await import(`./tawkWidget.ts?${name}`);
  const controller = new AbortController();
  const options = {
    accountId: 7,
    signal: controller.signal,
    getConfig: async () => ({ widget, accountId: 7 }),
    getContext: async () => visitor,
    onStatus: (value) => events.push(value),
    onInvalidated: (message) => events.push(message),
    onMinimized: () => events.push("dismissed"),
  };

  function ready() {
    Object.assign(window.Tawk_API, {
      hideWidget: () => events.push("hide"),
      showWidget: () => events.push("show"),
      maximize: () => {
        maximized = true;
        events.push("maximize");
      },
      minimize: () => {
        maximized = false;
        events.push("minimize");
        window.Tawk_API.onChatMinimized();
      },
      isChatMaximized: () => maximized,
      getStatus: () => {
        events.push("status");
        return typeof status === "function" ? status() : status;
      },
      login: (context, done) => {
        events.push(`login:${context.userId}`);
        loginCallback = done;
      },
      logout: (done) => {
        events.push("logout");
        logoutCallback = done;
      },
    });
    window.Tawk_API.onBeforeLoad();
    window.Tawk_API.onLoad();
  }

  return {
    ...chat, controller, options, events, scripts, ready,
    lockHeld: () => lockHeld,
    async close() {
      const closing = chat.closeSupportChat();
      await setImmediate();
      logoutCallback();
      await closing;
    },
    login: (error) => loginCallback(error),
    logout: (error) => logoutCallback(error),
  };
}

test("signed visitor and SDK must both be ready before provider login and offline opening", async () => {
  const h = await setup("offline", "offline");
  let sendContext;
  const opening = h.startSupportChat({
    ...h.options, getContext: () => new Promise((resolve) => { sendContext = resolve; }),
  });
  await setImmediate();
  assert.equal(h.scripts.length, 1);
  assert.equal(h.scripts[0].src, "https://embed.tawk.to/testproperty/testwidget");
  h.ready();
  await setImmediate();
  assert.equal(h.events.includes("login:7"), false);
  sendContext(visitor);
  await setImmediate();
  assert.deepEqual(h.events.slice(-2), ["status", "login:7"]);
  assert.equal(h.events.includes("show"), false);
  h.login();
  await opening;
  assert.deepEqual(h.events.slice(-3), ["show", "maximize", "offline"]);
  window.Tawk_API.onStatusChange("online");
  assert.equal(h.events.at(-1), "online");
  assert.equal(h.events.filter((event) => event === "status").length, 2);
  await h.close();
});

test("session rejection or mismatched account prevents widget initialization", async () => {
  const h = await setup("session");
  await assert.rejects(h.startSupportChat({
    ...h.options, getConfig: async () => { throw new Error("Sign in to use support."); },
  }), /Sign in/);
  await assert.rejects(h.startSupportChat({
    ...h.options, getConfig: async () => ({ widget, accountId: 8 }),
  }), /Sign in again/);
  assert.equal(h.scripts.length, 0);
});

test("foreign visitor context and script errors never reach provider login", async () => {
  const h = await setup("context");
  const opening = h.startSupportChat({
    ...h.options, getContext: async () => ({ ...visitor, userId: "8" }),
  });
  const denied = assert.rejects(opening, /Sign in again/);
  await setImmediate();
  h.ready();
  await denied;
  assert.equal(h.events.some((event) => event.startsWith("login:")), false);

  const failed = await setup("script-error");
  const scriptError = assert.rejects(failed.startSupportChat(failed.options), /could not load/);
  await setImmediate();
  failed.scripts[0].onerror();
  await scriptError;
  assert.equal(failed.events.includes("show"), false);
});

test("provider callback failure stays hidden and resets the visitor", async () => {
  const h = await setup("login-error");
  const failed = assert.rejects(h.startSupportChat(h.options), /verify your visitor/);
  await setImmediate();
  h.ready();
  await setImmediate();
  h.login(new Error("provider rejection"));
  await setImmediate();
  assert.equal(h.events.includes("logout"), true);
  h.logout();
  await failed;
  assert.equal(h.events.includes("show"), false);
});

test("leaving during login hides the widget and waits for logout before the next account", async () => {
  const h = await setup("switch");
  const first = assert.rejects(h.startSupportChat(h.options), { name: "AbortError" });
  await setImmediate();
  h.ready();
  await setImmediate();
  h.controller.abort();
  const closing = h.closeSupportChat();
  const second = h.startSupportChat({
    ...h.options, accountId: 8, signal: new AbortController().signal,
    getConfig: async () => ({ widget, accountId: 8 }),
    getContext: async () => ({ ...visitor, userId: "8" }),
  });
  h.login();
  await setImmediate();
  assert.equal(h.events.includes("show"), false);
  assert.equal(h.events.includes("login:8"), false);
  assert.equal(h.events.includes("logout"), true);
  assert.equal(h.lockHeld(), true);
  h.logout();
  await first;
  await closing;
  await setImmediate();
  h.login();
  await second;
  assert.equal(h.scripts.length, 1);
  assert.deepEqual(h.events.slice(-3), ["show", "maximize", "online"]);
  await h.close();
  assert.equal(h.lockHeld(), false);
});

test("a failed provider logout blocks reuse of the widget", async () => {
  const h = await setup("logout-error");
  const opening = h.startSupportChat(h.options);
  await setImmediate();
  h.ready();
  await setImmediate();
  h.login();
  await opening;
  const closing = h.closeSupportChat();
  await setImmediate();
  h.logout(new Error("provider rejection"));
  await closing;
  await assert.rejects(h.startSupportChat(h.options), /could not reset safely/);
  assert.equal(h.lockHeld(), true);
  assert.equal(h.events.filter((event) => event === "show").length, 1);
});

test("SDK readiness times out without opening the widget", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const h = await setup("timeout");
  const failed = assert.rejects(h.startSupportChat(h.options), /did not load in time/);
  await setImmediate();
  t.mock.timers.tick(10_000);
  await failed;
  assert.equal(h.events.includes("show"), false);
});


test("changed profile context is accepted after resetting the previous visitor", async () => {
  const h = await setup("profile-change");
  const opening = h.startSupportChat(h.options);
  await setImmediate();
  h.ready();
  await setImmediate();
  h.login();
  await opening;
  const reopened = h.startSupportChat({
    ...h.options, getContext: async () => ({ ...visitor, name: "Updated visitor" }),
  });
  await setImmediate();
  assert.equal(h.events.filter((event) => event === "login:7").length, 1);
  assert.equal(h.events.includes("logout"), true);
  h.logout();
  await setImmediate();
  assert.equal(h.events.filter((event) => event === "login:7").length, 2);
  assert.equal(h.events.filter((event) => event === "show").length, 1);
  h.login();
  await reopened;
  assert.equal(h.events.filter((event) => event === "show").length, 2);
  await h.close();
});

test("getStatus throwing after login triggers provider logout and never reveals the widget", async () => {
  let reads = 0;
  const h = await setup("status-throws-after-login", () => {
    if (++reads === 2) throw new Error("SDK broke");
    return "online";
  });
  const result = assert.rejects(h.startSupportChat(h.options), /determine agent availability/);
  await setImmediate();
  h.ready();
  await setImmediate();
  assert.deepEqual(h.events.slice(-2), ["status", "login:7"]);
  h.login();
  await setImmediate();
  assert.equal(h.events.includes("logout"), true);
  assert.equal(h.events.includes("show"), false);
  assert.equal(h.lockHeld(), true);
  h.logout();
  await result;
  assert.equal(h.events.at(-1), "hide");
  assert.equal(h.lockHeld(), false);
});

test("unknown availability prevents provider login", async () => {
  const h = await setup("status-unknown", () => undefined);
  const result = assert.rejects(h.startSupportChat(h.options), /determine agent availability/);
  await setImmediate();
  h.ready();
  await result;
  assert.equal(h.events.includes("status"), true);
  assert.equal(h.events.includes("login:7"), false);
  assert.equal(h.events.includes("logout"), false);
  assert.equal(h.events.includes("show"), false);
});

test("account change during provider login keeps the widget hidden and resets the visitor", async () => {
  const h = await setup("session-changed");
  let sessionAccount = 7;
  const result = assert.rejects(h.startSupportChat({
    ...h.options, getConfig: async () => ({ widget, accountId: sessionAccount }),
  }), /Sign in again/);
  await setImmediate();
  h.ready();
  await setImmediate();
  sessionAccount = 8;
  h.login();
  await setImmediate();
  assert.equal(h.events.includes("logout"), true);
  assert.equal(h.events.includes("show"), false);
  h.logout();
  await result;
});

test("the session check hides an open widget after session expiry", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const h = await setup("expired");
  let signedIn = true;
  const result = h.startSupportChat({
    ...h.options,
    getConfig: async () => {
      if (!signedIn) throw new Error("Sign in to use support.");
      return { widget, accountId: 7 };
    },
  });
  await setImmediate();
  h.ready();
  await setImmediate();
  h.login();
  await result;
  signedIn = false;
  t.mock.timers.tick(10_000);
  await setImmediate();
  assert.equal(h.events.some((event) => event.includes("sign-in could not be verified")), true);
  assert.deepEqual(h.events.slice(-2), ["hide", "logout"]);
  h.logout();
  await setImmediate();
  assert.equal(h.events.at(-1), "hide");
  assert.equal(h.lockHeld(), false);
});

test("another chat tab or a background tab prevents the embed from loading", async () => {
  const h = await setup("tab-lock", "online", true);
  await assert.rejects(h.startSupportChat(h.options), /another tab/);
  document.visibilityState = "hidden";
  await assert.rejects(h.startSupportChat(h.options), /visible tab/);
  assert.equal(h.scripts.length, 0);
});

test("a throwing hide method reloads the document and prevents reuse", async () => {
  const h = await setup("hide-error");
  const result = h.startSupportChat(h.options);
  await setImmediate();
  h.ready();
  await setImmediate();
  h.login();
  await result;
  window.Tawk_API.hideWidget = () => { throw new Error("could not hide"); };
  const closing = h.closeSupportChat();
  await setImmediate();
  assert.equal(h.events.includes("reload"), true);
  assert.equal(h.events.includes("logout"), true);
  h.logout();
  await closing;
  assert.equal(h.events.filter((event) => event === "reload").length, 1);
  assert.equal(h.lockHeld(), true);
  assert.equal(h.events.filter((event) => event === "show").length, 1);
});

test("returning to the tab verifies the session before restoring the same provider connection", async () => {
  let status = "online";
  const h = await setup("return-to-tab", () => status);
  let checkCount = 0;
  let finishCheck;
  const opening = h.startSupportChat({
    ...h.options,
    getConfig: async () => {
      if (++checkCount === 3) await new Promise((resolve) => { finishCheck = resolve; });
      return { widget, accountId: 7 };
    },
  });
  await setImmediate();
  h.ready();
  await setImmediate();
  h.login();
  await opening;
  document.visibilityState = "hidden";
  document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(h.lockHeld(), true);
  assert.equal(h.events.includes("minimize"), true);
  assert.equal(h.events.at(-1), "hide");

  status = "offline";
  window.Tawk_API.onStatusChange("offline");
  document.visibilityState = "visible";
  document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(h.events.filter((event) => event === "show").length, 1);
  finishCheck();
  await setImmediate();
  assert.deepEqual(h.events.slice(-3), ["show", "maximize", "offline"]);
  assert.equal(h.events.filter((event) => event === "login:7").length, 1);
  assert.equal(h.events.includes("logout"), false);
  await h.close();
});

test("app reopen after widget minimize reads updated status without a provider login", async () => {
  let status = "online";
  const h = await setup("minimize-reopen", () => status);
  const opening = h.startSupportChat(h.options);
  await setImmediate();
  h.ready();
  await setImmediate();
  h.login();
  await opening;
  window.Tawk_API.minimize();
  assert.deepEqual(h.events.slice(-3), ["minimize", "hide", "dismissed"]);
  document.visibilityState = "hidden";
  document.dispatchEvent(new Event("visibilitychange"));
  document.visibilityState = "visible";
  document.dispatchEvent(new Event("visibilitychange"));
  await setImmediate();
  assert.equal(h.events.filter((event) => event === "show").length, 1);
  status = "offline";
  window.Tawk_API.onStatusChange("offline");
  await h.startSupportChat(h.options);
  assert.deepEqual(h.events.slice(-3), ["show", "maximize", "offline"]);
  assert.equal(h.events.filter((event) => event === "login:7").length, 1);
  assert.equal(h.events.includes("logout"), false);
  await h.close();
});

test("failed foreground verification logs out without revealing the previous visitor", async () => {
  const h = await setup("return-expired");
  let sessionAccount = 7;
  const opening = h.startSupportChat({
    ...h.options, getConfig: async () => ({ widget, accountId: sessionAccount }),
  });
  await setImmediate();
  h.ready();
  await setImmediate();
  h.login();
  await opening;
  document.visibilityState = "hidden";
  document.dispatchEvent(new Event("visibilitychange"));
  sessionAccount = 8;
  document.visibilityState = "visible";
  document.dispatchEvent(new Event("visibilitychange"));
  await setImmediate();
  assert.equal(h.events.includes("logout"), true);
  assert.equal(h.events.filter((event) => event === "show").length, 1);
  h.logout();
  await setImmediate();
  assert.equal(h.lockHeld(), false);
});
