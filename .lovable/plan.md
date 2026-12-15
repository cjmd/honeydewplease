# Connect honeydew to Claude as a custom connector

## What you get

Claude can connect to honeydew, each person signs in with their own honeydew account, and Claude can show lists, check items off and add items. Everything runs as the signed-in person, so the existing sharing rules decide what they can see and change. Nothing uses an admin key.

## What I found in the project today

- The sign-in service for outside apps (OAuth 2.1 server) is available on Lovable Cloud but currently switched off, with no consent page set. I can switch it on for you, with automatic client registration, so Claude can register itself.
- Login tokens are still signed the old way (no public keys are published). Claude's connection needs public-key signing, so this has to be switched over once.
- `tasks.type` holds exactly `todo` and `shopping`. The app loads a list by workspace, sorted by the `order` column.
- Access rules already exist on tasks, workspaces, workspace members and profiles, based on the signed-in user.
- The app has no login page: sign-in is a pop-up on the landing page, and it always sends people to `/app` afterwards. That would lose Claude's request, so it needs a small adjustment.

## Steps

1. **Switch on sign-in for outside apps** (you approve one prompt). Consent page address: `/.lovable/oauth/consent`. This is the platform's standard path, used instead of `/oauth/consent` so no extra setup is needed.
2. **Switch login tokens to public-key signing** (you approve one prompt). People already signed in stay signed in.
3. **Consent page** at `/.lovable/oauth/consent`, in the honeydew look, light and dark:
   - Title "Connect Claude to honeydew, please.", the signed-in email, what Claude will be able to do, Approve and "Cancel connection".
   - If not signed in, the existing sign-in pop-up opens right on that page (email, Google, sign up) and returns to the same consent request afterwards.
   - Clear messages for expired or invalid requests and failed approve/cancel.
4. **Sign-in return handling**: the pop-up accepts a safe "return here" path (same site only). Email sign-in, sign-up confirmation email and Google all honour it. Normal sign-in from the landing page and `/app` keeps going to `/app` exactly as now.
5. **The connector itself**, one backend function at `/functions/v1/mcp`, with discovery info so Claude finds the sign-in service. It checks every token and rejects ordinary app session tokens.
6. **Four tools**, compact answers (no images, no details):
   - `list_workspaces` (read-only): id, name, your role, which one is your default.
   - `list_tasks` (read-only): `type` (`todo` or `shopping`, optional), `include_completed` (default false), `limit` (default 50, max 100), optional `workspace_id` (default: your default workspace). Returns id, title, type, completed, is_priority, due_date, assigned_to name, workspace name. Open items first, then in the app's order.
   - `complete_task` (idempotent): `id`. Sets completed and `completed_at`; calling it again on a finished item changes nothing.
   - `add_task`: `title`, `type`, optional `assigned_to` name, optional `due_date` (YYYY-MM-DD), optional `workspace_id` (default: your default workspace). The name is matched against members of that workspace; if it matches nobody or more than one person, the tool answers with the available names instead of guessing. New items go at the end of the list.
7. **Checks before I call it done**: tool tests for the rules above (defaults, open-first ordering, name matching, repeat-complete), plus a live check that a second account cannot see or change another household's items.
8. **Publish.** The connector only goes live when the app is published.

## What you do by hand

No dashboard toggles and no redirect URLs to type in; the allowed addresses for `honeydewplease.lovable.app` are already in place.

1. Approve the two prompts in steps 1 and 2.
2. Publish the app when I say it is ready.
3. In Claude: Settings > Connectors > Add custom connector, paste the address below, leave the advanced fields empty, then sign in to honeydew and tap Approve.
4. Each household member repeats step 3 with their own account.

**Address to paste into Claude:**

```text
https://eetfiseduteoaawatefc.supabase.co/functions/v1/mcp
```

## What could affect the existing app

- **Token signing switch**: sessions issued before the switch keep working and refresh on their own. The app and the nightly archive clean-up are not affected.
- **Sign-in pop-up**: it gains an optional return path. I will re-test email sign-in, sign-up and Google from the landing page so they still land on `/app`.
- **Changes made from Claude while the app is open**: an item completed or added in Claude may show in an open app only after it reloads its list. The app also compares edit times before saving, so editing an item in the app right after Claude changed it could show its "changed elsewhere" handling. I will check both and tell you what I see.
- **Offline cache**: the consent page is a normal page of the app and the cache already skips backend calls; no change planned.
- **No changes** to tables, access rules, existing routes or the existing backend function.

## Not included

- Deleting, editing, reordering, notes and photos from Claude.
- Tools that run inside the browser tab; this is the remote connector only.
- I cannot test the Claude iPhone widget from here. I can confirm the connector answers correctly; how the widget displays it is up to Claude.

## Technical details

- `@lovable.dev/mcp-js` with `mcpPlugin()` added to `vite.config.ts`; server in `src/lib/mcp/index.ts` (`name: "honeydew-please"`, `title: "honeydew, please"`), one file per tool in `src/lib/mcp/tools/`. `supabase/functions/mcp/index.ts` is generated, never hand-edited; Streamable HTTP and protected-resource metadata come from the SDK.
- Auth: `auth.oauth.issuer` with the direct project issuer (`/auth/v1`), audience `authenticated`, client-claim check kept on, no required scopes.
- Data: `src/lib/mcp/supabase.ts` with `supabaseForUser(ctx)` (publishable key + caller's bearer token). No service role anywhere in `src/lib/mcp/`. Identity always from the verified token, never from tool input.
- `add_task` sets `user_id` from the token and `order` to max + 1 in that workspace and type, mirroring the app's insert fields with empty `tags`/`images`.
- Annotations: `readOnlyHint` on both list tools; `idempotentHint` on `complete_task`; `openWorldHint: false` on all; none destructive.
- Consent page `src/pages/OAuthConsent.tsx`, route added above the catch-all in `src/App.tsx`; `src/lib/oauth-return-path.ts` validates the return path; `AuthDialog` gets an optional `returnTo` prop (Google keeps a public same-site `redirect_uri` and the path is restored once the session exists).
- Activation: `supabase--configure_oauth_server` (defaults) and `supabase--migrate_signing_keys`; manifest extraction after the final MCP edit; then publish.
- `AGENTS.md`: add one rule that MCP tools live in `src/lib/mcp/` and only use the caller-scoped client.
