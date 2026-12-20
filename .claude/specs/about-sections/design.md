# Design - About sections

**Data.** `about_entries` (migration 0012), one table for both kinds: `kind` in
`experience | education`, `title`, `organization`, `location`, `start_year`, `end_year`,
`is_current`, `description`, `published`. Years, not dates: that is the precision a reader
needs and it removes a whole class of invalid input. A trigger caps 10 per kind per user,
because RLS alone would let a tenant insert without limit through PostgREST.
Rejected: two tables (twice the policies and admin code for identical shape); a JSON column
on `profiles` (no per-row publish, no constraints, whole-profile writes).

**No on/off switch.** Section 2 is shown when a published entry exists. A second switch is
one more thing to forget and gives a state ("on, but empty") with nothing to show.

**Ordering** is computed (`sortEntries`: ongoing, then end year, then start year), not
stored, so there is no `sort_order` to drift and no drag UI to build.

**Layers** (components never fetch):
- `lib/admin/about-entry.ts` - validation, `formatPeriod`, `sortEntries`, `splitPublishedEntries` (pure).
- `lib/queries.ts` mapper, `queries-by-user.ts` `getAboutEntriesByUsername` (public),
  `admin/queries.ts` `getListAboutEntries` / `getAboutEntryById` (owner-scoped by `ownerId()`).
- `app/admin/action.ts` `create/update/delete/setPublished` AboutEntry - `requireAdmin()` first,
  `user_id` from the session, every write `.eq("user_id", user.id)`.
- Admin pages under `about/section-2/` (list, `new`, `[id]`); `AboutEntryForm`, `AboutEntryRowActions`,
  `AboutTabs`, `AboutGuide`; Element `HelpTip`.
- Public: `AboutEntries` (props only) rendered by `(site)/about/page.tsx`.

**Routing.** `about/section-2` is a static segment beside `about/[id]`, so it wins; ids are UUIDs
and cannot collide. The nav's Section 1 child excludes the `/about/section-2` prefix so one item is active.

**Guidance.** Native `<details>` for the guide (no script, keyboard accessible). `HelpTip`:
button + `role="tooltip"` + `aria-describedby`, opens on hover/focus/click, closes on Escape/blur.
The tour reuses the `data-tour` mechanism from 0021; `tours.test.ts` checks every id exists in markup.

**Missing table.** `getAboutEntriesByUsername` returns `[]` on error, and the indexing count treats
`about_entries` as optional (error = 0), so deploying before applying 0012 changes nothing visible.
