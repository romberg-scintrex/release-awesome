# Account recovery - requirements (branch 0017, priority H3, gap G44)

1. A visitor who forgot their password can request a one-time code at `/login/recover`,
   enter it, and set a new password. The response never reveals whether the address has
   an account. The request is protected by Turnstile, a honeypot and a rate limit.
2. A signed-in user can change their password at `/:username/admin/account` only after
   entering a one-time code emailed to their current address.
3. A signed-in user can change their email only after entering the code(s) emailed to
   the new address and, with Secure email change on, the old one. The page says that
   contact-form mail goes to this address.
4. A password reset or change signs out every other session.
5. The account owner is notified by email when the password or the email changes
   (Supabase security notifications; the old address is told about an email change).
6. The account page shows the session's own account; it takes no username or id and
   the layout guard (ADR-021) still decides access.
7. Password rules are the same at registration, reset and change (`lib/auth/credentials`).

Out of scope: deleting the account (0018), re-consent (0019), MFA.
