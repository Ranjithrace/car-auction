export function beginSubmission(lock: { current: boolean }): (() => void) | undefined {
  if (lock.current) return;
  lock.current = true;
  return () => { lock.current = false; };
}
