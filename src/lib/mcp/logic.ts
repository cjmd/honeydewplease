// Pure rules for the connector tools. No I/O here so they stay easy to test.

export const DEFAULT_LIMIT = 50;
export const MAX_LIMIT = 100;

export function clampLimit(limit?: number): number {
  if (typeof limit !== "number" || !Number.isFinite(limit)) return DEFAULT_LIMIT;
  return Math.min(MAX_LIMIT, Math.max(1, Math.floor(limit)));
}

type Sortable = { id: string; completed: boolean; order: number };

/** Open items first, then the app's manual order. */
export function sortForList<T extends Sortable>(rows: readonly T[]): T[] {
  return [...rows].sort(
    (a, b) => Number(a.completed) - Number(b.completed) || a.order - b.order || a.id.localeCompare(b.id),
  );
}

export type WorkspaceChoice =
  | { ok: true; workspaceId: string }
  | { ok: false; reason: "not_a_member" | "no_workspaces" };

/**
 * memberWorkspaceIds is newest membership first. An explicit request must be one the
 * caller belongs to; otherwise the saved default, otherwise the newest membership.
 */
export function pickWorkspace(
  memberWorkspaceIds: readonly string[],
  defaultWorkspaceId: string | null | undefined,
  requested?: string,
): WorkspaceChoice {
  if (requested) {
    return memberWorkspaceIds.includes(requested)
      ? { ok: true, workspaceId: requested }
      : { ok: false, reason: "not_a_member" };
  }
  if (memberWorkspaceIds.length === 0) return { ok: false, reason: "no_workspaces" };
  if (defaultWorkspaceId && memberWorkspaceIds.includes(defaultWorkspaceId)) {
    return { ok: true, workspaceId: defaultWorkspaceId };
  }
  return { ok: true, workspaceId: memberWorkspaceIds[0] };
}

export type Member = { id: string; name: string };
export type MemberMatch =
  | { ok: true; member: Member }
  | { ok: false; reason: "none" | "ambiguous"; names: string[] };

const norm = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");

/** Match a spoken name to one member: full name first, then first name. Never guesses. */
export function matchMember(name: string, members: readonly Member[]): MemberMatch {
  const wanted = norm(name);
  const names = members.map((m) => m.name);
  if (!wanted) return { ok: false, reason: "none", names };
  for (const key of [(m: Member) => norm(m.name), (m: Member) => norm(m.name).split(" ")[0]]) {
    const hits = members.filter((m) => key(m) === wanted);
    if (hits.length === 1) return { ok: true, member: hits[0] };
    if (hits.length > 1) return { ok: false, reason: "ambiguous", names };
  }
  return { ok: false, reason: "none", names };
}

/** What to write when completing; null means the item is already done and nothing changes. */
export function completionUpdate(task: { completed: boolean }, nowIso: string) {
  return task.completed ? null : { completed: true, completed_at: nowIso };
}

/**
 * Turns YYYY-MM-DD into the stored timestamp. Noon UTC keeps the same calendar day
 * in the app for nearly every time zone. Returns null for anything that is not a real date.
 */
export function dueDateToTimestamp(date: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const iso = `${date}T12:00:00.000Z`;
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) || parsed.toISOString() !== iso ? null : iso;
}
