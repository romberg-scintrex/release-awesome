-- =============================================================================
-- 0011: drop the single-owner tables `posts` and `site_settings` (G16, G23, G33)
-- =============================================================================
-- Both predate multi-tenancy and have no `user_id`. 0007 made them read-only to
-- clients; the code that read them (getSettings, getPosts, the legacy /about and
-- /blog pages) and the last unscoped write path (reorderEntities("posts")) were
-- deleted in the same release, so nothing references them any more:
--   * site_settings was copied into `profiles` by 0005, section 2.
--   * posts was superseded by the per-tenant `blogs` table.
--
-- DESTRUCTIVE. Dropping a table cannot be undone from here.
--
-- BEFORE APPLYING TO PRODUCTION
--   1. Deploy the code from this release FIRST. The previous release still reads
--      both tables; dropping them under it turns /about and /blog into errors.
--   2. Look at what would be lost, and export it if it matters:
--        select count(*) from public.posts;
--        select * from public.site_settings;
--      Anything in `posts` that should survive has to be re-created as a row in
--      `blogs` for its owner - there is no automatic mapping, because `posts`
--      has no owner.
--   3. Apply to a Supabase branch first.
--
-- Idempotent: `if exists`. `cascade` removes the table's own policies, triggers
-- and indexes and nothing else; no other table has a foreign key to either.
-- =============================================================================

drop table if exists public.posts cascade;
drop table if exists public.site_settings cascade;
