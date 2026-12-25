/**
 * مسیر بازگشت بعد از ورود: فقط مسیر نسبی همان origin پذیرفته می‌شود.
 * آدرس‌های مطلق، protocol-relative (`//evil.com`)، بک‌اسلش و مسیرهای احراز هویت
 * (بر جلوگیری از open redirect و حلقه‌ی redirect) رد می‌شوند.
 */
export function safeReturnPath(
  raw: string | null | undefined,
  fallback: string = "/"
): string {
  if (!raw) return fallback;
  const value = raw.trim();
  if (
    !value.startsWith("/") ||
    value.startsWith("//") ||
    /[\\\u0000-\u001f\u007f]/.test(value)
  ) {
    return fallback;
  }
  const pathname = value.split(/[?#]/, 1)[0];
  if (/^\/(login|register|api)(\/|$)/.test(pathname)) return fallback;
  return value;
}

/** استخراج مسیر امن از پارامتر `next` در query string. */
export function returnPathFromSearch(
  search: string | null | undefined,
  fallback: string = "/"
): string {
  if (!search) return fallback;
  return safeReturnPath(new URLSearchParams(search).get("next"), fallback);
}

/** مسیر فعلی صفحه (نسبی و همان origin) برای ارسال به عنوان `next`. */
export function currentRelativePath(): string {
  if (typeof window === "undefined") return "/";
  const path = window.location.pathname + window.location.search;
  return safeReturnPath(path, "/");
}
