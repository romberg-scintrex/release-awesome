# Tasks - About sections

- [x] 1. Migration `0012_about_entries.sql` (table, constraints, cap trigger, RLS, revoke for anon)
- [x] 2. SQL test `supabase/tests/0012_about_entries.test.sql` - **passes on PGlite with stand-in auth, not yet run on Supabase**
- [x] 3. Types, row mapper, `lib/admin/about-entry.ts` (+ tests)
- [x] 4. Public + owner queries; `about_entries` counted for indexing (optional table)
- [x] 5. Server actions with session-derived ownership (+ tests for ownership and rejection)
- [x] 6. Admin nav: About group with two children; active-state tests
- [x] 7. Admin pages: section 2 list / new / edit; `AboutTabs`; section 1 header and guide
- [x] 8. `HelpTip`, `AboutGuide`, tooltips on every non-obvious field
- [x] 9. Tours `about`, `about2`, `about2Form`; `tourForPath` for `/about/section-2*`
- [x] 10. Public `AboutEntries` on `/:username/about`; handles section 1 empty
- [ ] 11. **Apply 0012 and run its test on a Supabase branch, then production**
- [ ] 12. Visual check in a browser: both admin pages, the tooltips on touch, the public page at 375 px and 1280 px, dark mode
- [ ] 13. Optional follow-up: add a checklist item ("Add your experience") to the first-run checklist
