const STALE_BUNDLE_RELOAD_KEY = 'tw_stale_bundle_reload_ts';
const RELOAD_COOLDOWN_MS = 15_000;

export function isStaleBundleOrHookMismatchError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? `${error.name}: ${error.message}`
      : typeof error === 'string'
        ? error
        : '';

  if (!message) return false;

  return (
    /Cannot read properties of null \(reading 'use(?:State|Effect|Context|Memo|Callback|Ref|Reducer|LayoutEffect)'\)/i.test(
      message
    ) ||
    /Invalid hook call/i.test(message) ||
    /Failed to fetch dynamically imported module/i.test(message) ||
    /Importing a module script failed/i.test(message) ||
    /Outdated Optimize Dep/i.test(message)
  );
}

export function shouldAttemptSingleReload(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null | undefined,
  nowMs = Date.now()
): boolean {
  if (!storage) return false;
  try {
    const raw = storage.getItem(STALE_BUNDLE_RELOAD_KEY);
    const lastTs = raw ? Number(raw) : 0;
    if (Number.isFinite(lastTs) && lastTs > 0 && nowMs - lastTs < RELOAD_COOLDOWN_MS) {
      return false;
    }
    storage.setItem(STALE_BUNDLE_RELOAD_KEY, String(nowMs));
    return true;
  } catch {
    return false;
  }
}
