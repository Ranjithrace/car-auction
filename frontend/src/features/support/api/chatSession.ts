export const sessionChange = "car-auction:support-session-change";

export function notifySupportSessionChanged() {
  window.dispatchEvent(new Event(sessionChange));
  try {
    localStorage.setItem(sessionChange, `${Date.now()}-${Math.random()}`);
  } catch {
    // Server session checks still apply when storage is restricted.
  }
}

export function watchSupportTab(invalidate: (message: string) => void) {
  function sessionChanged() {
    invalidate("Your sign-in may have changed. Open support chat again to verify your account.");
  }
  function storageChanged(event: StorageEvent) {
    if (event.key === sessionChange) sessionChanged();
  }
  function pageHidden() {
    invalidate("Chat was closed when you left this page. Open it again to continue.");
  }
  window.addEventListener(sessionChange, sessionChanged);
  window.addEventListener("storage", storageChanged);
  window.addEventListener("pagehide", pageHidden);
  return () => {
    window.removeEventListener(sessionChange, sessionChanged);
    window.removeEventListener("storage", storageChanged);
    window.removeEventListener("pagehide", pageHidden);
  };
}
