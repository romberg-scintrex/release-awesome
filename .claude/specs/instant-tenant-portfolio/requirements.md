# Requirements — Instant Tenant Portfolio

## Introduction

A visitor registers at the root and, in the same flow, lands in their own admin
panel at `/:username/admin` with a live portfolio at `/:username`. No person
reviews or approves anything. Every tenant's admin is reachable only by that
tenant, and everything their portfolio shows — header, footer, hero, body — is
data they entered, never the platform owner's.

This spec **supersedes the approval model** of
[`platform-homepage-signup`](../platform-homepage-signup/requirements.md)
(Requirement 5, tasks 1.5, 5.x, 9.4) and implements
[ADR-020](../../steering/decisions.md#adr-020--open-registration-instant-publication-no-review)
and [ADR-021](../../steering/decisions.md#adr-021--the-admin-panel-lives-under-the-tenants-own-path).
Gaps: [G24–G46](../../steering/current-state.md#direction-change--2026-12-19-self-service-instant-per-username),
[G38–G46](../../steering/current-state.md#consent-privacy-and-deletion--2026-12-20).
It also implements [ADR-022](../../steering/decisions.md#adr-022--explicit-consent-at-registration-and-a-privacy-contact)
(consent and a privacy contact) and [ADR-023](../../steering/decisions.md#adr-023--self-service-permanent-account-deletion)
(permanent self-service deletion).

## Baseline assumptions

- Branch `feature/release-awesome/0011` or later. Migrations `0005` and `0006`
  are **applied to the live project**; this spec adds `0007`, it does not edit them.
- Supabase is the production project. Do not create `auth.users` rows against
  it; registration tests belong on a branch project or a throwaway one (AGENTS.md).
- **Supabase Auth *Confirm email* must be OFF.** This is an operator setting the
  application cannot change; Requirement 1 is unsatisfiable without it.

## Glossary

- **Tenant** — a registered user; owns one profile, one portfolio, one admin panel.
- **Portfolio** — the public pages under `/:username`.
- **Admin Panel** — the CMS under `/:username/admin`.
- **Own Username** — `profiles.username` of the signed-in user.
- **Owner Data** — any value belonging to the platform's operator: `site_settings`,
  `SITE`, `TEXT_LINE1`, `TEXT_LINE2`, `ROLES`, `lib/default.ts`, `/images/p2.avif`,
  `/images/p3.webp`, the root `opengraph-image`.
- **Chrome** — navbar, footer, command palette, hero, link-preview metadata.
- **Consent** — a tenant's recorded agreement to the Terms and Privacy Policy: `consented_at` and `consent_version`.
- **Consent Version** — the string in code (`CONSENT_VERSION`) naming the current legal text; changing it triggers re-consent.
- **System Administrator** — the operator, reached through `/contact`; never a tenant.
- **Danger Zone** — the section of the settings page holding Delete account.
- **Suspended** — `profiles.status = 'suspended'`; the operator's takedown switch.
- **Empty State** — what a block renders when its source field is empty.

## Requirements

### Requirement 1: Registration ends signed in, inside the tenant's own panel

**User Story:** As a new visitor, I want to register once and immediately manage
my portfolio, so that I do not wait on anyone.

#### Acceptance Criteria

1. WHEN a valid registration succeeds THE system SHALL return a session in the
   same response and SHALL NOT require email confirmation.
2. WHEN registration succeeds THE client SHALL navigate to `/{username}/admin`,
   using the username **returned by the server**, not the one typed.
3. WHEN registration succeeds THE Portfolio at `/{username}` SHALL be publicly
   reachable within one revalidation period, with no further action by anyone.
4. IF Supabase returns a user but no session THEN THE route SHALL log a
   configuration error naming "Confirm email" and respond with a message that
   does not claim success.
5. THE registration form, the `/register` page and the platform homepage SHALL
   NOT state or imply that a person reviews, approves, or checks a portfolio.
6. THE system SHALL NOT contain a `pending` state, a `PendingNotice`, or any
   "awaiting approval" copy.

### Requirement 2: Takedown without approval

**User Story:** As the operator, I want to remove an abusive portfolio, without
gating good ones.

#### Acceptance Criteria

1. THE `profiles.status` default SHALL be `approved`, and its only other value
   SHALL be `suspended`.
2. WHILE a profile is `suspended` THE Portfolio SHALL return `notFound()`,
   indistinguishable from an unregistered username, and the tenant MAY still sign
   in to the Admin Panel, which SHALL show a suspension notice.
3. THE system SHALL NOT let any tenant, through any client, change their own
   `status`, `username` or `id`.
4. WHEN an operator changes `status` in the Supabase dashboard THE change SHALL
   take effect without a deploy.
5. A Portfolio with no content entered SHALL be `noindex`; it SHALL become
   indexable once the tenant has entered at least a name beyond the derived
   default **and** one published item.

### Requirement 3: Per-username admin, isolated

**User Story:** As a tenant, I want my admin at my own address and nobody else
able to open it.

#### Acceptance Criteria

1. THE Admin Panel SHALL be served at `/:username/admin` and every sub-page
   beneath it (`projects`, `blog`, `tools`, `testimonials`, `settings`, `about`).
2. WHEN a request to `/:username/admin/*` has no session THE proxy SHALL redirect
   to `/login?redirect=<path>`.
3. WHEN the session's Own Username differs from the path's `:username` THE system
   SHALL redirect to the same sub-path under the Own Username, and SHALL NOT
   render any of the path owner's data.
4. WHEN the path's `:username` does not exist THE system SHALL return `notFound()`.
5. `/admin` SHALL redirect a signed-in user to `/{own}/admin` and an anonymous
   one to `/login`.
6. WHEN sign-in succeeds with no `redirect` parameter THE destination SHALL be
   `/{own}/admin`.
7. FOR EVERY admin read and write THE scope SHALL derive from the authenticated
   session and SHALL NOT read the URL segment. Reordering SHALL be scoped the
   same way.
8. THE Admin Panel's "View site" link SHALL point to `/{own}`, and every internal
   link SHALL be built from the Own Username.
9. THE username SHALL be immutable: no form, action, or direct table update
   SHALL change it.

### Requirement 4: The portfolio is made only of the tenant's data

**User Story:** As a tenant, I want my page to show me — never someone else.

#### Acceptance Criteria

1. THE navbar, footer, command palette and hero on any `/:username/*` route SHALL
   render solely from that route's `Profile` and that tenant's rows.
2. THE footer SHALL show the tenant's name, short name, description, email and
   social links, from their profile.
3. THE hero's marquee lines and role roller SHALL derive from the tenant's
   `name` and `role`, not from `TEXT_LINE1`, `TEXT_LINE2` or `ROLES`.
4. WHEN a tenant has no hero images THE hero SHALL render a neutral Empty State
   and SHALL NOT load `/images/p2.avif` or `/images/p3.webp`.
5. THE home page's writing section SHALL list the tenant's published blog posts,
   and SHALL be omitted when there are none.
6. THE tenant's `generateMetadata`, JSON-LD and `openGraph` SHALL use the
   tenant's own name, description and image, with no fallback to Owner Data; the
   OpenGraph image SHALL be generated per tenant.
7. FOR EVERY file under `src/app/(portfolio)/[username]/` and every component it
   renders, THE code SHALL NOT import Owner Data (checked by an automated test).
8. WHERE a profile field is empty THE block depending on it SHALL render an
   Empty State or be omitted — it SHALL NOT render a placeholder that names a
   real person.

### Requirement 5: Every visible field has an input

**User Story:** As a tenant, I want to edit everything my visitors see.

#### Acceptance Criteria

1. THE Admin Panel SHALL provide create/edit/delete for About scenes, writing to
   `about_scenes` scoped to the tenant.
2. THE settings form SHALL offer only fields that persist; fields that cannot
   (`url`, `homeShowTools`, `homeShowBlog`, `stat`) SHALL be removed from the
   type and the UI, or given columns.
3. THE dashboard counts SHALL be the tenant's real counts of projects, posts,
   tools and testimonials, with published subtotals.
4. WHEN a tenant has entered no content THE dashboard SHALL show a first-run
   checklist: profile, hero images, first project.
5. THE `/:username/tools` page SHALL show only rows that are tools, per the
   decision recorded for G22.

### Requirement 6: Isolation is proven, not asserted

#### Acceptance Criteria

1. A test SHALL sign in as tenant A and request tenant B's admin path and assert
   the redirect to A's own panel and that no B data is in the response.
2. A test SHALL attempt, as an authenticated tenant, an update of `status`,
   `username`, `consented_at` and `consent_version` on their own `profiles` row
   and assert each is rejected.
   2a. A test SHALL call Supabase Auth `signUp` directly with no consent metadata
   and assert `CONSENT_REQUIRED`.
   2b. A test SHALL assert that deleting tenant A leaves tenant B's rows and files
   intact, and leaves **no** object under `media/{A}/`.
   2c. A test SHALL assert the delete action declares no account-id parameter.
3. A test SHALL assert that no admin query function reads a URL-derived value.
4. A test SHALL render two tenants' pages with different data and assert that
   neither page's HTML contains any string unique to the other **or** to Owner Data.
5. THE four-command gate SHALL pass with no new lint warnings.

### Requirement 7: Verification against a real database

#### Acceptance Criteria

1. On a Supabase **branch**, a fresh registration SHALL arrive at
   `/{username}/admin` signed in, with `/{username}` serving 200.
2. On the same branch, two registered users SHALL each be unable to open the
   other's panel, and unable to update their own `status` or `username`.
3. The operator SHALL record the *Confirm email* setting of the live project, and
   enable Supabase CAPTCHA protection.
4. On the branch project, a throwaway account SHALL be created, filled with
   content and an uploaded file, deleted through the dialog, and verified gone
   from `auth.users`, every content table and storage; its username SHALL then
   register again.

### Requirement 8: Consent at registration

**User Story:** As a new user, I want to know and agree to how my data is handled
before I register, and to be told where to report a problem.

#### Acceptance Criteria

1. THE registration form SHALL show a consent checkbox that is **unticked by
   default**, with links to `/terms` and `/privacy`.
2. THE consent text SHALL state that the platform protects the account holder's
   private information and handles it in accordance with the regulations that
   apply to it, and that incorrect data can be reported to the System
   Administrator promptly, with a link to `/contact`.
3. WHILE the checkbox is unticked THE submit button SHALL be disabled.
4. IF a registration request arrives without `consent = true` THEN
   `POST /api/register` SHALL respond 422 and create nothing.
5. IF an account is created by any route — including a direct call to Supabase
   Auth — without `consent = true` and a `consent_version` in its metadata THEN
   `handle_new_user()` SHALL reject it with the `CONSENT_REQUIRED` prefix.
6. WHEN an account is created THE system SHALL store `consented_at` (server
   clock) and `consent_version` on its profile.
7. THE system SHALL NOT allow a tenant to change `consented_at` or
   `consent_version` through any client; they change only through the
   re-consent action.
8. WHERE a profile's `consent_version` is null or differs from `CONSENT_VERSION`
   THE Admin Panel SHALL show a blocking consent prompt before any other content,
   and until it is accepted SHALL leave reachable only: the prompt, sign-out,
   Delete account, and the link to `/contact`.
9. THE routes `/terms` and `/privacy` SHALL exist, be public and indexable, and be
   linked from the form, the footer of every platform page, and the prompt.
10. THE terms and privacy text SHALL be supplied by the operator; THE repo SHALL
    NOT assert legal compliance in any user-facing string.
11. THE "inaccurate data" promise SHALL be backed by a working channel
    (Requirement 9) before the consent text ships.

### Requirement 9: Contact the system administrator

**User Story:** As any user, I want to tell the administrator that data about me
is wrong, and be sure it arrives.

#### Acceptance Criteria

1. THE platform SHALL serve `/contact`, a public page containing a form that
   posts to `/api/contact` **with no `username`**.
2. THE form SHALL offer a topic — *Report incorrect data*, *Privacy request*,
   *Other* — which SHALL prefix the message subject.
3. THE message SHALL be delivered to `CONTACT_TO_EMAIL` and SHALL NOT be
   delivered to any tenant.
4. THE page SHALL be reachable from the consent text, the footer of every platform
   page, the Admin Panel settings page, and the delete-account dialog.
5. THE page SHALL promise no response time that the operator has not configured.
6. THE honeypot, rate limit and Turnstile layers of `/api/contact` SHALL apply
   unchanged.
7. WHEN `CONTACT_TO_EMAIL` or the sender domain is unconfigured THE page SHALL say
   the form is unavailable rather than failing silently.
8. `contact` SHALL remain in `ROOT_STATIC_SEGMENTS` and `reserved_usernames`.

### Requirement 10: Permanent deletion of one's own account

**User Story:** As a tenant, I want to permanently delete my account and all my
data, knowing exactly what I am deleting — and I must not be able to delete
anyone else's.

#### Acceptance Criteria

1. THE settings page SHALL contain a Danger Zone with a **Delete account** control.
2. WHEN the control is activated THE system SHALL open a modal that states: the
   account, the portfolio at `/{username}`, all content and all uploaded files
   will be destroyed; that this cannot be undone; and that `/{username}` becomes
   available to anyone.
3. THE modal SHALL show the user's own username and SHALL require the user to type
   it exactly before the confirm button becomes enabled.
4. THE modal SHALL require the user's current password.
5. THE modal SHALL be dismissible by Cancel, Escape and a backdrop click, and
   SHALL take focus on open and return it on close.
6. THE delete action SHALL accept **no account identifier**; its target SHALL be
   the authenticated session user.
7. THE action SHALL compare the typed username, normalised, against the
   `username` of the session user's profile **server-side**, and SHALL do nothing
   if they differ.
8. THE action SHALL verify the password with a fresh, non-persisting
   authentication that leaves the current session untouched.
9. WHEN verified THE action SHALL remove every object under `media/{uid}/`
   **before** deleting the auth user.
10. IF removing the objects fails THEN THE action SHALL delete nothing and SHALL
    return an error.
11. WHEN the auth user is deleted THE rows of `profiles`, `projects`,
    `testimonials`, `about_scenes`, `blogs` and `tools` owned by that user SHALL
    no longer exist.
12. WHEN the action succeeds THE session SHALL end, the paths `/{username}` and
    `/` SHALL be revalidated, and the user SHALL land on `/` with a confirmation.
13. FOR ANY other tenant THE deletion of one tenant's account SHALL leave every
    row and file of that other tenant unchanged.
14. THE privacy text SHALL state what "permanent" does not cover: provider backups
    for their retention period, and contact emails already delivered.
15. THE action SHALL be unreachable when no session exists, and SHALL be rate
    limited per user.
