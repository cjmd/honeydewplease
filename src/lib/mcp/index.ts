import { auth, defineMcp } from "@lovable.dev/mcp-js";
import addTaskTool from "./tools/add-task";
import completeTaskTool from "./tools/complete-task";
import listTasksTool from "./tools/list-tasks";
import listWorkspacesTool from "./tools/list-workspaces";

// Vite inlines the stable project ref at build time; the sentinel only allows manifest extraction without env.
const projectRef = import.meta.env["VITE_SUPABASE_PROJECT_ID"] ?? "project-ref-unset";

export default defineMcp({
  name: "honeydew-please",
  title: "honeydew, please",
  version: "0.1.0",
  instructions:
    "Shared household to-do and shopping lists. Use list_tasks to show a list, complete_task to check an item off, add_task to add one, and list_workspaces when the person has more than one household. Everything runs as the signed-in person.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [listWorkspacesTool, listTasksTool, completeTaskTool, addTaskTool],
});
