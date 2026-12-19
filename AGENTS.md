<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Project context

**next-0000 is a multi-tenant portfolio platform.** Anyone registers and is live
immediately — no review — with a portfolio at `/:username` and an admin panel at
`/:username/admin`. The root
serves the platform itself — homepage, registration, sign-in — not any one
person's portfolio. Many users.

`feature/release-awesome/0010` was merged and migrations `0005`–`0006` are
applied to the live project, so the tenant surface is real: `/dimasyudhana` and
its sub-routes serve, and the root is the platform homepage. Read
`.claude/steering/product.md` for the target and `current-state.md` for what is
still missing **before** assuming what a route does.

Rules that override older docs and older code:

- **No signup approval, no review step** (ADR-020). Do not add one, and do not
  write copy that implies one.
- The admin panel is `/:username/admin` (ADR-021). The URL is an address, never
  authority: scope every read and write by the session.
- No tenant route may render a value belonging to the platform owner.
- Registration requires recorded consent, enforced in `handle_new_user()` —
  not only in the form (ADR-022).
- An owner can permanently delete their own account and only their own
  (ADR-023). **Deletion code is built and tested on a Supabase branch only**;
  never against the production project.
- Job recommendations (ADR-024/025) fetch third-party URLs and send text to an
  AI model. **Only `lib/jobs/fetch-guard.ts` may fetch a tenant- or page-derived
  URL, and the model never receives a tenant's name, email, bio or content.**

Authoritative context lives in [`.claude/steering/`](.claude/steering/index.md).
Read it before writing code — it is maintained; comments and older docs are not.

| Read this | When |
|-----------|------|
| [`.claude/steering/current-state.md`](.claude/steering/current-state.md) | **First, always.** Branch topology, build health, known gaps. The repo is mid-flight. |
| [`.claude/steering/architecture.md`](.claude/steering/architecture.md) | Adding a route, a data path, or anything crossing a boundary. C4 diagrams + request flows + invariants. |
| [`.claude/steering/tech.md`](.claude/steering/tech.md) | Before writing code. Conventions and the Next.js 16 breaking changes that bind this repo. |
| [`.claude/steering/product.md`](.claude/steering/product.md) | What a route is for; what the content model means. |
| [`.claude/steering/structure.md`](.claude/steering/structure.md) | Deciding where a new file goes. |
| [`.claude/steering/decisions.md`](.claude/steering/decisions.md) | Before changing something that looks wrong. It may be deliberate. |
| [`.claude/steering/workflow.md`](.claude/steering/workflow.md) | Starting a feature. The spec-driven loop and the definition of done. |
| [`.claude/specs/`](.claude/specs/README.md) | Planned work, as `requirements.md` → `design.md` → `tasks.md`. |

Two things that bite immediately:

- **The build gate fails on a clean checkout.** Run `npm install` and
  `rm -rf .next` first, and confirm all four of `typecheck`, `lint`, `test`,
  `build` are green *before* starting, so you can tell your breakage from the
  pre-existing kind. Expect 9 lint warnings — that is the baseline, not a
  regression.
- **`.kiro/` is not authoritative.** It contradicts the running code in places,
  including the accent colour. When the two trees disagree,
  `.claude/steering/` wins.
- **Supabase here is the production project.** Reads are fine; do not create
  `auth.users` rows, and do not delete anything. Anything that needs test
  accounts belongs on a Supabase branch or a throwaway project.
