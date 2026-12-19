# Account recovery - tasks

- [x] 1 `lib/auth/credentials` + tests; registration reuses it
- [x] 2 `POST /api/auth/recover` + tests (generic answer, captcha, honeypot, rate limit)
- [x] 3 `RecoverForm` + `/login/recover` + "Forgot password?" link + tests
- [x] 4 `AccountSecurity` + `/:username/admin/account` + nav item + tests
- [x] 5 Email templates + README + structure test
- [ ] 6 **Production/branch step (user):** paste templates; Secure password change ON;
      Secure email change ON; OTP expiry <= 600 s; SMTP sender; notifications ON
- [ ] 7 **Verify on a Supabase branch** (not production): reset, password change, email
      change with one and with two codes; confirm both notifications arrive
