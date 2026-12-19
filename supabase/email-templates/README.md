# Auth email templates (0017)

Supabase sends these; the repo only keeps the source. **Paste each into
Dashboard → Authentication → Emails** (production, and the branch you test on).
They are code-based on purpose: no link, so nothing to forward or prefetch, and
the same wording works for reset, re-authentication and email change.

| File | Dashboard template | Carries |
|------|--------------------|---------|
| `recovery.html` | Reset password | `{{ .Token }}` |
| `reauthentication.html` | Reauthentication | `{{ .Token }}` (password change from the account page) |
| `email_change.html` | Change email address | `{{ .Token }}` (sent to the new address, and to the old one when Secure email change is on) |
| `password_changed.html` | Notification: password changed | `{{ .Email }}` |
| `email_changed.html` | Notification: email address changed | goes to the replaced address |

## Required project settings (without these the guarantees do not hold)

1. **Auth → Providers → Email → Secure password change: ON.** Otherwise the code
   is optional and a stolen session can set a new password without it.
2. **Secure email change: ON.** Otherwise only the NEW address is asked for a
   code, so a stolen session can point the account at an attacker's mailbox.
3. **OTP expiry** short (600 s or less) and **OTP length** 6-10 (the UI accepts both).
4. **Notifications**: enable "Password changed" and "Email address changed" if the
   dashboard offers them, and paste the two notification templates. Confirm the
   variable names against the dashboard's own list - the notification variables
   were not verified from this repo.
5. A real SMTP sender (Resend), or reset mail is limited to a handful per hour.
6. With CAPTCHA enabled in Supabase (C3), `resetPasswordForEmail` and the browser
   calls need a captcha token too - the current code does not pass one.

The tests in `src/lib/auth/templates.test.ts` check that the code templates carry
the token and no link.
