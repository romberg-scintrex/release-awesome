# Tenant onboarding - tasks (branch 0021; instant-tenant-portfolio group 6)

- [x] Guided admin tour (driver.js) - `lib/admin/tours.ts`, `AdminTour`
- [x] 6.1 About scenes admin: list / new / edit / publish / delete, max 3, server-validated, nav item
- [x] 6.2 Settings fields that cannot persist - already removed from `SettingsInput`
- [x] 6.3 Real dashboard counts (`getDashboardCounts`)
- [x] 6.4 First-run checklist (`buildChecklist`, `FirstRunChecklist`)
- [x] Display name at registration (replaces the email-local-part default for new accounts)
- [x] Tenant About page: no operator timeline, chip, background word or portrait; settings fallback blank
- [ ] 6.5 / G22 tools vs tech-stack -> branch 0026
- [ ] **User:** visually check the dashboard (checklist + counts), About admin (add 3, 4th refused), and `/<username>/about` with and without scenes
- [ ] **User:** decide whether to backfill names for accounts that still have the email's local part
