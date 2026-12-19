/**
 * A web address (http:// or https://) or a path on this site. Anything else, such as
 * javascript: or data:, could run code when someone taps the link, so it is refused.
 * The database checks the same rule (public.is_web_link).
 */
const WEB_LINK = /^(https?:\/\/[^\s<>"]+|\/[^/\\\s<>"][^\s<>"]*)$/i;

export const isWebLink = (v: string | null | undefined) => v == null || WEB_LINK.test(v);

/** The first of these form fields that is not a web link, as an error message, or null. */
export function badLink(fields: Record<string, string | null | undefined>): string | null {
  const bad = Object.entries(fields).find(([, v]) => !isWebLink(v));
  return bad ? `${bad[0]} must start with https:// (or be a path on this site like /rules)` : null;
}
