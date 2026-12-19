/**
 * Shared credential rules for registration, password reset and the account
 * page. One copy, because three diverging password rules is how a user ends up
 * able to set a password at reset that registration would have refused.
 */

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72; // bcrypt truncates beyond this

/** Supabase's OTP length is configurable from 6 to 10 digits. */
const OTP_RE = /^[0-9]{6,10}$/;

export function isEmail(value: string): boolean {
  return value.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/** Null when acceptable, otherwise the message to show. */
export function validatePassword(password: string): string | null {
  if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
    return `Password must be between ${PASSWORD_MIN} and ${PASSWORD_MAX} characters.`;
  }
  return null;
}

/** Strips the spaces and dashes people copy along with a code. */
export function normalizeOtp(raw: string): string {
  return raw.replace(/[\s-]/g, "");
}

export function isOtpShape(raw: string): boolean {
  return OTP_RE.test(normalizeOtp(raw));
}

/** `jane.doe@example.com` -> `j***@example.com`. For "code sent to ..." copy. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at < 1) return "your email";
  return `${email[0]}***${email.slice(at)}`;
}
