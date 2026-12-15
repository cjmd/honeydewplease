import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { callerSession, fail, loadMembers, resolveWorkspace } from "../data";
import { dueDateToTimestamp, matchMember } from "../logic";

export default defineTool({
  name: "add_task",
  title: "Add task",
  description: "Add a to-do or shopping item to a honeydew workspace (the caller's default workspace unless workspace_id is given). The new item goes at the end of its list.",
  inputSchema: {
    title: z.string().trim().min(1).max(500).describe("What needs doing or buying."),
    type: z.enum(["todo", "shopping"]).describe("to-do or shopping item."),
    assigned_to: z.string().trim().min(1).max(100).optional().describe("Name of a person in the workspace to assign it to."),
    due_date: z.string().optional().describe("Due date as YYYY-MM-DD."),
    workspace_id: z.string().uuid().optional().describe("Workspace id from list_workspaces. Omit for the default workspace."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  handler: async ({ title, type, assigned_to, due_date, workspace_id }, ctx) => {
    const { supabase, userId } = callerSession(ctx);
    const workspace = await resolveWorkspace(supabase, userId, workspace_id);

    let dueTimestamp: string | null = null;
    if (due_date) {
      dueTimestamp = dueDateToTimestamp(due_date);
      if (!dueTimestamp) fail("due_date must be a real date written as YYYY-MM-DD.");
    }

    let assignee: { id: string; name: string } | null = null;
    if (assigned_to) {
      const match = matchMember(assigned_to, await loadMembers(supabase, workspace.id));
      if (match.ok === false) {
        const people = match.names.length ? match.names.join(", ") : "nobody yet";
        fail(
          match.reason === "ambiguous"
            ? `More than one person matches "${assigned_to}". People in ${workspace.name}: ${people}. Nothing was added.`
            : `Nobody named "${assigned_to}" is in ${workspace.name}. People there: ${people}. Nothing was added.`,
        );
      }
      assignee = match.member;
    }

    const { data: last, error: orderError } = await supabase
      .from("tasks")
      .select("order")
      .eq("workspace_id", workspace.id)
      .eq("type", type)
      .order("order", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (orderError) fail("Could not add the item.");

    const { data, error } = await supabase
      .from("tasks")
      .insert({
        user_id: userId,
        workspace_id: workspace.id,
        title,
        details: null,
        completed: false,
        type,
        is_priority: false,
        tags: [],
        due_date: dueTimestamp,
        assigned_to: assignee?.id ?? null,
        images: [],
        order: (last?.order ?? -1) + 1,
      })
      .select("id, title, type, due_date")
      .single();
    if (error || !data) fail("Could not add the item.");

    const result = {
      id: data.id,
      title: data.title,
      type: data.type,
      due_date: data.due_date,
      assigned_to: assignee?.name ?? null,
      workspace: workspace.name,
    };
    return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
  },
});
