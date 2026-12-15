import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { callerSession, fail, resolveWorkspace } from "../data";
import { clampLimit, DEFAULT_LIMIT, MAX_LIMIT, sortForList } from "../logic";

export default defineTool({
  name: "list_tasks",
  title: "List tasks",
  description: "List to-dos and shopping items in a honeydew workspace. Open items come first, in the app's order. Defaults to open items in the caller's default workspace.",
  inputSchema: {
    type: z.enum(["todo", "shopping"]).optional().describe("Only to-dos or only shopping items. Omit for both."),
    include_completed: z.boolean().optional().describe("Also return finished items. Default false."),
    limit: z.number().int().min(1).max(MAX_LIMIT).optional().describe(`Maximum items to return. Default ${DEFAULT_LIMIT}, max ${MAX_LIMIT}.`),
    workspace_id: z.string().uuid().optional().describe("Workspace id from list_workspaces. Omit for the default workspace."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ type, include_completed, limit, workspace_id }, ctx) => {
    const { supabase, userId } = callerSession(ctx);
    const workspace = await resolveWorkspace(supabase, userId, workspace_id);

    let query = supabase
      .from("tasks")
      .select("id, title, type, completed, is_priority, due_date, assigned_to, order")
      .eq("workspace_id", workspace.id);
    if (type) query = query.eq("type", type);
    if (!include_completed) query = query.eq("completed", false);
    const { data, error } = await query
      .order("completed", { ascending: true })
      .order("order", { ascending: true })
      .order("id", { ascending: true })
      .limit(clampLimit(limit));
    if (error) fail("Could not load the list.");

    const rows = sortForList(data ?? []);
    const assigneeIds = [...new Set(rows.map((r) => r.assigned_to).filter((id): id is string => !!id))];
    const names = new Map<string, string>();
    if (assigneeIds.length) {
      const { data: profiles, error: profileError } = await supabase.from("profiles").select("id, name").in("id", assigneeIds);
      if (profileError) fail("Could not load who items are assigned to.");
      for (const p of profiles ?? []) names.set(p.id, p.name);
    }

    const tasks = rows.map((r) => ({
      id: r.id,
      title: r.title,
      type: r.type,
      completed: r.completed,
      is_priority: r.is_priority,
      due_date: r.due_date,
      assigned_to: r.assigned_to ? names.get(r.assigned_to) ?? null : null,
    }));
    const result = { workspace: workspace.name, tasks };
    return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
  },
});
