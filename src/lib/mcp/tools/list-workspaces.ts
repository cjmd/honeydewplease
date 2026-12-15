import { defineTool } from "@lovable.dev/mcp-js";
import { callerSession, loadMemberships } from "../data";

export default defineTool({
  name: "list_workspaces",
  title: "List workspaces",
  description: "List the honeydew workspaces (shared households) the signed-in person belongs to, with their role and which one is their default.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_args, ctx) => {
    const { supabase, userId } = callerSession(ctx);
    const m = await loadMemberships(supabase, userId);
    const workspaces = m.rows.map((r) => ({
      id: r.workspace_id,
      name: m.names.get(r.workspace_id) ?? "",
      role: r.role,
      is_default: r.workspace_id === m.defaultWorkspaceId,
    }));
    return { content: [{ type: "text", text: JSON.stringify({ workspaces }) }], structuredContent: { workspaces } };
  },
});
