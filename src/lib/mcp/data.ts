import { ToolError, type ToolContext } from "@lovable.dev/mcp-js";
import { pickWorkspace, type Member } from "./logic";
import { supabaseForUser, type UserClient } from "./supabase";

/** Verified caller plus a database client that acts as them. Identity never comes from tool input. */
export function callerSession(ctx: ToolContext): { supabase: UserClient; userId: string } {
  const userId = ctx.isAuthenticated() ? ctx.getUserId() : undefined;
  if (!userId) throw new ToolError("Not signed in to honeydew.");
  return { supabase: supabaseForUser(ctx), userId };
}

export function fail(message: string): never {
  throw new ToolError(message);
}

export async function loadMemberships(supabase: UserClient, userId: string) {
  const [members, profile] = await Promise.all([
    supabase
      .from("workspace_members")
      .select("workspace_id, role, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .order("workspace_id", { ascending: true }),
    supabase.from("profiles").select("default_workspace_id").eq("id", userId).maybeSingle(),
  ]);
  if (members.error) fail("Could not load your lists.");
  if (profile.error) fail("Could not load your profile.");
  const rows = members.data ?? [];
  const ids = rows.map((r) => r.workspace_id);
  const names = new Map<string, string>();
  if (ids.length) {
    const { data, error } = await supabase.from("workspaces").select("id, name").in("id", ids);
    if (error) fail("Could not load your lists.");
    for (const w of data ?? []) names.set(w.id, w.name);
  }
  return { rows, ids, names, defaultWorkspaceId: profile.data?.default_workspace_id ?? null };
}

export async function resolveWorkspace(supabase: UserClient, userId: string, requested?: string) {
  const memberships = await loadMemberships(supabase, userId);
  const choice = pickWorkspace(memberships.ids, memberships.defaultWorkspaceId, requested);
  if (choice.ok === false) {
    fail(
      choice.reason === "not_a_member"
        ? "That workspace was not found for your account. Use list_workspaces to see the ones you can use."
        : "You have no lists yet. Open honeydew once to set up your household, then try again.",
    );
  }
  return { id: choice.workspaceId, name: memberships.names.get(choice.workspaceId) ?? "" };
}

export async function loadMembers(supabase: UserClient, workspaceId: string): Promise<Member[]> {
  const { data: rows, error } = await supabase
    .from("workspace_members")
    .select("user_id")
    .eq("workspace_id", workspaceId);
  if (error) fail("Could not load the people in this workspace.");
  const ids = (rows ?? []).map((r) => r.user_id);
  if (!ids.length) return [];
  const { data, error: profileError } = await supabase.from("profiles").select("id, name").in("id", ids);
  if (profileError) fail("Could not load the people in this workspace.");
  return (data ?? []).map((p) => ({ id: p.id, name: p.name }));
}
