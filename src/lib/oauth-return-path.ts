// Validates a "return here after sign-in" path so it can only point inside this site.
export function oauthReturnPath(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(value)) return "/";
  const origin = "https://app.invalid";
  try {
    const target = new URL(value, origin);
    if (target.origin !== origin || target.pathname.startsWith("//")) return "/";
    return target.pathname + target.search + target.hash;
  } catch {
    return "/";
  }
}

const KEY = "honeydew:returnTo";
const MAX_AGE_MS = 10 * 60 * 1000;

/** Remember where to return after a sign-in that leaves the site (Google). */
export function rememberReturnPath(path: string) {
  const safe = oauthReturnPath(path);
  if (safe === "/") return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ path: safe, at: Date.now() }));
  } catch {
    // Storage unavailable: the user lands on the app instead.
  }
}

/** Read and clear the remembered path; null when there is none or it is stale. */
export function takeReturnPath(now = Date.now()): string | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    sessionStorage.removeItem(KEY);
    const parsed = JSON.parse(raw) as { path?: unknown; at?: unknown };
    if (typeof parsed.at !== "number" || now - parsed.at > MAX_AGE_MS) return null;
    const safe = oauthReturnPath(parsed.path);
    return safe === "/" ? null : safe;
  } catch {
    return null;
  }
}
