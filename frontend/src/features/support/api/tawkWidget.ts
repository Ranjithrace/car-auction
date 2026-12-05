import type { VisitorContext, WidgetConfig } from "./supportApi";

export type AgentStatus = "online" | "away" | "offline";
type Callback = (error?: unknown) => void;
type ChatConfig = { widget: WidgetConfig; accountId: number };

type TawkApi = {
  onBeforeLoad?: () => void;
  onLoad?: () => void;
  onStatusChange?: (status: AgentStatus) => void;
  onChatMinimized?: () => void;
  onChatMaximized?: () => void;
  hideWidget: () => void;
  showWidget: () => void;
  maximize: () => void;
  minimize: () => void;
  isChatMaximized: () => boolean;
  getStatus: () => AgentStatus;
  login: (visitor: VisitorContext, callback: Callback) => void;
  logout: (callback: Callback) => void;
};

declare global {
  interface Window {
    Tawk_API?: Partial<TawkApi>;
    Tawk_LoadStart?: Date;
  }
}

const timeoutMs = 10_000;
const sessionCheckMs = 10_000;
class ChatTimeout extends Error {}

function within<T>(promise: Promise<T>, message: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new ChatTimeout(message)), timeoutMs);
    promise.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

function providerCall(call: (callback: Callback) => void, message: string) {
  return within(new Promise<void>((resolve, reject) => {
    call((error) => { if (error) reject(new Error(message)); else resolve(); });
  }), message);
}

let script: { url: string; ready: Promise<TawkApi> } | undefined;
let sdk: TawkApi | undefined;
let needsLogout = false;
let verified: VisitorContext | undefined;
let blocked = false;
let visible = false;
let reloadRequested = false;
let releaseTab: (() => void) | undefined;
let stopCheck: (() => void) | undefined;
let operation: Promise<unknown> = Promise.resolve();

function failToHide() {
  blocked = true;
  if (!reloadRequested) {
    reloadRequested = true;
    window.location.reload();
  }
}

function hideWidget() {
  try {
    window.Tawk_API?.hideWidget?.();
  } catch {
    failToHide();
  }
}

function conceal() {
  visible = false;
  const api = window.Tawk_API;
  try {
    // The launcher can remain interactive if hideWidget runs while maximized.
    if (api?.isChatMaximized?.()) api.minimize?.();
  } catch {
    failToHide();
  }
  hideWidget();
}

function stopMonitoring() {
  stopCheck?.();
  stopCheck = undefined;
}

function hideIfClosed() {
  if (!visible) conceal();
}

function acquireTab() {
  if (releaseTab) return Promise.resolve();
  if (!navigator.locks) return Promise.reject(new Error("Secure support chat requires browser tab locking."));
  return new Promise<void>((resolve, reject) => {
    navigator.locks.request("car-auction:support-chat", { ifAvailable: true }, (lock) => {
      if (!lock) {
        reject(new Error("Support chat is active or closing in another tab. Try again shortly."));
        return;
      }
      return new Promise<void>((release) => {
        releaseTab = release;
        resolve();
      });
    }).catch(reject);
  });
}

function loadWidget(config: WidgetConfig): Promise<TawkApi> {
  if (!/^[a-zA-Z0-9]{1,64}$/.test(config.propertyId) || !/^[a-zA-Z0-9]{1,64}$/.test(config.widgetId)) {
    return Promise.reject(new Error("Support chat configuration is unavailable."));
  }
  const url = `https://embed.tawk.to/${config.propertyId}/${config.widgetId}`;
  if (script) {
    return script.url === url ? script.ready :
      Promise.reject(new Error("Support chat settings changed. Reload this page to continue."));
  }

  const loaded = new Promise<TawkApi>((resolve, reject) => {
    window.Tawk_API = {
      onBeforeLoad: hideIfClosed,
      onChatMaximized: hideIfClosed,
      onChatMinimized: hideWidget,
      onStatusChange: hideIfClosed,
      onLoad: () => {
        hideIfClosed();
        const api = window.Tawk_API;
        const methods = ["hideWidget", "showWidget", "maximize", "minimize", "isChatMaximized", "getStatus", "login", "logout"] as const;
        if (!api || blocked || methods.some((method) => typeof api[method] !== "function")) {
          reject(new Error("Support chat did not initialize."));
        } else {
          resolve(api as TawkApi);
        }
      },
    };
    window.Tawk_LoadStart = new Date();
    const element = document.createElement("script");
    element.async = true;
    element.src = url;
    element.crossOrigin = "anonymous";
    element.onerror = () => {
      element.remove();
      script = undefined;
      reject(new Error("Support chat could not load."));
    };
    document.head.append(element);
  });
  const ready = within(loaded, "Support chat did not load in time. Reload this page to try again.");
  script = { url, ready };
  return ready;
}

function readStatus(api: TawkApi): AgentStatus {
  try {
    const status = api.getStatus();
    if (status === "online" || status === "away" || status === "offline") return status;
  } catch {
    // A throwing SDK and an unavailable status both mean chat is not ready.
  }
  throw new Error("Support chat could not determine agent availability.");
}

async function resetIdentity() {
  stopMonitoring();
  conceal();
  const api = sdk;
  if (!api || !needsLogout) return;
  needsLogout = false;
  verified = undefined;
  try {
    api.onStatusChange = hideIfClosed;
    api.onChatMinimized = hideWidget;
    await providerCall((done) => api.logout(done), "Support chat could not reset the visitor.");
  } catch {
    blocked = true;
  } finally {
    conceal();
  }
}

async function finish() {
  await resetIdentity();
  // Keep the lock in an uncertain SDK state until this page is reloaded or closed.
  if (!blocked) {
    releaseTab?.();
    releaseTab = undefined;
  }
}

function monitorSession(
  check: () => Promise<ChatConfig>,
  signal: AbortSignal,
  invalidate: (message: string) => void,
  reveal: () => void,
) {
  let stopped = false;
  let checking = false;
  let restoreOnReturn = false;
  let timer: ReturnType<typeof setTimeout>;
  function schedule() {
    timer = setTimeout(validate, sessionCheckMs);
  }
  async function validate() {
    if (stopped || signal.aborted || checking) return;
    clearTimeout(timer);
    checking = true;
    try {
      await check();
      if (stopped || signal.aborted) return;
      if (restoreOnReturn && document.visibilityState === "visible") {
        restoreOnReturn = false;
        reveal();
      }
      schedule();
    } catch {
      if (stopped || signal.aborted) return;
      void closeSupportChat();
      invalidate("Your sign-in could not be verified. Sign in again to continue chatting.");
    } finally {
      checking = false;
    }
  }
  function visibilityChanged() {
    if (document.visibilityState === "visible") {
      void validate();
    } else if (visible) {
      // Keep the authenticated SDK session and lock. Revalidate before restoring its UI.
      restoreOnReturn = true;
      conceal();
    }
  }
  document.addEventListener("visibilitychange", visibilityChanged);
  schedule();
  return () => {
    stopped = true;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", visibilityChanged);
  };
}

export function startSupportChat({
  accountId, getConfig, getContext, signal, onStatus, onInvalidated, onMinimized,
}: {
  accountId: number;
  getConfig: () => Promise<ChatConfig>;
  getContext: () => Promise<VisitorContext>;
  signal: AbortSignal;
  onStatus: (status: AgentStatus) => void;
  onInvalidated: (message: string) => void;
  onMinimized: () => void;
}) {
  async function checkSession() {
    const config = await within(getConfig(), "Support chat could not verify your session in time.");
    if (config.accountId !== accountId) throw new Error("Sign in again to start support chat.");
    return config;
  }

  const opening = operation.then(async () => {
    try {
      signal.throwIfAborted();
      stopMonitoring();
      conceal();
      if (blocked) throw new Error("Support chat could not reset safely. Reload this page to continue.");
      if (document.visibilityState !== "visible") throw new Error("Open support chat from the visible tab.");

      const config = await checkSession();
      signal.throwIfAborted();
      await acquireTab();
      signal.throwIfAborted();

      const [context, widget] = await Promise.allSettled([
        within(getContext(), "Support chat could not verify your account in time."),
        loadWidget(config.widget),
      ]);
      signal.throwIfAborted();
      if (context.status === "rejected") throw context.reason;
      if (widget.status === "rejected") throw widget.reason;
      const visitor = context.value;
      if (visitor.userId !== String(accountId)) throw new Error("Sign in again to start support chat.");
      const api = widget.value;
      sdk = api;
      if (verified && (
        verified.userId !== visitor.userId || verified.hash !== visitor.hash || verified.name !== visitor.name
      )) await resetIdentity();

      signal.throwIfAborted();
      if (blocked) throw new Error("Support chat could not reset safely. Reload this page to continue.");
      // onLoad makes the status API available. Offline is a valid result.
      readStatus(api);
      if (!needsLogout) {
        needsLogout = true;
        await providerCall((done) => api.login(visitor, done), "Support chat could not verify your visitor session.");
        verified = visitor;
      }

      signal.throwIfAborted();
      // The session may have changed while the provider was logging in.
      await checkSession();
      signal.throwIfAborted();
      const reveal = () => {
        if (blocked || document.visibilityState !== "visible") throw new Error("Support chat is unavailable in this tab.");
        const status = readStatus(api);
        visible = true;
        api.showWidget();
        api.maximize();
        onStatus(status);
      };
      api.onChatMinimized = () => {
        const dismissed = visible;
        visible = false;
        hideWidget();
        if (dismissed && !signal.aborted) onMinimized();
      };
      api.onStatusChange = (next) => {
        if (!visible) hideIfClosed();
        else if (!signal.aborted && ["online", "away", "offline"].includes(next)) onStatus(next);
      };
      reveal();
      stopCheck = monitorSession(checkSession, signal, onInvalidated, reveal);
    } catch (error) {
      // A late login callback after its timeout can change provider state even after logout.
      if (error instanceof ChatTimeout && needsLogout && !verified) blocked = true;
      await finish();
      throw error;
    }
  });
  operation = opening.catch(() => undefined);
  return opening;
}

export function closeSupportChat() {
  stopMonitoring();
  conceal();
  operation = operation.then(finish);
  return operation;
}
