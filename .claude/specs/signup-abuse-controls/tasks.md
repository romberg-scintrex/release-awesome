# Signup abuse controls - tasks (branch 0022; G36, requirement 2.5)

- [x] `lib/indexing.ts` (`isIndexable`, `hasDefaultName`) + tests incl. a property
- [x] Tenant layout: `noindex` for non-indexable portfolios (+ test)
- [x] `app/robots.ts`, `app/sitemap.ts` (+ tests)
- [x] Homepage showcase only lists indexable portfolios
- [x] `steering/takedown.md`
- [ ] **User:** enable Supabase CAPTCHA protection (Authentication -> Attack protection)
- [ ] **User:** after deploy, check `/robots.txt`, `/sitemap.xml`, and the page source of an empty portfolio for `noindex`
- [ ] **User:** submit the sitemap in Search Console (optional)
