# Architecture

- Use dnd-kit sortable notes with handle-only pointer and keyboard sensors so touch dragging works without blocking card scrolling or editing.
- Keep household summaries in a read-only presentation helper; overview counts must never change task filters, ordering, or persistence.
- Use the shared app shell and semantic section tokens for responsive list layout and navigation, keeping existing action handlers intact.
- Claude connector (MCP) tools live in `src/lib/mcp/`, one tool per file, and reach data only through the caller-scoped client in `src/lib/mcp/supabase.ts`; never a service-role key or an identity from tool input, so existing access rules stay the only gate. `supabase/functions/mcp/` is generated, never hand-edited.
- Keep connector rules (defaults, ordering, name matching) in the pure `src/lib/mcp/logic.ts` so they are testable without a backend.
- A sign-in that must return somewhere other than `/app` passes a `returnTo` validated by `src/lib/oauth-return-path.ts`; never navigate to a raw `next` value. Google sign-in uses that validated path as its `redirect_uri` directly (the landing page is only a fallback), because browser storage does not reliably survive the trip.
- Quick add (`/add`) is a standalone page with its own insert mirroring the app's task fields; its list and ordering rules live in the pure `src/lib/quick-add.ts`, and the main app page stays untouched by it.
