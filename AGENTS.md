<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## STMCDS demo structure
- Keep the three role views on the home page and make browser storage the shared timetable source; isolate scheduling rules in pure helpers with focused tests so all views stay consistent.

## Authenticated shared timetable
- Keep authenticated screens under the client-only `_authenticated` gate and validate every server function with the generated bearer middleware; browser sessions are unavailable during SSR.
- Keep the home demo in browser storage and never copy it into application tables; demonstration bookings must not enter authenticated schedules.
- Store role and student-level assignments in protected `user_roles` rows maintained through owner-controlled Cloud tools, never user metadata or a self-service role picker; prevents escalation.
- Enforce every room, lecturer and level reservation with immediate PostgreSQL exclusion constraints on half-open minute ranges across drafts and published rows; simultaneous writes cannot bypass clash protection and adjacent bookings remain valid.
- Use officer-scoped database checking for alternatives and database constraints again on writes; recommendations are snapshots, not reservations.
- Treat published rows as immutable and use revision matching for draft edits and deletions; prevents stale changes and protects published schedules.
- Maintain one root auth-state subscriber and clear protected query state before sign-out; prevents stale timetable access.
