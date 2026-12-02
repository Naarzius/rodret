import { loggVisningsHeaders } from "./handelselogg-regler";

/** Attach display context only to this app's database REST destination.
 * The database derives the real actor from auth.uid(), not this header.
 */
export function installeraLoggContext(readViewAs: () => string | null) {
  const original = window.fetch.bind(window);
  const base = import.meta.env.VITE_SUPABASE_URL;
  if (!base) return () => {};
  const restPrefix = `${base.replace(/\/$/, "")}/rest/v1/`;
  const wrapped: typeof fetch = (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (!url.startsWith(restPrefix)) return original(input, init);
    const headers = new Headers(input instanceof Request ? input.headers : undefined);
    new Headers(init?.headers).forEach((value, key) => headers.set(key, value));
    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    if (method !== "GET" && method !== "HEAD") {
      Object.entries(loggVisningsHeaders(readViewAs())).forEach(([key, value]) => headers.set(key, value));
    }
    return original(input, { ...init, headers });
  };
  window.fetch = wrapped;
  return () => { if (window.fetch === wrapped) window.fetch = original; };
}