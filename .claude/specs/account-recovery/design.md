# Account recovery - design

See ADR-027 for the flow table. Files:

- `src/lib/auth/credentials.ts` - password rules, OTP shape, email check, mask.
- `src/app/api/auth/recover/route.ts` - send the reset code (server, so Turnstile applies).
- `src/components/Fragments/RecoverForm`, `src/app/login/recover/page.tsx` - email -> code -> password.
- `src/components/Fragments/AccountSecurity` (`ChangePassword`, `ChangeEmail`),
  `src/app/(portfolio)/[username]/admin/account/page.tsx`, nav item "Account".
- `supabase/email-templates/*` + README - the templates and the required project settings.

Decisions: code, not link (nothing to forward or prefetch); verification in the browser
because `verifyOtp` is rate-limited by Supabase and must set the session cookie there;
`ChangeEmail` tries the code against the new then the current address and re-reads the
user to see whether a second code is still pending, so it works with Secure email change
on or off.

Known limits: no CAPTCHA token is passed to Supabase's own captcha (C3); the OTP
guarantees depend on dashboard settings; untested against real Auth.
