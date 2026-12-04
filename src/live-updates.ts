export type LiveStatus = 'connecting' | 'live' | 'reconnecting';

const RETRY_CHECK_MS = 5_000;
// The server sends a heartbeat every 25 seconds. Detect silent, half-open mobile connections.
const STALE_AFTER_MS = 45_000;

/** One public invalidation stream per window; account-specific data is fetched through api(). */
export function createLiveUpdates(getBaseUrl: () => string) {
  const browser = typeof window === 'undefined' ? null : window;
  const page = typeof document === 'undefined' ? null : document;
  const listeners = new Set<() => void>();
  const statusListeners = new Set<() => void>();
  let source: EventSource | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  let status: LiveStatus = 'connecting';
  let lastSignal = 0;
  let lastAttempt = 0;
  const visible = () => !page || page.visibilityState !== 'hidden';
  const change = () => { if (visible()) for (const listener of listeners) listener(); };
  const setStatus = (next: LiveStatus) => {
    if (next === status) return;
    status = next;
    for (const listener of statusListeners) listener();
  };
  const disconnect = () => {
    const previous = source;
    source = null;
    previous?.close();
  };
  const connect = () => {
    disconnect();
    lastAttempt = Date.now();
    setStatus('connecting');
    try {
      const current = new EventSource(`${getBaseUrl()}/api/events`);
      source = current;
      const signal = () => {
        if (source !== current) return false;
        lastSignal = Date.now();
        setStatus('live');
        return true;
      };
      // A reconnect has no replay log: always fetch current data, including missed changes.
      current.addEventListener('open', () => { if (signal()) change(); });
      current.addEventListener('change', () => { if (signal()) change(); });
      current.addEventListener('heartbeat', signal);
      current.addEventListener('error', () => {
        if (source === current) setStatus('reconnecting');
      });
    } catch {
      // Older WebViews or a blocked event stream can still update via ordinary HTTP requests.
      setStatus('reconnecting');
    }
  };
  const check = () => {
    if (!visible()) return;
    const stale = status === 'live' && Date.now() - lastSignal >= STALE_AFTER_MS;
    const stalled = status !== 'live' && Date.now() - lastAttempt >= STALE_AFTER_MS;
    if (stale || stalled || !source || source.readyState === 2) connect();
    // While push is unavailable, refresh in the background instead of requiring a page reload.
    if (status !== 'live') change();
  };
  const resume = () => {
    if (!visible()) return;
    connect();
    change();
  };
  const focus = () => {
    if (!visible()) return;
    check();
    if (status === 'live') change();
  };
  const offline = () => { disconnect(); setStatus('reconnecting'); };
  const start = () => {
    connect();
    timer = setInterval(check, RETRY_CHECK_MS);
    browser?.addEventListener('online', resume);
    browser?.addEventListener('offline', offline);
    browser?.addEventListener('focus', focus);
    page?.addEventListener('visibilitychange', resume);
  };
  const stop = () => {
    disconnect();
    clearInterval(timer);
    timer = undefined;
    browser?.removeEventListener('online', resume);
    browser?.removeEventListener('offline', offline);
    browser?.removeEventListener('focus', focus);
    page?.removeEventListener('visibilitychange', resume);
    setStatus('connecting');
  };

  return {
    subscribe(listener: () => void) {
      // A wrapper lets two callers subscribe the same callback and unsubscribe independently.
      const callback = () => listener();
      listeners.add(callback);
      if (listeners.size === 1) start();
      return () => { listeners.delete(callback); if (!listeners.size) stop(); };
    },
    subscribeStatus(listener: () => void) {
      statusListeners.add(listener);
      return () => { statusListeners.delete(listener); };
    },
    getStatus: () => status,
    restart() {
      if (!listeners.size) return;
      disconnect();
      setStatus('connecting');
      if (visible()) resume();
    },
  };
}
