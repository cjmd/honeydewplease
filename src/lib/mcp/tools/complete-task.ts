import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { callerSession, fail } from "../data";
import { completionUpdate } from "../logic";

export default defineTool({
  name: "complete_task",
  title: "Complete task",
  description: "Check off a to-do or shopping item by id. Safe to repeat: an item that is already done is left unchanged.",
  inputSchema: { id: z.string().uuid().describe("Task id from list_tasks.") },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  handler: async ({ id }, ctx) => {
    const { supabase } = callerSession(ctx);
    const { data: task, error } = await supabase.from("tasks").select("id, title, completed").eq("id", id).maybeSingle();
    if (error) fail("Could not load that item.");
    if (!task) fail("That item was not found in your lists.");

    const update = completionUpdate(task, new Date().toISOString());
    let changed = false;
    if (update) {
      // Only touch rows that are still open, so a repeat or a race never rewrites completed_at.
      const { data: updated, error: updateError } = await supabase
        .from("tasks")
        .update(update)
        .eq("id", id)
        .eq("completed", false)
        .select("id");
      if (updateError) fail("Could not check off that item.");
      changed = (updated ?? []).length > 0;
      if (!changed) {
        const { data: again } = await supabase.from("tasks").select("completed").eq("id", id).maybeSingle();
        if (!again?.completed) fail("Could not check off that item.");
      }
    }
    const result = { id: task.id, title: task.title, completed: true, changed };
    return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
  },
});
